/* Browser integration check against the isolated preview. No production data or writes. */
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const base = 'http://127.0.0.1:4173';

(async () => {
  const server = spawn(process.execPath, ['tests/preview.cjs'], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
  let browser;
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Preview did not start')), 10000);
      server.once('error', reject);
      server.once('exit', code => reject(new Error('Preview exited: ' + code)));
      server.stdout.on('data', data => { if (String(data).includes('Isolated preview')) { clearTimeout(timeout); resolve(); } });
    });
    browser = await chromium.launch({
      headless: true,
      ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
      args: ['--no-sandbox']
    });
    for (const [width, height] of [[320, 720], [390, 844], [430, 932], [1440, 900]]) {
      const mobile = width < 721;
      const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'no-preference' });
      await page.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
      await page.goto(base + '/', { waitUntil: 'load' });
      await page.locator('#pgLanding.active').waitFor();
      await page.locator('#brandTrack.rolling').waitFor();
      const geometry = await page.evaluate(() => {
        const bounds = el => { const r = el.getBoundingClientRect(); return { x:r.x, y:r.y, right:r.right, bottom:r.bottom, width:r.width, height:r.height }; };
        const visible = el => getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
        const hero = document.querySelector('.site-hero'), strip = document.querySelector('.site-brands'), track = document.querySelector('#brandTrack');
        return {
          viewport: innerWidth,
          headerLinks: [...document.querySelectorAll('.site-nav nav a')].map(el => ({ visible: visible(el), ...bounds(el) })),
          heroButtons: [...hero.querySelectorAll('.site-action')].map(bounds),
          strip: bounds(strip), hero: bounds(hero), track: bounds(track),
          stripNext: hero.nextElementSibling === strip,
          logoLoad: [...track.querySelectorAll('img')].filter(img => img.complete && img.naturalWidth > 0).length,
          animation: getComputedStyle(track).animationName,
          hint: visible(document.querySelector('.mobile-swipe-hint')),
          position: visible(document.querySelector('#vehiclePosition')),
          scrollWidth: document.documentElement.scrollWidth
        };
      });
      assert.equal(geometry.viewport, width, JSON.stringify(geometry));
      assert.ok(geometry.stripNext && geometry.logoLoad === 16 && geometry.animation === 'brand-slide', JSON.stringify(geometry));
      assert.ok(geometry.strip.y === geometry.hero.bottom && geometry.strip.bottom <= height + 20, JSON.stringify(geometry));
      assert.ok(geometry.scrollWidth <= width + 1, JSON.stringify(geometry));
      assert.ok(geometry.heroButtons.every(b => b.x >= 0 && b.right <= width + 1 && b.height >= 44), JSON.stringify(geometry));
      assert.ok(geometry.headerLinks.every(b => b.visible && b.x >= 0 && b.right <= width + 1));
      assert.equal(geometry.hint, mobile);
      assert.equal(geometry.position, mobile);
      const brandTrack = page.locator('#brandTrack');
      const before = await brandTrack.evaluate(el => getComputedStyle(el).transform);
      await page.waitForTimeout(450);
      const after = await brandTrack.evaluate(el => getComputedStyle(el).transform);
      assert.notEqual(before, after, 'brand track moves');
      await page.locator('#brandMotionToggle').click();
      assert.equal(await brandTrack.evaluate(el => getComputedStyle(el).animationPlayState), 'paused');
      await page.locator('#brandMotionToggle').click();
      assert.equal(await brandTrack.evaluate(el => getComputedStyle(el).animationPlayState), 'running');
      await page.getByRole('button', { name:'Ver fichas siguientes' }).click();
      assert.match(await page.locator('#vehiclePosition').textContent(), /^2 \/ \d+$/);
      await page.getByRole('button', { name:'Ver fichas anteriores' }).click();
      assert.match(await page.locator('#vehiclePosition').textContent(), /^1 \/ \d+$/);
      await page.getByRole('button', { name:'Ver todas las promos' }).click();
      assert.equal(await page.locator('#vehicleGrid').evaluate(el => el.classList.contains('all-cards')), true);
      await page.getByRole('button', { name:'Volver al carrusel' }).click();
      assert.equal(await page.locator('#vehicleGrid').evaluate(el => el.classList.contains('all-cards')), false);
      await page.locator('.site-nav nav a[href="#cotizar"]').click();
      await page.locator('#quoteForm input[name="brand"]').fill('Fiat');
      await page.locator('#quoteForm input[name="model"]').fill('Cronos');
      await page.locator('#quoteForm input[name="year"]').fill('2023');
      await page.getByRole('button', { name:'Revisar consulta' }).click();
      assert.match(await page.locator('#quoteVehicleSummary').textContent(), /Fiat.*Cronos.*2023/);
      console.log('OK', width + 'x' + height, 'navigation, brands, cards and quote (isolated fixtures)');
      await page.close();
    }
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

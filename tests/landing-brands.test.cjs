const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'assets/landing.css'), 'utf8');

test('brand strip sits immediately below the hero, before promos, with all eight existing logos', () => {
  assert.match(html, /<\/section>\s*<section class="site-section site-light site-brands"/);
  const section = html.match(/<section class="site-section site-light site-brands"[\s\S]*?<\/section>/)?.[0];
  assert.ok(section);
  assert.match(html, /<section class="site-hero"[\s\S]*?<\/section>\s*<section class="site-section site-light site-brands"/);
  assert.ok(html.indexOf(section) < html.indexOf('id="servicios"'));
  const logos = [...section.matchAll(/<img src="([^"]+)" alt="([^"]+)" loading="eager">/g)];
  assert.equal(logos.length, 8);
  assert.equal(new Set(logos.map(m=>m[2])).size, 8);
  for (const [,asset] of logos) assert.ok(fs.existsSync(path.join(root, asset)), asset);
  assert.match(section, /aria-controls="brandTrack"/);
  assert.match(css, /animation:\s*brand-slide 32s linear infinite/);
  assert.match(css, /translateX\(-50%\)/);
  assert.match(css, /\.rolling\.brand-paused\s*\{\s*animation-play-state:\s*paused/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.brand-window \.rolling\s*\{\s*animation: none/);
});

test('brand motion initialization duplicates the sequence only once and pauses/resumes', () => {
  const source = html.match(/function initializeBrandCarousel\(\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(source);
  const classes = new Set();
  const track = {
    children: Array.from({length:8},(_,i)=>({index:i,cloneNode:()=>({index:i,attributes:{},setAttribute(k,v){this.attributes[k]=v;}})})),
    appendChild(item){this.children.push(item);},
    classList: {
      contains: c=>classes.has(c),
      add: c=>classes.add(c),
      toggle(c){ if (classes.delete(c)) return false; classes.add(c); return true; }
    }
  };
  const toggle = {hidden:true,textContent:'Pausar',addEventListener(name,fn){assert.equal(name,'click');this.click=fn;}};
  const ctx = vm.createContext({document:{getElementById:id=>id==='brandTrack'?track:toggle}});
  vm.runInContext(source+'\ninitializeBrandCarousel();initializeBrandCarousel();',ctx);
  assert.equal(track.children.length,16);
  assert.deepEqual(track.children.slice(8).map(x=>x.index),[0,1,2,3,4,5,6,7]);
  assert.ok(track.children.slice(8).every(x=>x.attributes['aria-hidden']==='true'));
  assert.ok(classes.has('rolling'));assert.equal(toggle.hidden,false);
  toggle.click();assert.ok(classes.has('brand-paused'));assert.equal(toggle.textContent,'Reanudar');
  toggle.click();assert.ok(!classes.has('brand-paused'));assert.equal(toggle.textContent,'Pausar');
});

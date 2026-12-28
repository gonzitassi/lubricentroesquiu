const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {validate}=require('../assets/cotizador/quote-data.js');
const fixture=()=>({format:'esquiu-cotizador-v1',inventory:[{id:1,qty:2,price:123.5,code:'ABC',brand:'DEMO',desc:'Filtro ficticio',control:''}],presets:[['demo','Auto ficticio','Auto','01/01/2026',[[1,1,125,'DEMO','Filtro ficticio','ABC',false]]]]});
test('catalog validates exact IDs, prices, quantity and vehicle entries',()=>assert.deepEqual(validate(fixture()),fixture()));
test('catalog accepts negative stock reference and missing price',()=>{const f=fixture();f.inventory[0].qty=-1;f.inventory[0].price=null;assert.deepEqual(validate(f),f)});
test('catalog rejects duplicated IDs, malformed records and injection in preset key',()=>{const f=fixture();f.inventory.push({...f.inventory[0]});assert.throws(()=>validate(f));const g=fixture();g.presets[0][0]='"><img onerror=x>';assert.throws(()=>validate(g));const h=fixture();h.inventory[0].price=-1;assert.throws(()=>validate(h))});
test('catalog is not bundled in public assets and quote module requires admin session',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../assets/cotizador/index.html'),'utf8');
 assert.doesNotMatch(html,/id="inventory-data"|const SERVICE_PRESETS=\[\[/);
 assert.match(html,/window\.parent!==window && window\.parent\.lubriQuoteSession/);
 assert.match(html,/if\(!userKey\)return/);
 assert.match(html,/storageKey=k=>'lubriapp\.quote\.'/);
 assert.match(html,/EsquiuPdf\.makeImage/);
});
test('admin places quote adjacent to reminders; navigation and logout clear or hide quote',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../admin.html'),'utf8');
 assert.match(html,/Recordatorios<\/button>\s*<button[^>]*tQuote/);
 assert.match(html,/\["tDash","tTurnos","tClientes","tRecord","tQuote","tConfig"\]/);
 assert.match(html,/if \(!window\.lubriQuoteSession\(\)\) \{ clearCotizador\(\); return; \}/);
 assert.match(html,/frame\.allow = "clipboard-write"/);
});
test('PDF generator retains both logo and Chad and generates a valid PDF signature',()=>{
 require('../assets/cotizador/quote-pdf.js'); const base=path.join(__dirname,'../assets/cotizador');
 const logos=['logo-esquiu-pdf.jpg','chad-esquiu-pdf.jpg'].map(x=>new Uint8Array(fs.readFileSync(path.join(base,x))));
 const q={date:'22/12/2026',vehicle:'Auto ficticio',items:[{desc:'Filtro ficticio',qty:1,price:100}],subtotal:100,labor:0,discount:0,total:100};
 const pdf=Buffer.from(global.EsquiuPdf.createPdf(q,logos));assert.equal(pdf.subarray(0,8).toString(),'%PDF-1.4');assert.match(pdf.toString('latin1'),/\/Im1 Do Q/);assert.match(pdf.toString('latin1'),/\/Im2 Do Q/);
});

test('cloud catalog reads only active protected document and requires the same admin session',async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../admin.html'),'utf8');
 const source=html.match(/window\.lubriQuoteLoad = async \(\) => \{[\s\S]+?\n\};/)[0];
 let session='admin-uid', calls=0, exists=true, changeSession=false;
 const context={window:{lubriQuoteSession:()=>session},db:{collection(name){
  assert.equal(name,'quoteCatalog');calls++;return {doc(id){assert.equal(id,'active');return {async get(options){assert.equal(options.source,'server');if(changeSession)session=null;return {exists,data:()=>({payload:JSON.stringify(fixture())})}}}}};
 }}};
 vm.runInNewContext(source,context);
 assert.deepEqual(JSON.parse(await context.window.lubriQuoteLoad()),fixture());
 exists=false;assert.equal(await context.window.lubriQuoteLoad(),null);
 session=null;await assert.rejects(context.window.lubriQuoteLoad(),/Sesión administrativa/);assert.equal(calls,2);
 session='admin-uid';changeSession=true;await assert.rejects(context.window.lubriQuoteLoad(),/sesión cambió/);
});

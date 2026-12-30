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

const gallery = require('../assets/cotizador/vehicle-gallery.js');
test('visual catalog has 20 unique vehicle slots with a photo for each',()=>{
 assert.equal(gallery.gallery.length,20);
 assert.equal(new Set(gallery.gallery.map(x=>x.key)).size,20);
 assert.equal(new Set(gallery.gallery.map(x=>x.tile)).size,20);
 for(const v of gallery.gallery){const p=gallery.photo(v.tile);assert.ok(p);assert.ok(p.x>=0&&p.x<=100&&p.y>=0&&p.y<=100)}
 assert.equal(gallery.photo(-1),null);assert.equal(gallery.photo(20),null);
});
test('unconfirmed vehicle suggestions never create fabricated quote items or prices',()=>{
 const existing=gallery.gallery.slice(0,8).map(v=>[v.key,v.model,v.engine,'fecha',[[1,1,null,'DEMO','Demo','ABC']]]);
 const entries=gallery.entries(existing);
 assert.equal(entries.length,20);assert.equal(entries.filter(e=>e.preset).length,8);
 assert.equal(entries.filter(e=>!e.preset).length,12);
 for(const e of entries.filter(e=>!e.preset)){assert.equal(e.preset,null);assert.ok(e.visual.candidate)}
 const more=[...existing,['amarok-20','Amarok','2.0','fecha',[[1,1,100,'DEMO','Demo','ABC']]]];
 const updated=gallery.entries(more);
 assert.equal(updated.length,20);assert.equal(updated.filter(e=>e.preset).length,9);
 assert.equal(gallery.entries([]).filter(e=>e.preset).length,0);
});
test('gallery assets and UI are served locally; existing private data and exports remain independent',()=>{
 const dir=path.join(__dirname,'../assets/cotizador');
 for(const f of ['vehiculos-a.webp','vehiculos-b.webp']){
  const image=fs.readFileSync(path.join(dir,f)); assert.equal(image.toString('ascii',0,4),'RIFF');assert.equal(image.toString('ascii',8,12),'WEBP');
 }
 const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
 assert.match(html,/EsquiuVehicleGallery\.entries\(SERVICE_PRESETS\)/);
 assert.match(html,/data-history-preset/);
 assert.match(html,/data-gallery-pending/);
 assert.match(html,/galleryPending.*normalize/);
 assert.match(html,/EsquiuPdf\.makeImage/);
 assert.match(html,/id="downloadPdf"/);
});

test('gallery runs with the cloud catalog, and pending vehicles request year without inventing items',async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../assets/cotizador/index.html'),'utf8');
 const source=html.match(/<script>\s*(\(async \(\) => \{[\s\S]+?\}\)\(\);)\s*<\/script>/)[1];
 const nodes=new Map();const store=new Map();
 const node=(id='')=>({
  id, value:'',textContent:'',innerHTML:'',hidden:false,disabled:false,open:false,dataset:{},listeners:{},
  classList:{add(){},remove(){},toggle(){}},addEventListener(t,fn){this.listeners[t]=fn},setAttribute(){},append(){},scrollIntoView(){},focus(){},
  querySelectorAll(){return []},showModal(){this.open=true},close(){this.open=false;this.listeners.close?.()},reset(){for(const i of ['vBrand','vModel','vYear','vEngine'])get(i).value=''}
 });
 function get(id){if(!nodes.has(id))nodes.set(id,node(id));return nodes.get(id)}
 const filterNodes=['all','ready','pending'].map(k=>Object.assign(node(),{dataset:{galleryFilter:k}}));
 const navNodes=['quote','history','stock'].map(k=>Object.assign(node(),{dataset:{nav:k}}));
 const context={
  window:{parent:{lubriQuoteSession:()=> 'qa',lubriQuoteLoad:async()=> JSON.stringify({format:'esquiu-cotizador-v1',inventory:[{id:1,qty:5,price:20,code:'FAKE',brand:'DEMO',desc:'Filtro de prueba'}],presets:gallery.gallery.slice(0,8).map(v=>[v.key,v.brand+' '+v.model,v.engine,'fecha',[[1,1,21,'DEMO','Filtro de prueba','FAKE',false]]])})}},
  document:{getElementById:get,createElement:()=>node(),querySelectorAll:s=>s==='[data-gallery-filter]'?filterNodes:s==='[data-nav]'?navNodes:[],querySelector:()=>null,addEventListener(){}},
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
  EsquiuQuoteData:{validate},EsquiuVehicleGallery:gallery, setTimeout:()=>1,clearTimeout(){},confirm:()=>true,Intl
 };
 await vm.runInNewContext(source,context);
 assert.equal(get('quoteLayout').hidden,false);
 assert.match(get('catalogSummary').textContent,/1 artículos · 8 fichas/);
 assert.equal((get('presetGrid').innerHTML.match(/data-preset="/g)||[]).length,8);
 assert.equal((get('presetGrid').innerHTML.match(/data-gallery-pending="/g)||[]).length,12);
 assert.match(get('presetCount').textContent,/20 de 20/);
 filterNodes[2].listeners.click();assert.equal((get('presetGrid').innerHTML.match(/data-gallery-pending="/g)||[]).length,12);
 get('presetSearch').value='Corolla Cross';get('presetSearch').listeners.input();
 assert.match(get('presetGrid').innerHTML,/data-gallery-pending="corolla-cross"/);
 assert.equal((get('presetGrid').innerHTML.match(/data-gallery-pending="/g)||[]).length,1);
 get('presetGrid').listeners.click({target:{closest:()=>({dataset:{galleryPending:'corolla-cross'}})}});
 assert.equal(get('vBrand').value,'Toyota');assert.equal(get('vModel').value,'Corolla Cross');assert.equal(get('vEngine').value,'2.0');assert.equal(get('vYear').value,'');
 assert.match(get('quoteItems').innerHTML,/Tu presupuesto está vacío/);assert.equal(get('downloadPdf').disabled,true);
 get('vehicleDialog').close();
 get('presetSearch').value='';filterNodes[1].listeners.click();
 get('presetGrid').listeners.click({target:{closest:()=>({dataset:{preset:'cronos'}})}});
 assert.equal(get('vehicle').value,'Fiat Cronos');assert.equal(get('downloadPdf').disabled,false);assert.match(get('quoteItems').innerHTML,/Filtro de prueba/);
 navNodes[1].onclick();assert.equal((get('historyList').innerHTML.match(/data-history-preset="/g)||[]).length,8);
 assert.match(get('historyList').innerHTML,/Cotizaciones guardadas \(0\)/);
 assert.equal(store.has('lubriapp.quote.qa.esquiu_history_v1'),false);
});

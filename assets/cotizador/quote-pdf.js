/* Minimal PDF writer for Esquiú quotes. Text is selectable; images are embedded JPEGs. */
(function(root){
'use strict';
const encoder=new TextEncoder();
const ascii=s=>encoder.encode(s);
const W=595.28,H=841.89;
const assets=[{url:'logo-esquiu-pdf.jpg',w:840,h:237},{url:'chad-esquiu-pdf.jpg',w:472,h:840}];
const cp={ '€':128,'–':150,'—':151,'‘':145,'’':146,'“':147,'”':148,'•':149,'…':133,'−':45 };
function hex(str){return Array.from(String(str??'').replace(/[\r\n\t]/g,' '),c=>{let n=c.charCodeAt(0);return (cp[c]??(n>=32&&n<=255?n:63)).toString(16).padStart(2,'0')}).join('')}
const fmt=n=>Number(n).toFixed(2).replace(/\.?0+$/,'')||'0';
const money=n=>'$ '+new Intl.NumberFormat('es-AR',{minimumFractionDigits:0,maximumFractionDigits:2}).format(n);
const qty=n=>new Intl.NumberFormat('es-AR',{maximumFractionDigits:2}).format(n);
function width(s,size,bold=false){return Array.from(String(s)).reduce((n,c)=>n+(c===' '?0.28:/[ilI1.,:;'|]/.test(c)?0.28:/[MW@%]/.test(c)?0.9:/[A-Z0-9]/.test(c)?0.65:0.55),0)*size*(bold?1.03:1)}
function wrap(s,limit,size,bold=false){
 const lines=[];
 for(const para of String(s??'').split(/\r?\n/)){
  let line='';
  for(const word of para.split(/\s+/).filter(Boolean)){
   if(width((line?line+' ':'')+word,size,bold)<=limit){line+=(line?' ':'')+word;continue}
   if(line){lines.push(line);line=''}
   for(const c of word){if(line&&width(line+c,size,bold)>limit){lines.push(line);line=''}line+=c}
  }
  if(line||!para)lines.push(line);
 }
 return lines.length?lines:[''];
}
const rgb=c=>c.map(x=>fmt(x/255)).join(' ');
const C={ink:[25,25,27],white:[255,255,255],orange:[223,93,14],light:[244,244,245],gray:[100,100,103],line:[225,225,225],warn:[133,75,25]};
function createPdf(q,jpegs,canvasImages=null){
 const imageMode=!!canvasImages;
 const draw=[];
 const pages=[];let cmds=[],page=0,y=0;
 const rect=(x,top,w,h,c)=>{if(imageMode){draw.push(ctx=>{ctx.fillStyle='rgb('+c.join(',')+')';ctx.fillRect(x,top,w,h)});return}cmds.push(rgb(c)+' rg '+[x,H-top-h,w,h].map(fmt).join(' ')+' re f')};
 const line=(x,top,x2,c=C.line)=>{if(imageMode){draw.push(ctx=>{ctx.strokeStyle='rgb('+c.join(',')+')';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x2,top);ctx.stroke()});return}cmds.push(rgb(c)+' RG 0.6 w '+fmt(x)+' '+fmt(H-top)+' m '+fmt(x2)+' '+fmt(H-top)+' l S')};
 const text=(s,x,top,size=11,bold=false,c=C.ink,align='left')=>{
  if(imageMode){draw.push(ctx=>{ctx.font=(bold?'bold ':'')+size+'px Arial, Helvetica, sans-serif';ctx.textBaseline='alphabetic';ctx.textAlign=align;ctx.fillStyle='rgb('+c.join(',')+')';ctx.fillText(String(s??''),x,top+size)});return}
  const start=align==='right'?x-width(s,size,bold):x;
  cmds.push('BT /F'+(bold?'2':'1')+' '+fmt(size)+' Tf '+rgb(c)+' rg 1 0 0 1 '+fmt(start)+' '+fmt(H-top-size)+' Tm <'+hex(s)+'> Tj ET');
 };
 const img=(i,x,top,w,h)=>{if(imageMode){draw.push(ctx=>ctx.drawImage(canvasImages[i-1],x,top,w,h));return}cmds.push('q '+[w,0,0,h,x,H-top-h].map(fmt).join(' ')+' cm /Im'+i+' Do Q')};
 const footer=(height=H)=>{rect(0,height-38,W,38,C.ink);text('LUBRICENTRO ESQUIÚ  ·  Villa Esquiú, Córdoba',32,height-26,10,true,C.white);if(!imageMode)text('Pág. '+page,W-30,height-26,10,false,C.white,'right')};
 const finish=()=>{footer();pages.push(cmds.join('\n'));cmds=[]};
 const head=(first)=>{
  page++;
  rect(0,0,W,98,C.ink);rect(0,98,W,4,C.orange);
  if(jpegs[0])img(1,30,25,202,57);else text('LUBRICENTRO ESQUIÚ',30,37,19,true,C.white);
  text('PRESUPUESTO',W-32,24,21,true,C.white,'right');
  text((q.id?'N.º '+q.id+'  ·  ':'')+q.date,W-32,57,11,false,[235,235,235],'right');
  y=121;
  if(first){
   const v=wrap(q.vehicle||'Vehículo a confirmar',W-85,19,true);
   const customer=wrap('Cliente: '+(q.customer||'Consumidor final')+(q.plate?'  ·  Patente: '+q.plate.toUpperCase():''),W-85,11);
   const h=35+v.length*24+customer.length*14;
   rect(30,y,W-60,h,C.light);rect(30,y,4,h,C.orange);
   text('VEHÍCULO',45,y+10,10,true,C.gray);let top=y+25;for(const l of v){text(l,45,top,19,true);top+=24}for(const l of customer){text(l,45,top,11);top+=14}
   y+=h+14;
   if(q.historical){text('Precios históricos de referencia: confirmar precio vigente.',30,y,10,true,C.warn);y+=20}
  }else{text((q.vehicle||'Vehículo a confirmar')+' · Continuación',30,y,12,true);y+=25}
 };
 const tableHeader=()=>{rect(30,y,W-60,29,C.ink);text('ARTÍCULO',42,y+8,10,true,C.white);text('CANT.',W-176,y+8,10,true,C.white);text('IMPORTE',W-41,y+8,10,true,C.white,'right');y+=29};
 head(true);tableHeader();
 for(const item of q.items){
  const desc=wrap(item.desc||'Artículo',W-274,11,true);
  const info=wrap([item.brand,item.code].filter(Boolean).join(' · '),W-274,9);
  const details=info.some(Boolean)?info:[];
  const height=18+desc.length*14+details.length*12;
  if(!imageMode&&y+height>H-64){finish();head(false);tableHeader()}
  let top=y+9;
  for(const l of desc){text(l,42,top,11,true);top+=14}
  for(const l of details){text(l,42,top,9,false,C.gray);top+=12}
  text(qty(item.qty)+(item.isOil?' L':' u.'),W-176,y+10,11);
  text(money(item.qty*item.price),W-42,y+10,11,true,C.ink,'right');
  y+=height;line(30,y,W-30);
 }
 const details=[];
 if(q.labor)details.push(['Subtotal artículos',money(q.subtotal)],['Mano de obra',money(q.labor)]);
 if(q.discount)details.push(['Descuento','- '+money(q.discount)]);
 const totalHeight=details.length*18+75;
 if(!imageMode&&y+totalHeight>H-72){finish();head(false)}
 y+=10;
 for(const [label,value] of details){text(label,31,y,11);text(value,W-31,y,11,true,C.ink,'right');y+=18}
 rect(30,y,W-60,55,C.orange);text('TOTAL DEL SERVICE',46,y+19,13,true,C.white);text(money(q.total),W-44,y+12,23,true,C.white,'right');y+=75;
 const notes=[q.preset?'Cambio de aceite y filtros detallados. Confirmar versión, aplicación y especificación de aceite.':'Incluye los artículos y servicios detallados.',q.notes||'', 'Vigencia: 7 días. Sujeto a confirmación de aplicación, precio y disponibilidad.'].filter(Boolean);
 const wrapped=notes.flatMap(n=>wrap(n,W-200,10));
 if(!imageMode&&y+Math.max(120,wrapped.length*14+30)>H-50){finish();head(false)}
 const mascotBottom=y+128;
 if(jpegs[1])img(2,W-105,y,72,128);
 text('OBSERVACIONES',30,y,10,true,C.orange);y+=19;
 for(const l of wrapped){if(!imageMode&&y+16>H-50){finish();head(false)}text(l,30,y,10);y+=14}
 if(imageMode){
  const height=Math.ceil(Math.max(y,mascotBottom)+24+38);
  footer(height);
  const scale=Math.min(3,8192/height,Math.sqrt(16000000/(W*height)));
  if(scale<.75)throw Error('El presupuesto es demasiado largo para copiarlo como una sola imagen. Usá el PDF.');
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(W*scale);canvas.height=Math.ceil(height*scale);
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('No se pudo generar la imagen');
  ctx.scale(scale,scale);ctx.fillStyle='#fff';ctx.fillRect(0,0,W+1,height+1);
  for(const op of draw)op(ctx);
  return canvas;
 }
 finish();
 // Build indirect objects with byte-accurate cross-reference offsets.
 const objs=[null], add=o=>{objs.push(o);return objs.length-1}, st=(dict,bytes)=>[ascii('<< '+dict+' /Length '+bytes.length+' >>\nstream\n'),bytes,ascii('\nendstream')];
 const catalog=add(null),pageTree=add(null);
 const f1=add(ascii('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
 const f2=add(ascii('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'));
 const images=jpegs.map((bytes,i)=>bytes?add(st('/Type /XObject /Subtype /Image /Width '+assets[i].w+' /Height '+assets[i].h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',bytes)):null);
 const imageResources=images.map((id,i)=>id?'/Im'+(i+1)+' '+id+' 0 R':'').join(' ');
 const pageIds=pages.map(content=>{
  const contentId=add(st('',ascii(content)));
  return add(ascii('<< /Type /Page /Parent '+pageTree+' 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 '+f1+' 0 R /F2 '+f2+' 0 R >> /XObject << '+imageResources+' >> >> /Contents '+contentId+' 0 R >>'));
 });
 objs[catalog]=ascii('<< /Type /Catalog /Pages '+pageTree+' 0 R >>');
 objs[pageTree]=ascii('<< /Type /Pages /Count '+pageIds.length+' /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] >>');
 const chunks=[ascii('%PDF-1.4\n'),new Uint8Array([37,226,227,207,211,10])],offsets=[0];
 let offset=chunks.reduce((n,b)=>n+b.length,0);
 for(let i=1;i<objs.length;i++){
  offsets[i]=offset;
  const parts=[ascii(i+' 0 obj\n'),...(Array.isArray(objs[i])?objs[i]:[objs[i]]),ascii('\nendobj\n')];
  for(const part of parts){chunks.push(part);offset+=part.length}
 }
 const xref='xref\n0 '+objs.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objs.length+' /Root '+catalog+' 0 R >>\nstartxref\n'+offset+'\n%%EOF\n';
 chunks.push(ascii(xref));
 const bytes=new Uint8Array(chunks.reduce((n,b)=>n+b.length,0));let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length}
 return bytes;
}
let resolvedAssets=null;
function prepare(){if(typeof window==='undefined')return Promise.resolve([]);return Promise.all(assets.map(async a=>{try{const r=await fetch(a.url);if(!r.ok)throw Error('Asset');return new Uint8Array(await r.arrayBuffer())}catch{return null}})).then(a=>(resolvedAssets=a))}
const ready=prepare();
const imageReady=typeof window==='undefined'?null:Promise.all(assets.map(a=>new Promise(resolve=>{
 const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src=a.url;
})));
async function makeImage(q){
 const images=await imageReady;
 if(!images||images.some(i=>!i))throw Error('No se pudieron cargar el logo o Chad. Recargá la página e intentá de nuevo.');
 const canvas=createPdf(q,images,images);
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('No se pudo generar la imagen')),'image/png'));
}
root.EsquiuPdf={createPdf,ready,makeImage,make(q){return new Blob([createPdf(q,resolvedAssets||[null,null])],{type:'application/pdf'})}};
})(globalThis);

/* Internal catalog import. No inventory snapshot is shipped in the public repository. */
(function(root){
 'use strict';
 const string=(v,max=500)=>typeof v==='string'&&v.length<=max;
 const numeric=(v,nullable=false)=>nullable&&v===null||typeof v==='number'&&Number.isFinite(v);
 const id=v=>Number.isSafeInteger(v)&&v>0||typeof v==='string'&&/^[0-9]{1,20}$/.test(v);
 function validate(bundle){
  if(bundle?.format!=='esquiu-cotizador-v1'||!Array.isArray(bundle.inventory)||!Array.isArray(bundle.presets)||bundle.inventory.length>60000||bundle.presets.length>1000)throw Error('Formato de catálogo no reconocido');
  const ids=new Set();
  const inventory=bundle.inventory.map(p=>{
   if(!p||!id(p.id)||ids.has(String(p.id))||!numeric(p.qty,true)||!numeric(p.price,true)||(p.price!==null&&p.price<0)||!string(p.code,120)||!string(p.brand,120)||!string(p.desc,1000)||!string(p.control??'',1000))throw Error('Artículo inválido o ID repetido');
   ids.add(String(p.id));return {id:p.id,qty:p.qty,code:p.code,brand:p.brand,desc:p.desc,control:p.control??'',price:p.price};
  });
  const keys=new Set();
  const presets=bundle.presets.map(k=>{
   if(!Array.isArray(k)||k.length!==5||!string(k[0],80)||!/^[a-z0-9_-]+$/i.test(k[0])||keys.has(k[0])||!k.slice(1,4).every(x=>string(x,200))||!Array.isArray(k[4])||!k[4].length||k[4].length>100)throw Error('Ficha de vehículo inválida');
   keys.add(k[0]);return [k[0],k[1],k[2],k[3],k[4].map(r=>{
    if(!Array.isArray(r)||r.length<6||r.length>7||!id(r[0])||!numeric(r[1])||r[1]<=0||!numeric(r[2],true)||(r[2]!==null&&r[2]<0)||!r.slice(3,6).every(x=>string(x,1000))||(r.length===7&&typeof r[6]!=='boolean'))throw Error('Artículo de ficha inválido');
    return r.slice();
   })];
  });
  return {format:'esquiu-cotizador-v1',inventory,presets};
 }
 const api={validate};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.EsquiuQuoteData=api;
})(globalThis);

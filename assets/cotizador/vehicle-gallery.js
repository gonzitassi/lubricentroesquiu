/* Public visual metadata only. Prices, stock and compatibility records stay in Firestore.
   Rendered vehicle pictures are illustrative, not evidence of fitment. */
(function(root){
  'use strict';
  const gallery = Object.freeze([
    ['onix','Chevrolet','Onix / Prisma','',0],
    ['cruze','Chevrolet','Cruze','1.4 Turbo',1],
    ['clio','Renault','Clio','1.2',2],
    ['cronos','Fiat','Cronos','1.3 Firefly',3],
    ['hilux-new','Toyota','Hilux','2016 en adelante',4],
    ['hilux-old','Toyota','Hilux','Hasta 2015',5],
    ['vw','Volkswagen','Gol / Suran / Fox / Saveiro','1.6',6],
    ['partner','Peugeot','Partner','Diesel',7],
    ['amarok-20','Volkswagen','Amarok','2.0 TDI',8],
    ['amarok-v6','Volkswagen','Amarok','3.0 V6 TDI',9],
    ['frontier','Nissan','Frontier','2.3 Diesel',10],
    ['corolla-cross','Toyota','Corolla Cross','2.0',11],
    ['208','Peugeot','208','1.5',12],
    ['ranger-32','Ford','Ranger','3.2 Diesel',13],
    ['ranger-22','Ford','Ranger','2.2 Diesel',14],
    ['ecosport','Ford','EcoSport','1.6',15],
    ['kangoo','Renault','Kangoo','1.6',16],
    ['duster','Renault','Duster','1.6',17],
    ['corolla','Toyota','Corolla','1.8',18],
    ['strada','Fiat','Strada','1.4',19]
  ].map(([key,brand,model,engine,tile],i)=>Object.freeze({key,brand,model,engine,tile, candidate:i>=8})));
  const byKey = new Map(gallery.map(x=>[x.key,x]));
  function photo(tile){
    if(!Number.isInteger(tile)||tile<0||tile>=20)return null;
    const second=tile>=12,index=second?tile-12:tile;
    return {sheet:second?'b':'a',x:[0,33.33333,66.66667,100][index%4],y:Math.floor(index/4)*(second?100:50)};
  }
  function entries(presets){
    const ready=presets.map(p=>({key:p[0],title:p[1],aliases:p[2],preset:p,visual:byKey.get(p[0])||null}));
    const keys=new Set(ready.map(p=>p.key));
    // Missing central presets must never masquerade as real, ready-to-quote fichas.
    const pending=gallery.filter(v=>v.candidate&&!keys.has(v.key)).map(v=>({key:v.key,title:v.brand+' '+v.model,aliases:v.engine,preset:null,visual:v}));
    return [...ready,...pending];
  }
  const api=Object.freeze({gallery,photo,entries});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.EsquiuVehicleGallery=api;
})(globalThis);

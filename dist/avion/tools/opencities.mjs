// Depuis avion/ : node tools/opencities.mjs /chemin/opencities /chemin/extraits
// Révision et licence dans LICENCES-TIERS.md. Uniquement pour régénérer les données.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [repo,source]=process.argv.slice(2);
const builder=file=>import(pathToFileURL(resolve(repo,'packages/opencities/src/builder',file)));
const {buildScene}=await builder('scene.mjs');
const {project}=await builder('geo.mjs');
import fs from 'node:fs';
const files=['gombe','approach','ndjili'];
const elements=[...new Map(files.flatMap(k=>JSON.parse(fs.readFileSync(resolve(source,k+'.json'))).elements.map(e=>[e.type+e.id,e]))).values()];
const center=[-4.345,15.355],{from}=project(center);
const map={buildings:elements.filter(e=>e.tags.building),parts:elements.filter(e=>e.tags['building:part']),ground:elements.filter(e=>!e.tags.building&&!e.tags['building:part'])};
const {scene,trees,counts}=buildScene({center,reach:13500,kind:'city',map,most:60000});
console.log(counts);
const tags=new Map(elements.map(e=>['w'+e.id,e.tags]));
let tiles={},names=new Set();
function cell(x,y){
 const {lat,lon}=from([x,y]),key=Math.floor(lat/.03)+'_'+Math.floor(lon/.03);
 return tiles[key]??={b:[],t:[]};
}
function add(id,h,base,color,g){
 const n=+id.slice(1),t=tags.get(id)||{};
 if(n===57890331||n===4402561||n===4402522)return;
 let name=t.name||'';
 if(n===831449546)name=h===158?'SOZACOM':'';
 if(n===363635299)name='CTC West Tower';
 if(name&&names.has(id))name='';
 if(name)names.add(id);
 let a=0;
 for(let j=0;j<g.length;j+=2)a+=g[j]*g[(j+3)%g.length]-g[j+1]*g[(j+2)%g.length];
 cell(...g.slice(0,2)).b.push([n,h,base,t.building||'yes',name,color,Math.round(Math.abs(a)/8),...g]);
}
for(const [id,h,...g] of scene.buildings)add(id,h,0,'',g);
for(const [h,base,,,,,color,,,id,...g] of scene.parts)add(id,h,base,color,g);
for(let i=0;i<trees.length;i+=6){
 const x=trees.readInt16LE(i),y=trees.readInt16LE(i+2);
 cell(x,y).t.push(x,y,trees.readInt16LE(i+4));
}
// Alignements décoratifs sur les avenues. Écarter les bâtiments et les carrefours.
const blocked=new Set(),key=(x,y)=>Math.round(x/8)*100000+Math.round(y/8);
function mark(x,y,r){
 for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)blocked.add(key(x+8*i,y+8*j));
}
for(const t of Object.values(tiles)){
 for(let i=0;i<t.t.length;i+=3)mark(t.t[i],t.t[i+1],2);
 for(const b of t.b){
  const x=[],y=[];
  for(let i=7;i<b.length;i+=2){x.push(b[i]);y.push(b[i+1]);}
  for(let a=Math.min(...x)-5;a<Math.max(...x)+10;a+=8)
    for(let b=Math.min(...y)-5;b<Math.max(...y)+10;b+=8)mark(a,b,0);
 }
}
const candidates=[];
for(const [width,...pts] of scene.roads){
 for(let j=2;j<pts.length;j+=2){
  const x=pts[j-2],y=pts[j-1],dx=pts[j]-x,dy=pts[j+1]-y,len=Math.hypot(dx,dy);
  for(let k=0;k<len;k+=5)mark(x+dx*k/len,y+dy*k/len,width>=5?1:0);
  if(width<4)continue;
  for(let k=10;k<len;k+=34)for(const side of [-1,1]){
    const d=side*(width+12);
    candidates.push([Math.round(x+(dx*k-dy*d)/len),Math.round(y+(dy*k+dx*d)/len)]);
  }
 }
}
let extra=0;
for(const [x,y] of candidates){
 if(blocked.has(key(x,y)))continue;
 if(!Number.isFinite(x)||!Number.isFinite(y)) continue;
 const p=from([x,y]);
 if(p.lat< -4.324||p.lat> -4.294||p.lon<15.263||p.lon>15.322)continue;
 cell(x,y).t.push(x,y,65+Math.abs(x*31+y)%50);
 mark(x,y,2);extra++;
}
console.log('Arbres décoratifs',extra);
for(const [k,t] of Object.entries(tiles)){
 t.b.sort((a,b)=>b[1]-a[1]||b[6]-a[6]);
 fs.writeFileSync('kin/oc'+k+'.json',JSON.stringify(t));
}
console.log(Object.keys(tiles),Object.values(tiles).flatMap(t=>t.b).length);
// Les rues sont regroupées par le milieu de chaque tronçon.
const streets={};
const ways=new Map(['rues','approach'].flatMap(k=>JSON.parse(fs.readFileSync(resolve(source,k+'.json'))).elements.map(e=>[e.id,e])));
for(const {tags,geometry} of ways.values()){
  if(!['residential','unclassified','living_street'].includes(tags.highway)) continue;
  let last,line;
  const points=geometry.map(p=>[Math.round(p.lat*1e5),Math.round(p.lon*1e5)]);
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[c,d]=points[i];
    if(a===c&&b===d) continue;
    const k=Math.floor((a+c)/1500)+','+Math.floor((b+d)/1500);
    if(k!==last){
      line=[Number(['dirt','earth','ground','unpaved','sand','gravel'].includes(tags.surface)),a,b];
      (streets[k]??=[]).push(line);last=k;
    }
    line.push(c,d);
  }
}
fs.writeFileSync('kin/streets.json',JSON.stringify(streets));

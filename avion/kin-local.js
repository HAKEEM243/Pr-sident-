/* =========================================================
   Hakvision Empire — Kinshasa (et la rive de Brazzaville) intégrées au jeu
   Les données OpenStreetMap de la ville (≈ 45 000 bâtiments moyens et grands,
   routes principales, parcs, marchés, ≈ 4 000 lieux) sont rangées dans avion/kin/
   en petits fichiers par carré de 0,03°. Quand la 3D demande ces données au
   serveur Overpass pour une zone de Kinshasa, la réponse vient de ces fichiers :
   instantanée, sans dépendre des serveurs publics (souvent lents ou saturés).
   Données © les contributeurs d'OpenStreetMap, licence ODbL 1.0.
   ========================================================= */
'use strict';
const KIN={idx:null, idxP:null, tiles:new Map(), box:[-4.50,15.20,-4.24,15.52]};
function kinIndex(){ if(KIN.idx) return Promise.resolve(KIN.idx); if(!KIN.idxP) KIN.idxP=fetch('kin/index.json').then(r=>r.ok?r.json():null).then(j=>{ KIN.idx=j; return j; }).catch(()=>{ KIN.idxP=null; return null; }); return KIN.idxP; }
function kinTile(i,j){ const k=i+'_'+j; if(KIN.tiles.has(k)) return KIN.tiles.get(k);
  const p=fetch('kin/t'+k+'.json').then(r=>r.ok?r.json():null).catch(()=>null);
  KIN.tiles.set(k,p); const cap=(typeof GQ!=='undefined'&&GQ.mob)?16:40; while(KIN.tiles.size>cap) KIN.tiles.delete(KIN.tiles.keys().next().value);
  return p; }
const KIN_HW=['motorway','trunk','primary','secondary','tertiary'], KIN_LEIS=new Set(['park','garden','pitch','playground','stadium']), KIN_LAND=new Set(['grass','recreation_ground','forest','cemetery']);
function kinDec(arr,s,w){ const g=[]; for(let x=0;x<arr.length;x+=2) g.push({lat:s+arr[x]/1e5, lon:w+arr[x+1]/1e5}); return g; }
// réponse « comme Overpass » pour une requête sur Kinshasa, ou null si la zone n'est pas couverte
async function kinAnswer(q){
  const m=q.match(/\((-?\d+\.\d+),(-?\d+\.\d+),(-?\d+\.\d+),(-?\d+\.\d+)\)/); if(!m) return null;
  const [s,w,n,e]=m.slice(1).map(Number), B=KIN.box, cl=(s+n)/2, co=(w+e)/2;
  // la zone demandée doit être dans Kinshasa (pour les grandes routes, il suffit qu'elle touche la ville)
  const touch=n>B[0]&&s<B[2]&&e>B[1]&&w<B[3], inside=cl>=B[0]&&cl<=B[2]&&co>=B[1]&&co<=B[3];
  if(!touch||(!inside&&!/"highway"/.test(q))) return null;
  const ix=await kinIndex(); if(!ix) return null;
  const T=ix.cell, lim=+((q.match(/out (?:geom|center tags|tags geom|center) (\d+)/)||[])[1]||1e9);
  const kind=/place_of_worship/.test(q)?'o':/"leisure"|"landuse"|marketplace/.test(q)?'p':/"highway"/.test(q)?'r':/"building"/.test(q)?'b':null; if(!kind) return null;
  const hwOk=kind==='r'?new Set(KIN_HW.filter(h=>q.includes(h))):null;
  const tl=[]; for(let i=Math.floor(s/T);i<=Math.floor(n/T);i++) for(let j=Math.floor(w/T);j<=Math.floor(e/T);j++) if(ix.tiles[i+'_'+j]) tl.push([i,j]);
  const data=await Promise.all(tl.map(([i,j])=>kinTile(i,j)));
  const scenes=kind==='b'?await Promise.all(tl.map(([i,j])=>ocTile(i,j))):[];
  const inBox=p=>p.lat>=s&&p.lat<=n&&p.lon>=w&&p.lon<=e, lists=[], seen=new Set();
  data.forEach((t,ti)=>{ if(!t) return; const ts=t.i*T, tw=t.j*T, L=[];
    const scene=scenes[ti];
    if(scene) for(const row of scene.b){
      if(ocLarge(row)&&inBox(ocPoint(row[7],row[8]))) L.push(ocBuilding(row));
    }
    if(kind==='b') for(const [id,lv,h,ty,name,c] of t.b){ const g=kinDec(c,ts,tw); if(scene?.ids.has(id)||id===57890331||!g.length||!inBox(g[0])) continue; g.push(g[0]);
      const tags={building:ix.types[ty]||'yes'}; if(lv) tags['building:levels']=String(lv); if(h) tags.height=String(h); if(name) tags.name=name; L.push({type:'way',id,tags,geometry:g}); }
    if(kind==='r') for(const [hk,ow,c] of t.r){ const hw=KIN_HW[hk]; if(!hwOk.has(hw)) continue; const g=kinDec(c,ts,tw); if(!g.some(inBox)) continue; L.push({type:'way',id:0,tags:Object.assign({highway:hw},ow?{oneway:'yes'}:{}),geometry:g}); }
    if(kind==='p') for(const [k,id,name,c] of t.p){ if(seen.has(id)) continue; const g=kinDec(c,ts,tw); if(!g.some(inBox)) continue; seen.add(id); g.push(g[0]);
      const tags=k==='marketplace'?{amenity:k}:KIN_LEIS.has(k)?{leisure:k}:KIN_LAND.has(k)?{landuse:k}:{natural:k}; if(name) tags.name=name; L.push({type:'way',id,tags,geometry:g}); }
    if(kind==='o') for(const [k,la,lo,name,rel] of t.o){ const p={lat:ts+la/1e5,lon:tw+lo/1e5}; if(!inBox(p)) continue;
      const tags=k==='hotel'?{tourism:'hotel'}:{amenity:k}; if(name) tags.name=name; if(rel) tags.religion=rel; L.push({type:'node',id:0,lat:p.lat,lon:p.lon,tags}); }
    // Même avec le budget mobile, conserver les tours aux hauteurs renseignées.
    if(kind==='b') L.sort((a,b)=>kinPriority(b)-kinPriority(a));
    lists.push(L); });
  // les plus grands bâtiments d'abord dans chaque carré : on prend à tour de rôle dans chaque carré jusqu'à la limite
  const out=[];
  for(let r=0;out.length<lim;r++){ let any=false; for(const L of lists){ if(r<L.length){ any=true; out.push(L[r]); if(out.length>=lim) break; } } if(!any) break; }
  return {version:0.6, generator:'Hakvision Empire (Kinshasa intégrée)', elements:out};
}
// interception des requêtes Overpass pour Kinshasa
{ const _f=window.fetch.bind(window);
  window.fetch=function(url,opt){
    try{ const u=String(url&&url.url||url);
      if(/overpass|interpreter/.test(u)&&opt&&typeof opt.body==='string'&&opt.body.startsWith('data=')){
        const q=decodeURIComponent(opt.body.slice(5).replace(/\+/g,' '));
        return kinAnswer(q).then(js=>js?new Response(JSON.stringify(js),{status:200,headers:{'Content-Type':'application/json'}}):_f(url,opt)).catch(()=>_f(url,opt)); }
    }catch(e){}
    return _f(url,opt); }; }
// ---------------------------------------------------------
// Les quartiers : OpenStreetMap compte ≈ 750 000 maisons dans Kinshasa, trop pour être rangées dans le jeu.
// On garde le nombre réel de maisons par carré de 0,015° (index.json, « d ») et on bâtit des maisons
// basses à cette densité, en évitant le fleuve, les grandes routes, les aéroports et les vrais bâtiments.
const KIN_NOFILL=[[-4.400,15.410,-4.368,15.480],[-4.336,15.312,-4.316,15.342]];   // pistes de N'djili et de Ndolo
function kinWater(la,lo){ if(typeof CONGO_RIVER==='undefined') return false; let inside=false;
  for(const poly of CONGO_RIVER) for(const r of poly){ for(let a=0,b=r.length-1;a<r.length;b=a++){ const [xa,ya]=r[a], [xb,yb]=r[b]; if((ya>la)!==(yb>la)&&lo<(xb-xa)*(la-ya)/(yb-ya)+xa) inside=!inside; } }
  return inside; }
/* ---------- vraies maisons de Kinshasa (Overture Maps : OpenStreetMap + Google Open Buildings) ----------
   avion/kinb/ : 1,27 million de bâtiments, chacun à sa vraie place, avec sa vraie taille et son orientation (rectangle orienté, 8 octets).
   Un fichier par carré de 0,03° (comme kin/), découpé en 16 petites cases de 0,0075° = les cases de maisons de la 3D.
   Dans chaque petite case, les bâtiments sont rangés du plus visible au moins visible : la 3D prend les N premiers selon l'appareil. */
const KINB={idx:null,idxP:null,tiles:new Map()};
function kinbIndex(){ if(KINB.idx) return Promise.resolve(KINB.idx); if(!KINB.idxP) KINB.idxP=fetch('kinb/index.json').then(r=>r.ok?r.json():null).then(j=>{ KINB.idx=j; return j; }).catch(()=>{ KINB.idxP=null; return null; }); return KINB.idxP; }
function kinbTile(i,j){ const k=i+'_'+j; if(KINB.tiles.has(k)) return KINB.tiles.get(k);
  const p=fetch('kinb/b'+k+'.bin').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
  KINB.tiles.set(k,p); const cap=(typeof GQ!=='undefined'&&GQ.mob)?6:16; while(KINB.tiles.size>cap) KINB.tiles.delete(KINB.tiles.keys().next().value);
  return p; }
// les maisons d'une case de 0,0075° : null si le jeu n'a pas ces données (on garde alors les maisons générées)
async function kinReal(c,budget){
  const ix=await kinbIndex(); if(!ix) return null; const T=ix.cell, SB=ix.sub, la=(c.s+c.n)/2, lo=(c.w+c.e)/2, ti=Math.floor(la/T), tj=Math.floor(lo/T);
  if(!(ti+'_'+tj in ix.tiles)) return null; const buf=await kinbTile(ti,tj); if(!buf) return null;
  try{ if(typeof G!=='undefined'&&G&&G.viewer&&KINB.crV!==G.viewer){ KINB.crV=G.viewer; const cd=G.viewer.creditDisplay, cr=new Cesium.Credit('Bâtiments de Kinshasa : © OpenStreetMap (ODbL), Overture Maps, Google Open Buildings (CC BY 4.0)'); if(cd.addStaticCredit) cd.addStaticCredit(cr); else if(cd.addDefaultCredit) cd.addDefaultCredit(cr); } }catch(e){}   /* crédits demandés par les licences */
  const scene=await ocTile(ti,tj);
  const dv=new DataView(buf), ri=Math.min(SB-1,Math.max(0,Math.floor((la-ti*T)/(T/SB)))), rj=Math.min(SB-1,Math.max(0,Math.floor((lo-tj*T)/(T/SB)))), su=ri*SB+rj;
  let off=64; for(let k=0;k<su;k++) off+=dv.getUint32(k*4,true)*8; const n=Math.min(budget,dv.getUint32(su*4,true)), out=[], K=111320, s0=ti*T, w0=tj*T;
  if(scene) for(const row of scene.b){
    if(ocLarge(row)) continue;
    const p=ocPoint(row[7],row[8]);
    if(p.lat>=c.s&&p.lat<c.n&&p.lon>=c.w&&p.lon<c.e) out.push(ocBuilding(row));
    if(out.length>=budget) return out;
  }
  for(let k=0;k<n&&out.length<budget;k++){ const o=off+k*8, lat=s0+dv.getUint16(o,true)/1e5, lon=w0+dv.getUint16(o+2,true)/1e5, hl=dv.getUint8(o+4)/4, hw=dv.getUint8(o+5)/4, an=dv.getUint8(o+6)/255*Math.PI, fl=dv.getUint8(o+7), lv=fl&15, kd=fl>>4;
    if((scene&&ocCovered(lat,lon))||KIN_NOFILL.some(z=>lat>z[0]&&lat<z[2]&&lon>z[1]&&lon<z[3])) continue;
    const cl=Math.cos(lat*Math.PI/180), ca=Math.cos(an), sa=Math.sin(an);
    const g=[[-hl,-hw],[hl,-hw],[hl,hw],[-hl,hw],[-hl,-hw]].map(([x,y])=>({lat:lat+(x*sa+y*ca)/K, lon:lon+(x*ca-y*sa)/(K*cl)}));
    const tags={building:kd===1?'church':kd===2?'commercial':lv>=3?'apartments':'house','building:levels':String(lv)};
    out.push({type:'way',id:8e12+ti*1e9+tj*1e6+su*1e4+k,tags,geometry:g}); }
  return out; }
async function kinFill(c,budget,real){
  const ix=await kinIndex(); if(!ix||!ix.d) return [];
  const T=ix.cell, D=ix.dcell||0.015, i=Math.floor((c.s+c.n)/2/T), j=Math.floor((c.w+c.e)/2/T);
  const t=ix.tiles[i+'_'+j]?await kinTile(i,j):null;
  // cases déjà prises (~11 m) : vrais bâtiments et grandes routes
  const cs=0.0001, occ=new Set(), mark=(la,lo,r)=>{ const a=Math.floor(la/cs), b=Math.floor(lo/cs); for(let x=-r;x<=r;x++) for(let y=-r;y<=r;y++) occ.add((a+x)*100000+(b+y)); };
  for(const el of real||[]){ const g=el.geometry; if(!g) continue; let s=90,w=180,n=-90,e=-180; for(const p of g){ if(p.lat<s)s=p.lat; if(p.lat>n)n=p.lat; if(p.lon<w)w=p.lon; if(p.lon>e)e=p.lon; }
    for(let la=s;la<=n+cs;la+=cs) for(let lo=w;lo<=e+cs;lo+=cs) mark(la,lo,0); }
  if(t) for(const [hk,ow,arr] of t.r){ const g=kinDec(arr,t.i*T,t.j*T), r=hk<=2?2:1;
    for(let k=1;k<g.length;k++){ const A=g[k-1], B=g[k], st=Math.max(1,Math.ceil(Math.hypot(B.lat-A.lat,B.lon-A.lon)/(cs*0.7))); for(let q=0;q<=st;q++) mark(A.lat+(B.lat-A.lat)*q/st, A.lon+(B.lon-A.lon)*q/st, r); } }
  const out=[], K=111320, hsh=(x,y,z)=>{ let h=(x*374761393+y*668265263+z*2147483647)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };
  let tot=0; const subs=[];
  for(let a=Math.floor(c.s/D+1e-9);a*D<c.n-1e-9;a++) for(let b=Math.floor(c.w/D+1e-9);b*D<c.e-1e-9;b++){ const N=ix.d[a+'_'+b]||0; if(!N) continue;
    const fr=(Math.min(c.n,(a+1)*D)-Math.max(c.s,a*D))*(Math.min(c.e,(b+1)*D)-Math.max(c.w,b*D))/(D*D); if(fr<=0) continue; subs.push([a,b,N,fr]); tot+=N*fr; }
  for(const [a,b,N,fr] of subs){
    const want=Math.min(budget*N*fr/tot, N*fr*0.9); if(want<1) continue;
    const s0=a*D, w0=b*D, la0=s0+D/2, lo0=w0+D/2, cl=Math.cos(la0*Math.PI/180), H=D*K, W=D*K*cl;
    const th=(hsh(a,b,7)-0.5)*0.5, ct=Math.cos(th), sn=Math.sin(th), sp=Math.max(13,Math.sqrt(H*W/N));
    // la partie du carré qui tombe dans cette case, en mètres autour du centre du carré
    const y0=(Math.max(c.s,s0)-la0)*K, y1=(Math.min(c.n,s0+D)-la0)*K, x0=(Math.max(c.w,w0)-lo0)*K*cl, x1=(Math.min(c.e,w0+D)-lo0)*K*cl, m=0.3*Math.max(x1-x0,y1-y0);
    const u0=Math.floor((x0-m)/sp), u1=Math.ceil((x1+m)/sp), v0=Math.floor((y0-m)/sp), v1=Math.ceil((y1+m)/sp), pr=want/Math.max(1,(x1-x0)*(y1-y0)/(sp*sp));
    for(let u=u0;u<=u1;u++) for(let v=v0;v<=v1;v++){
      if(hsh(u+a*977,v+b*631,1)>pr) continue;
      // grille légèrement tournée, comme les parcelles des quartiers ; position fixe d'une visite à l'autre
      const x=(u+0.5+(hsh(u,v,2)-0.5)*0.25)*sp, y=(v+0.5+(hsh(u,v,3)-0.5)*0.25)*sp, xr=x*ct-y*sn, yr=x*sn+y*ct;
      if(xr<x0||xr>=x1||yr<y0||yr>=y1) continue;
      const la=la0+yr/K, lo=lo0+xr/(K*cl);
      if(occ.has(Math.floor(la/cs)*100000+Math.floor(lo/cs))) continue;
      if(KIN_NOFILL.some(z=>la>z[0]&&la<z[2]&&lo>z[1]&&lo<z[3])||kinWater(la,lo)) continue;
      const r=hsh(u,v,4), hw=(5+hsh(u,v,5)*4.5)/2, hl=(6.5+hsh(u,v,6)*6)/2, f=hsh(u,v,8)<0.5?th:th+Math.PI/2, cf=Math.cos(f), sf=Math.sin(f);
      const g=[[-hw,-hl],[hw,-hl],[hw,hl],[-hw,hl],[-hw,-hl]].map(([px,py])=>({lat:la+(px*sf+py*cf)/K, lon:lo+(px*cf-py*sf)/(K*cl)}));
      const tags=r<0.05?{building:'apartments','building:levels':String(2+Math.floor(hsh(u,v,9)*3))}:{building:'house','building:levels':r<0.82?'1':'2'};
      out.push({type:'way',id:9e12+a*1e10+b*1e6+(u+500)*1000+(v+500),tags,geometry:g}); }
  }
  return out;
}


// OpenCities • scène produite localement par buildScene. Unités de 0,5 m
// est/nord depuis le centre. La scène est découpée comme les cases OSM du jeu.
const OC_KIN={tiles:new Map(),keys:new Set(['-143_508', '-144_508', '-144_509', '-144_510', '-145_508', '-145_509', '-145_510', '-145_511', '-146_509', '-146_510', '-146_511', '-146_512', '-146_513', '-147_511', '-147_512', '-147_513', '-148_511', '-148_512'])};
const ocPoint=(x,y)=>({lat:-4.345+y/222640,lon:15.355+x/(222640*Math.cos(4.345*Math.PI/180))});
function ocCredit(){
  if(typeof G==='undefined'||!G?.viewer||OC_KIN.viewer===G.viewer) return;
  const display=G.viewer.creditDisplay||G.viewer.scene.frameState.creditDisplay;
  display.addStaticCredit(new Cesium.Credit('Carte <a href="https://opencities.dev">OpenCities</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>',true));
  OC_KIN.viewer=G.viewer;
}
async function ocTile(i,j){
  const key=i+'_'+j;
  if(!OC_KIN.keys.has(key)) return null;
  if(!OC_KIN.tiles.has(key)){
    const request=fetch('kin/oc'+key+'.json').then(r=>r.ok?r.json():null).then(data=>{
      if(!data) return null;
      data.ids=new Set(data.b.map(row=>row[0]));
      return data;
    }).catch(()=>null);
    OC_KIN.tiles.set(key,request);
    if(OC_KIN.tiles.size>8) OC_KIN.tiles.delete(OC_KIN.tiles.keys().next().value);
  }
  const data=await OC_KIN.tiles.get(key);
  if(data) ocCredit();
  return data;
}
function ocLarge(row){ return row[1]>=22||row[6]>=350||row[4]; }
function ocBuilding(row){
  const [id,h,base,building,name,paint]=row, geometry=[];
  for(let n=7;n<row.length;n+=2) geometry.push(ocPoint(row[n],row[n+1]));
  geometry.push(geometry[0]);
  return {type:'way',id,geometry,tags:{height:h/2,base:base/2,building,name,paint,oc:true}};
}
// Ne pas superposer les rectangles Overture aux contours des zones reconstruites.
function ocCovered(lat,lon){
  return [[-4.324,15.263,-4.294,15.322],[-4.335,15.285,-4.324,15.321],
    [-4.384,15.34,-4.367,15.354],[-4.392,15.389,-4.378,15.43],
    [-4.374,15.405,-4.361,15.429]].some(([s,w,n,e])=>lat>=s&&lat<n&&lon>=w&&lon<e);
}

function kinPriority(el){
  const t=el.tags, h=Number(t.height)||Number(t['building:levels'])*3.2;
  return el.id===831449546?1000+h:h>=25?h:0;
}

// Arbres OpenCities et alignements décoratifs, regroupés par case de maisons.
async function ocTrees(c){
  const tile=await ocTile(Math.floor((c.s+c.n)/.06),Math.floor((c.w+c.e)/.06));
  const result=[], limit=GQ.mini?24:GQ.mob?65:180;
  if(tile) for(let i=0;i<tile.t.length&&result.length<limit;i+=3){
    const p=ocPoint(tile.t[i],tile.t[i+1]);
    if(p.lat<c.s||p.lat>=c.n||p.lon<c.w||p.lon>=c.e) continue;
    const value=tile.t[i+2];
    result.push({...p,h:(value%1000)/10,palm:Math.floor(value/1000)===3});
  }
  return result;
}
function ocGrove(points,gb){
  const C=Cesium, instances=[], vertexFormat=C.PerInstanceColorAppearance.VERTEX_FORMAT;
  for(const p of points){
    const {lat,lon,h,palm}=p, frame=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(lon,lat,gb(p)));
    const part=(geometry,z,paint,x=0,y=0)=>instances.push(new C.GeometryInstance({
      geometry,modelMatrix:C.Matrix4.multiplyByTranslation(frame,new C.Cartesian3(x,y,z),new C.Matrix4()),
      attributes:{color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(paint))}
    }));
    const i=Math.abs(Math.round(lon*1e6))%4, radius=h*(.27+i*.035);
    part(new C.CylinderGeometry({length:h*.78,topRadius:.14,bottomRadius:.28,slices:5,vertexFormat}),h*.35,'#684d36');
    part(new C.EllipsoidGeometry({radii:new C.Cartesian3(radius,radius*.92,h*(palm ? .16 : .28)),
      stackPartitions:5,slicePartitions:7,vertexFormat}),h*(palm ? .84 : .66),['#477139','#5e823c','#375f3c','#678944'][i]);
    if(!GQ.mob&&!palm)for(let k=0;k<5;k++){
      const a=i+k*2.40;
      part(new C.EllipsoidGeometry({radii:new C.Cartesian3(radius*.64,radius*.59,radius*.49),
        stackPartitions:4,slicePartitions:6,vertexFormat}),h*(.52+.079*k),
        ['#44632e','#536f39','#708947','#536d35','#647d39'][k],radius*.61*Math.cos(a),radius*.61*Math.sin(a));
    }
  }
  return new C.Primitive({geometryInstances:instances,allowPicking:false,shadows:GQ.hq?C.ShadowMode.CAST_ONLY:C.ShadowMode.DISABLED,
    appearance:GQ.mini?new C.PerInstanceColorAppearance({closed:true,translucent:false}):kinFoliage()});
}
// Variation du feuillage en coordonnées terrestres pour que le grain ne glisse
// pas lorsque la caméra se déplace. Les troncs restent opaques.
function kinFoliage(){
  const C=Cesium;
  return new C.PerInstanceColorAppearance({closed:true,translucent:false,vertexShaderSource:`
    in vec3 position3DHigh;
    in vec3 position3DLow;
    in vec3 normal;
    in vec4 color;
    in float batchId;
    out vec3 v_world;
    out vec3 v_normal;
    out vec3 v_paint;
    out vec3 v_eye;
    void main(){
      vec4 p=czm_computePosition();
      v_eye=-(czm_modelViewRelativeToEye*p).xyz;
      v_world=position3DLow;
      v_normal=czm_normal*normal;
      v_paint=color.rgb;
      gl_Position=czm_modelViewProjectionRelativeToEye*p;
    }`,fragmentShaderSource:`
    in vec3 v_world;
    in vec3 v_normal;
    in vec3 v_paint;
    in vec3 v_eye;
    float leafHash(vec3 p){
      vec3 a=fract(p*vec3(.1031,.11369,.13787));
      a+=dot(a,a.yzx+19.19);
      return fract((a.x+a.y)*a.z);
    }
    void main(){
      vec3 n=normalize(v_normal);
      vec3 paint=v_paint;
      float sun=clamp(dot(n,czm_lightDirectionEC),0.,1.);
      if(paint.g>paint.r){
        float detail=1.-smoothstep(70.,410.,length(v_eye));
        float flecks=leafHash(floor(v_world*7.));
        float clump=leafHash(floor(v_world*1.65));
        float rim=abs(dot(n,normalize(v_eye)));
        if(rim<detail*.48 && flecks+clump<.86) discard;
        paint*=mix(.94,.56+.52*flecks+.46*clump,detail);
        paint+=vec3(.085,.075,.016)*sun;
      }
      out_FragColor=vec4(paint*(.66+.38*sun)*clamp(czm_lightColor,.12,1.),1.);
    }`});
}

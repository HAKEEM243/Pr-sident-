/* =========================================================
   Hakvision Empire — décor 3D plus vivant, sans alourdir le jeu
   1. Villes : les bâtiments OpenStreetMap sans hauteur connue
      prennent une hauteur plausible (tours au centre des grandes
      villes, maisons en périphérie) ; la nuit, fenêtres allumées.
   2. Aéroports : hangars, gare cargo et conteneurs, dépôt de
      carburant, parkings et voitures, hôtel, arbres — tout dans
      UN SEUL dessin (une primitive Cesium) par aéroport.
   Décor généré (formes simples), pas des modèles des vrais bâtiments.
   ========================================================= */
'use strict';
// centres-villes (lat, lon) : tours et immeubles autour
const CITY_CENTERS={Kinshasa:[-4.3195,15.3070],Lubumbashi:[-11.6640,27.4790],Goma:[-1.6790,29.2260],'Mbuji-Mayi':[-6.1360,23.5900],Kisangani:[0.5150,25.1910],
  Bukavu:[-2.5080,28.8610],Kananga:[-5.8960,22.4170],Kolwezi:[-10.7160,25.4740],Matadi:[-5.8170,13.4500],Brazzaville:[-4.2660,15.2830],Luanda:[-8.8150,13.2300],
  Lagos:[6.4500,3.4000],Nairobi:[-1.2860,36.8170],Johannesburg:[-26.2040,28.0470],Addis:[9.0100,38.7600],'Addis-Abeba':[9.0100,38.7600],Abidjan:[5.3200,-4.0200],Dakar:[14.6930,-17.4470],
  Accra:[5.5560,-0.1970],'Le Caire':[30.0440,31.2360],Casablanca:[33.5950,-7.6190],Paris:[48.8566,2.3522],Londres:[51.5072,-0.1276],Bruxelles:[50.8467,4.3525],
  Dubaï:[25.1972,55.2744],Doha:[25.2854,51.5310],Istanbul:[41.0082,28.9784],'New York':[40.7128,-74.0060],Tokyo:[35.6812,139.7671],Pékin:[39.9042,116.4074],
  Shanghai:[31.2304,121.4737],'Hong Kong':[22.2800,114.1600],Singapour:[1.2840,103.8510],Francfort:[50.1109,8.6821],Madrid:[40.4168,-3.7038],Rome:[41.9028,12.4964]};
// population de la ville (millions) pour la hauteur des tours : population du jeu si connue, sinon trafic de l'aéroport
function _scCityPop(city){ let best=0; for(const c of AIRPORT_CODES){ const a=AP(c); if(a.city!==city) continue; const p=typeof cityPop==='function'?cityPop(c):null; best=Math.max(best,p||Math.min(20,(a.traffic||0)*0.4)); } return best||1; }
let _scCC=null;
function _scCenters(){ if(_scCC) return _scCC; _scCC=Object.entries(CITY_CENTERS).map(([n,[lat,lon]])=>({n,lat,lon,pop:_scCityPop(n)})); return _scCC; }
const _scRnd=id=>{ let x=(id*2654435761)>>>0; x^=x>>>15; x=(x*2246822519)>>>0; x^=x>>>13; return (x>>>0)/4294967296; };
function sceneryHeight(el,g,t,h){
  const b=t.building; if(b==='house'||b==='detached'||b==='hut'||b==='garage'||b==='shed'||b==='roof') return h;
  const p=g[0], r=_scRnd(el.id); let best=null, bd=1e9;
  for(const c of _scCenters()){ if(Math.abs(c.lat-p.lat)>0.4||Math.abs(c.lon-p.lon)>0.4) continue; const d=gcDist(c,p); if(d<bd){ bd=d; best=c; } }
  if(!best||bd>14) return h;
  // aire au sol (m²) : les grandes emprises deviennent des immeubles, les petites restent basses
  let area=0; for(let i=0;i<g.length-1;i++){ area+=(g[i].lon*g[i+1].lat-g[i+1].lon*g[i].lat); } area=Math.abs(area/2)*111320*111320*Math.cos(p.lat*Math.PI/180);
  // la plupart des immeubles font quelques étages ; seules quelques grandes emprises du centre montent haut
  const big=Math.min(1,area/1500), core=Math.max(0,1-bd/(1.5+Math.sqrt(best.pop)*0.5)), mid=Math.max(0,1-bd/8);
  const maxH=25+Math.sqrt(best.pop)*13;   // Kinshasa (17 M) : ~80 m au plus pour un bâtiment sans hauteur connue
  if(core>0&&big>0.5&&r<0.3) return Math.max(h,10+maxH*core*(0.3+0.7*r)*big);
  if(core>0&&r<0.7) return Math.max(h,6+core*18*(0.4+r));
  if(mid>0&&r<0.5) return Math.max(h,5+mid*9*(0.4+r));
  return h;
}
function sceneryColor(el,t,h,col){
  const C=Cesium, r=_scRnd(el.id+7);
  if(typeof AP3D!=='undefined'&&AP3D.night&&typeof osmBuildCell!=='function'){ const lit=h>15?0.75:0.45; if(r<lit){ const w=0.55+0.4*_scRnd(el.id+11); return new C.Color(w,w*0.82,w*0.5,1); } return new C.Color(0.10,0.11,0.14,1); }
  if(h<9&&r<0.55){ const k=_scRnd(el.id+3); return k<0.35?new C.Color(0.55,0.33,0.22,1):k<0.6?new C.Color(0.62,0.64,0.66,1):k<0.8?new C.Color(0.30,0.42,0.58,1):new C.Color(0.78,0.74,0.66,1); }   // toits de tôle (rouille, gris, bleu)
  if(h>40){ const k=_scRnd(el.id+5); return k<0.5?new C.Color(0.42,0.55,0.66,1):k<0.8?new C.Color(0.70,0.74,0.78,1):new C.Color(0.86,0.84,0.78,1); }   // tours de verre
  return col;
}

/* ---------- décor des aéroports ---------- */
function airportScenery(code,N){
  const C=Cesium, V=G.viewer, A=AP(code), ap=apronOf(code), r=ap&&ap.rw; if(!A||!r) return;
  const EL=typeof gElev==='function'?gElev(code):0, s=ap.side, gx=ap.x, a0=ap.a, big=A.cls>=3, lite=GQ.mini||G.lite, night=!!AP3D.night;
  const span=Math.round((big?1900:700)*(1+0.1*Math.min(5,A.xp||0))), inst=[], hdg=r.hdg, hR=C.Math.toRadians(hdg);
  const col=(h,a=1)=>C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(h).withAlpha(a));
  const at=(along,side,z)=>{ const p=fromRw(r,along,side); return C.Cartesian3.fromDegrees(p.lon,p.lat,EL+(z||0)); };
  const frame=(along,side,z,rot)=>C.Transforms.headingPitchRollToFixedFrame(at(along,side,z),new C.HeadingPitchRoll(hR+(rot||0),0,0));
  // boîte : longueur le long de la piste (L), profondeur (W), hauteur (H)
  const box=(along,side,L,W,H,c,rot,z0)=>{ const m=frame(along,side,(z0||0)+H/2,rot); inst.push(new C.GeometryInstance({geometry:C.BoxGeometry.fromDimensions({dimensions:new C.Cartesian3(W,L,H),vertexFormat:C.PerInstanceColorAppearance.VERTEX_FORMAT}),modelMatrix:m,attributes:{color:col(c)}})); };
  const cyl=(along,side,R,H,c,top,z0)=>{ const m=frame(along,side,(z0||0)+H/2); inst.push(new C.GeometryInstance({geometry:new C.CylinderGeometry({length:H,topRadius:top==null?R:top,bottomRadius:R,slices:lite?8:14,vertexFormat:C.PerInstanceColorAppearance.VERTEX_FORMAT}),modelMatrix:m,attributes:{color:col(c)}})); };
  const land=x=>gx+s*x;   // côté ville (derrière le terminal)
  const win=night?'#ffd98a':'#2b4f73';
  // hangars de maintenance, du côté des pistes, au-delà du bout du terminal
  const nH=big?3:1;
  const cc=(S.company&&S.company.color)||'#ffd60a';
  for(let i=0;i<nH;i++){ const a=a0-span/2-280-i*170, L=big?140:90, W=big?100:70, H=big?30:20; box(a,land(70),L,W,H,'#d1d5db'); box(a,land(70),L*0.9,W*0.7,H+5,'#e5e7eb'); box(a,land(70)-s*(W/2+0.6),L*0.92,1.2,H-4,night?'#fef3c7':'#475569'); box(a,land(70)-s*(W/2+0.8),L*0.94,1,3,cc,0,H-6); }
  // gare cargo + conteneurs, de l'autre côté
  if(big){ const a=a0+span/2+(A.xp>=4?span*0.55+700:420); box(a,land(70),200,60,14,'#e5e7eb'); box(a,land(70),204,62,1.5,'#f97316');
    if(!lite) for(let i=0;i<10;i++) for(let j=0;j<2;j++) box(a-80+i*17,land(20)-s*j*4,12,2.4,2.6+(i%3===0?2.6:0),['#dc2626','#2563eb','#16a34a','#f59e0b','#475569'][(i+j*3)%5]); }
  // dépôt de carburant : cuves rondes
  const fa=a0-span/2-120, fx=land(380);
  for(let i=0;i<(big?4:2);i++) for(let j=0;j<2;j++){ cyl(fa-i*48,fx+s*j*48,17,15,'#f1f5f9'); cyl(fa-i*48,fx+s*j*48,17.3,1.4,'#dc2626',null,11); cyl(fa-i*48,fx+s*j*48,17,1.2,'#cbd5e1',12,15); }
  // parkings avec voitures, devant le terminal côté ville
  const pk=land(230), pl=Math.min(span*0.8,900);
  box(a0,pk,pl,90,0.25,'#374151');
  if(!lite){ const cars=['#f8fafc','#111827','#9ca3af','#b91c1c','#1d4ed8','#e5e7eb','#78716c']; let k=0;
    for(let x=-pl/2+10;x<pl/2-10;x+=6.5) for(const row of [-32,-10,10,32]) if(_scRnd(k++ + code.charCodeAt(0)*97)<0.72) box(a0+x,pk+s*row,4.5,1.9,1.5,cars[k%cars.length]); }
  // route d'accès et tour de bureaux / hôtel
  box(a0,land(300),span+600,16,0.3,'#4b5563');
  const hh=big?(A.xp>=5?75:45):18;
  box(a0+span*0.3,land(330),40,26,hh,'#cbd5e1'); box(a0+span*0.3,land(330)-s*13.2,36,0.6,hh-4,win);
  if(big&&A.xp>=5){ box(a0-span*0.3,land(340),34,24,hh*0.8,'#e2e8f0'); box(a0-span*0.3,land(340)-s*12.2,30,0.6,hh*0.8-4,win); }
  // arbres le long de la route
  if(!lite) for(let x=-span/2-250;x<span/2+250;x+=28){ const z=_scRnd(Math.round(x)+code.charCodeAt(1)); const sd=land(312)+s*(z*6), gc=['#2f6b2a','#3a7d32','#4a8c3a','#2c5f2d'][Math.floor(z*4)%4];   /* arbres tropicaux (manguiers ronds et palmiers), plus de sapins */
    if(z<0.32){ cyl(a0+x,sd,0.35,11,'#8b6b4a'); cyl(a0+x,sd,1.2,0.9,'#3f7d32',4.6,10.6); cyl(a0+x,sd,4.6,0.7,'#4a8c3a',1.6,11.5); }
    else { const R=3.2+z*2.2; cyl(a0+x,sd,0.55,4.2,'#6b4423'); cyl(a0+x,sd,R*0.55,2.2,gc,R,3.4); cyl(a0+x,sd,R,2.4,gc,R*0.85,5.6); cyl(a0+x,sd,R*0.85,2,gc,R*0.35,8); } }
  if(!inst.length) return;
  const prim=V.scene.primitives.add(new C.Primitive({geometryInstances:inst, appearance:new C.PerInstanceColorAppearance({flat:false,closed:true,translucent:false}), asynchronous:true, shadows:GQ.hq?C.ShadowMode.CAST_ONLY:C.ShadowMode.DISABLED}));
  N.rwy.push(prim);
}
if(typeof airportProps==='function'){ const _ap=airportProps; airportProps=function(code,N){ _ap(code,N); try{ if(!window.SE_SAFE) airportScenery(code,N); }catch(e){ console.warn(e); } }; }

/* ---------- bâtiments détaillés : façades avec fenêtres, toits en pente ----------
   Les formes au sol sont les vraies (OpenStreetMap). Un petit shader dessine sur les murs
   les étages, les fenêtres et les vitrines ; la nuit, une partie des fenêtres s'allume
   (selon la position réelle du soleil). Les maisons basses reçoivent un toit à 4 pans. */
const FACADE_VS=`in vec3 position3DHigh;
in vec3 position3DLow;
in vec3 normal;
in vec4 color;
in float batchId;
out vec3 v_positionEC;
out vec3 v_normalEC;
out vec4 v_color;
out vec3 v_fac;
out vec3 v_sty;
out float v_night;
void main(){
  vec4 p = czm_computePosition();
  vec3 orgh = czm_batchTable_orgh(batchId), orgl = czm_batchTable_orgl(batchId), sty = czm_batchTable_sty(batchId);
  vec3 local = (position3DHigh - orgh) + (position3DLow - orgl);
  vec3 up = normalize(orgh + orgl);
  float wall = 1.0 - step(0.6, abs(dot(normal, up)));
  vec3 tg = cross(up, normal); float tl = length(tg); tg = tl > 1e-4 ? tg / tl : vec3(1.0, 0.0, 0.0);
  v_fac = vec3(dot(local, up), dot(local, tg), wall);
  v_sty = sty;
  v_night = 1.0 - step(-0.04, dot(czm_sunDirectionWC, up));
  v_positionEC = (czm_modelViewRelativeToEye * p).xyz;
  v_normalEC = czm_normal * normal;
  v_color = color;
  gl_Position = czm_modelViewProjectionRelativeToEye * p;
}`;
const FACADE_FS=`in vec3 v_positionEC;
in vec3 v_normalEC;
in vec4 v_color;
in vec3 v_fac;
in vec3 v_sty;
in float v_night;
float hsh(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 positionToEyeEC = -v_positionEC;
  vec3 normalEC = normalize(v_normalEC);
  vec4 color = czm_gammaCorrect(v_color);
  vec3 emis = vec3(0.0);
  float d = length(v_positionEC);
  if (v_fac.z > 0.5) {
    float fh = v_sty.x, h = v_fac.x, s = v_fac.y, dens = v_sty.y, seed = floor(v_sty.z + 0.5);
    bool residence = dens < 0.0;
    dens = abs(dens);
    float fl = floor(h / fh), fy = fract(h / fh), cx = floor(s / 2.8), fx = fract(s / 2.8);
    float near = 1.0 - smoothstep(0.35,1.3,fwidth(s/2.8)+fwidth(h/fh));
    bool curtain = dens > 0.9;
    float wx0 = curtain ? 0.05 : 0.2, wy0 = curtain ? 0.12 : 0.3, wy1 = curtain ? 0.94 : 0.82;
    bool inWin = fy > wy0 && fy < wy1 && fx > wx0 && fx < 1.0 - wx0 && h > 0.9;
    float r = hsh(vec2(fl, cx) + seed);
    vec3 base = color.rgb;
    if (fy < 0.07 && !curtain) base *= 0.80;                          // bandeau entre les étages
    if (h < fh && dens > 0.3 && !curtain) base *= 0.9;                // rez-de-chaussée
    vec3 c = base;
    if (inWin && r < dens) {
      vec3 glass = mix(vec3(0.13, 0.18, 0.25), vec3(0.42, 0.52, 0.62), hsh(vec2(cx * 1.7, fl) + seed) * 0.7);
      if (fl < 0.5 && dens > 0.3 && !curtain) glass = mix(glass, vec3(0.55, 0.45, 0.30), 0.35); // vitrines
      c = glass;
      if (v_night > 0.5 && r < dens * 0.62) emis = vec3(1.0, 0.80, 0.48) * (0.55 + 0.45 * hsh(vec2(fl * 3.1, cx))) * clamp(1.0 - (d - 4000.0) / 8000.0, 0.0, 1.0);
    }
    // Immeubles de Kinshasa. Baies régulières, tableaux en retrait et
    // volets de largeur variable. Les détails fins s'estompent avec la distance.
    if (residence) {
      vec2 uv = vec2(s / 3.45, h / fh);
      vec2 cell = floor(uv);
      vec2 q = fract(uv);
      vec2 aa = clamp(fwidth(uv)*0.55,0.003,0.20);
      float shop = 1.0-step(1.0,cell.y);
      float wide = step(0.55,hsh(vec2(seed,1.0)));
      float roll = hsh(cell+seed);
      vec2 lower = mix(vec2(0.21-wide*0.095,0.275),vec2(0.085,0.055),shop);
      vec2 upper = vec2(1.0-lower.x,0.865);
      vec2 mask = smoothstep(lower-aa,lower+aa,q)*(1.0-smoothstep(upper-aa,upper+aa,q));
      float opening = mask.x*mask.y;
      float frame = 1.0-smoothstep(0.012,0.018+aa.x,abs(q.x-0.5));
      float shutter = step(0.64,roll)*smoothstep(0.60,0.61+aa.y,q.y+roll*0.25);
      vec3 glass = mix(vec3(0.066,0.095,0.112),vec3(0.22,0.295,0.35),q.y);
      glass *= 0.65+0.38*roll;
      glass = mix(glass,vec3(0.46,0.42,0.335),shutter);
      glass = mix(glass,vec3(0.065),frame);
      float topShade = smoothstep(0.01,0.21,upper.y-q.y);
      glass *= 0.45+0.55*topShade;
      float ledge = 1.0-smoothstep(0.026,0.035+aa.y,abs(q.y-lower.y+0.025));
      float wear = 0.93+0.06*hsh(vec2(cell.x,seed));
      vec3 plaster = base*wear*mix(0.62,1.0,smoothstep(0.03,0.23,1.0-q.y));
      plaster = mix(plaster,base*1.14,ledge*mask.x);
      float sign = shop*smoothstep(0.82,0.865,q.y)*step(q.y,0.982);
      plaster = mix(plaster,mix(vec3(0.03,0.17,0.19),vec3(0.52,0.16,0.055),hsh(vec2(seed,2.0))),sign);
      c = mix(plaster,glass,opening);
      base *= 0.76;
      emis = vec3(1.0,0.68,0.34)*opening*step(0.74,roll)*v_night*near;
    }
    // Tours kinoises : reflets du ciel, meneaux et brise-soleil par étage.
    if (dens > 1.0) {
      float fresnel = pow(1.0 - abs(dot(normalEC,normalize(positionToEyeEC))), 3.0);
      vec3 sky = mix(vec3(0.085,0.19,0.25), vec3(0.36,0.56,0.65), fresnel);
      vec3 pane = sky * (0.74 + 0.26*r) + 0.065*smoothstep(0.0,1.0,fy);
      vec2 aa = clamp(fwidth(vec2(s/2.8,h/fh))*0.5,0.005,0.22);
      vec2 edge = min(vec2(fx,fy),1.0-vec2(fx,fy));
      vec2 panes = smoothstep(vec2(0.055,0.095)-aa,vec2(0.055,0.095)+aa,edge);
      float frame = panes.x*panes.y;
      if (dens > 1.5) frame *= step(0.12,fx)*step(fy,0.84);
      c = mix(base*(0.62+0.38*step(0.09,fy)),pane,frame);
      emis *= frame * step(r,0.38);
      base = mix(base,sky,0.56);
    }
    color.rgb = mix(base, c, near) * mix(0.68,1.0,smoothstep(0.0,4.0,h));
    if (v_night > 0.5 && near < 1.0 && dens > 0.2) emis = max(emis, vec3(1.0, 0.82, 0.5) * 0.18 * dens * (1.0 - near));
  } else {
    color.rgb = mix(color.rgb, vec3(0.60, 0.60, 0.58), 0.55);   // toit-terrasse en béton
  }
  czm_materialInput materialInput;
  materialInput.normalEC = normalEC;
  materialInput.positionToEyeEC = positionToEyeEC;
  czm_material material = czm_getDefaultMaterial(materialInput);
  material.diffuse = color.rgb;
  material.alpha = 1.0;
  material.emission = emis + (v_sty.y<0.0 || v_sty.y>1.0 ? 0.065*color.rgb*(1.0-v_night) : vec3(0.0));
  out_FragColor = czm_phong(normalize(positionToEyeEC), material, czm_lightDirectionEC);
}`;
let _facadeApp=null;
function facadeAppearance(){ const C=Cesium; return new C.PerInstanceColorAppearance({flat:false, closed:true, translucent:false, vertexShaderSource:FACADE_VS, fragmentShaderSource:FACADE_FS}); }
const WALLS=['#f3ead8','#e9dcc0','#f1e4c8','#e2d3b5','#d9c7a3','#efe7da','#e6e1d7','#d6d9dc','#cfd8e0','#f2d9c4','#e8cfa8','#dcc9a8','#f5f0e6','#c9b79c','#e5d8c8'];
const ROOF_TIN=['#8b4a2b','#9a5634','#7c8288','#5d6b78','#3f5f86','#a33b2b','#6b7280','#b45309'];
// Les corniches suivent le contour de la tour, jusque dans les angles.
// Les volumes opaques partagent la primitive des toitures de la case.
// Galeries et protections solaires le long du mur le plus long.
// L'orientation du polygone donne la normale extérieure de cette façade.
function kinGallery(out,g,h,z,fh,id,vertexFormat){
  const C=Cesium;
  let length=0,a,b,area=0;
  for(let i=1;i<g.length;i++){
    const u=g[i-1],v=g[i],d=Math.hypot((u.lon-v.lon)*111000,(u.lat-v.lat)*110600);
    if(d>length){length=d;a=u;b=v;}
    area+=(u.lon-g[0].lon)*(v.lat-g[0].lat)-(v.lon-g[0].lon)*(u.lat-g[0].lat);
  }
  if(length<11||length>95)return;
  const angle=Math.atan2((b.lat-a.lat)*110600,(b.lon-a.lon)*111000);
  const position=C.Cartesian3.fromDegrees((a.lon+b.lon)/2,(a.lat+b.lat)/2,z);
  const frame=C.Matrix4.multiply(C.Transforms.eastNorthUpToFixedFrame(position),
    C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ(angle)),new C.Matrix4());
  const side=area>0?-1:1,span=length*.89;
  function beam(x,y,bottom,w,d,height,paint){
    out.push(new C.GeometryInstance({geometry:C.BoxGeometry.fromDimensions({
      dimensions:new C.Cartesian3(w,d,height),vertexFormat}),
      modelMatrix:C.Matrix4.multiplyByTranslation(frame,new C.Cartesian3(x,side*y,bottom+height/2),new C.Matrix4()),
      attributes:{color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(paint))}}));
  }
  beam(0,.82,fh-.3,span,1.78,.24,['#286567','#9b4c37','#d5a361','#708076'][id%4]);
  if(GQ.mob||id%3===0)return;
  const num=Math.max(2,Math.floor(span/5));
  for(let j=0;j<=num;j++)beam((j/num-.5)*(span-.3),1.42,-.45,.24,.24,fh+.18,'#c7bca9');
  for(let level=2;level*fh<h-.6;level++){
    const floor=level*fh;
    beam(0,.55,floor-.2,span,1.24,.21,'#eee2cb');
    beam(0,1.12,floor,span,.1,.61,'#beb5a4');
    beam(0,1.12,floor+.92,span,.085,.075,'#364448');
    for(let x=-span/2;x<=span/2;x+=3.8)beam(x,1.12,floor+.6,.065,.065,.33,'#364448');
  }
}
function kinTowerDetails(out,g,base,h,floor,id,vertexFormat){
  const C=Cesium, r=_roofFrame(g);
  if(!r||r.L>130||r.W>100) return;
  const ring=g.slice(0,-1);
  function slab(scale,z,depth,paint){
    const pts=ring.flatMap(q=>[r.lon+(q.lon-r.lon)*scale,r.lat+(q.lat-r.lat)*scale]);
    out.push(new C.GeometryInstance({
      geometry:new C.PolygonGeometry({polygonHierarchy:new C.PolygonHierarchy(C.Cartesian3.fromDegreesArray(pts)),
        height:base+z,extrudedHeight:base+z+depth,vertexFormat}),
      attributes:{color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(paint))}
    }));
  }
  slab(1.025,h-0.45,0.7,'#ede6d7');
  if(GQ.mini) return;
  slab(1.035,2*floor,0.55,'#d7c7af');
  if(!GQ.mob){
    const stride=id===29200152?2:4;
    for(let z=(2+stride)*floor;z<h-1;z+=stride*floor) slab(1.018,z,0.32,'#eee8df');
  }
  if(r.fill>0.72){
    slab(0.46,h+0.25,2.4,'#687980');
    slab(0.49,h+2.65,0.32,'#d9d4c8');
  }
}
// Toits en croupe. Une seule géométrie par teinte et par case, sans modèle
// chargé par maison. La longueur du faîtage dépend des proportions du bâtiment.
function kinHipRoof(batches,r,z,id){
  const metal=['#935d45','#986044','#808080','#686c70','#526678','#9f4935','#788082','#a9704a'];
  const C=Cesium, paint=metal[id%metal.length];
  if(!batches.has(paint)) batches.set(paint,[]);
  const dst=batches.get(paint), x=r.L/2+.24,y=r.W/2+.24;
  const h=Math.min(3.1,.48*Math.min(x,y)), ridge=Math.max(.12,x-y*.72);
  const frame=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(r.lon,r.lat,z));
  const ca=Math.cos(r.ang),sa=Math.sin(r.ang);
  const vertex=(a,b,c)=>C.Matrix4.multiplyByPoint(frame,new C.Cartesian3(a*ca-b*sa,a*sa+b*ca,c),new C.Cartesian3());
  const points=[vertex(-x,-y,0),vertex(x,-y,0),vertex(x,y,0),vertex(-x,y,0),vertex(-ridge,0,h),vertex(ridge,0,h)];
  for(const k of [0,1,5,0,5,4,1,2,5,2,3,4,2,4,5,3,0,4]){
    const p=points[k]; dst.push(p.x,p.y,p.z);
  }
}
function kinRoofs(batches){
  const C=Cesium,instances=[];
  for(const [paint,xyz] of batches){
    const geometry=new C.Geometry({
      attributes:{position:new C.GeometryAttribute({componentDatatype:C.ComponentDatatype.DOUBLE,
        componentsPerAttribute:3,values:new Float64Array(xyz)})},
      indices:C.IndexDatatype.createTypedArray(xyz.length/3,Array.from({length:xyz.length/3},(_,i)=>i)),
      primitiveType:C.PrimitiveType.TRIANGLES,boundingSphere:C.BoundingSphere.fromVertices(xyz)
    });
    instances.push(new C.GeometryInstance({geometry:C.GeometryPipeline.computeNormal(geometry),
      attributes:{color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(paint))}}));
  }
  return new C.Primitive({geometryInstances:instances,asynchronous:false,allowPicking:false,shadows:GQ.hq?C.ShadowMode.CAST_ONLY:C.ShadowMode.DISABLED,
    appearance:new C.PerInstanceColorAppearance({closed:true,translucent:false})});
}
function osmBuildCell(elements,gb,pinned){
  const hips=new Map();
  const C=Cesium, V=G.viewer, inst=[], roofs=[], VF=C.PerInstanceColorAppearance.VERTEX_FORMAT, FL=C.ComponentDatatype.FLOAT;
  const attr=v=>new C.GeometryInstanceAttribute({componentDatatype:FL,componentsPerAttribute:3,value:v});
  for(const el of elements){
    const g=el.geometry; if(!g||g.length<4) continue;
    const t=el.tags||{}; if(!t.building) continue;
    if(!pinned&&typeof osmSkip==='function'&&osmSkip(g[0].lat,g[0].lon)) continue;   // déjà dessiné par la case de la rive
    let h=parseFloat(t.height)||(parseFloat(t['building:levels'])||0)*3.2;
    const b=t.building;
    if(!h) h=b==='house'||b==='residential'||b==='detached'?6:b==='hangar'||b==='industrial'||b==='warehouse'?11:b==='terminal'||b==='transportation'?16:b==='apartments'?15:b==='commercial'||b==='office'?18:4+((el.id%7));
    if(!t.height&&!t['building:levels']) h=sceneryHeight(el,g,t,h);
    h=Math.min(h,450);
    const shade=0.78+((el.id%13)/13)*0.16, tall=Math.min(1,h/80);
    let col=new C.Color(shade-0.1*tall,shade-0.06*tall,shade-0.02*tall+(b==='hangar'?0.05:0),1);
    try{ col=sceneryColor(el,t,h,col); }catch(err){}
    if(h<=40){ const W=WALLS[(el.id*7)%WALLS.length]; col=C.Color.fromCssColorString(W); }   // murs peints (crème, beige, ocre, pastel…)
    const base=gb(g[0]), enc=C.EncodedCartesian3.fromCartesian(C.Cartesian3.fromDegrees(g[0].lon,g[0].lat,base-1));
    const indus=/hangar|industrial|warehouse|garage|shed|roof/.test(b), dens=indus?0.06:h>40?0.95:h>14?0.82:0.6;
    const tower=pinned&&el.id<1e10&&h>=30&&!indus&&g[0].lat< -4.29&&g[0].lat> -4.42&&g[0].lon>15.2&&g[0].lon<15.52;
    const floor=tower||t.oc?h/(Number(t['building:levels'])||Math.max(1,Math.round(h/3.5))):h>40?3.7:3.1;
    const style=tower?(el.id%2?1.2:1.6):t.oc&&!indus?-dens:dens;
    if(t.paint) col=C.Color.fromCssColorString(t.paint);
    else if(tower) col=C.Color.fromCssColorString(['#dbceba','#b8cbd0','#f1e8d8','#a7b3b8'][el.id%4]);
    try{ inst.push(new C.GeometryInstance({id:'b'+el.id, geometry:new C.PolygonGeometry({polygonHierarchy:new C.PolygonHierarchy(C.Cartesian3.fromDegreesArray(g.slice(0,-1).flatMap(v=>[v.lon,v.lat]))), height:base+(t.base||-6), extrudedHeight:base+h, vertexFormat:VF}),
      attributes:{color:C.ColorGeometryInstanceAttribute.fromColor(col), orgh:attr([enc.high.x,enc.high.y,enc.high.z]), orgl:attr([enc.low.x,enc.low.y,enc.low.z]), sty:attr([floor, style, (el.id%997)/7.3])}})); }catch(err){ continue; }
    if(tower) kinTowerDetails(roofs,g,base,h,floor,el.id,VF);
    if(t.oc){
      const r=_roofFrame(g);
      if(h>=9&&h<30&&!indus&&!GQ.mini&&roofs.length<(GQ.mob?50:580))kinGallery(roofs,g,h,base,floor,el.id,VF);
      if(r&&h<16&&r.fill>.75&&r.L*r.W<1800&&r.W<40) kinHipRoof(hips,r,base+h,el.id);
      else if(r&&!tower&&!GQ.mini&&h>5&&r.fill>.55&&r.L*r.W>300){
        const m=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(r.lon,r.lat,base+h+.85));
        const rot=C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ(r.ang));
        roofs.push(new C.GeometryInstance({geometry:C.BoxGeometry.fromDimensions({
          dimensions:new C.Cartesian3(Math.min(10,r.L*.34),Math.min(7,r.W*.32),1.8),vertexFormat:VF}),
          modelMatrix:C.Matrix4.multiply(m,rot,new C.Matrix4()),
          attributes:{color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString('#998f80'))}}));
      }
      continue;
    }
    // toit à 4 pans sur les maisons rectangulaires (tôle de couleur)
    if(h<=10&&(!GQ.mob||(pinned&&!GQ.mini&&el.id%3===0))&&g.length>=5&&g.length<=14) try{ const r=_roofFrame(g); if(r&&r.L*r.W<800&&r.fill>0.76){
      const rh=Math.min(2.6,0.32*Math.min(r.L,r.W)), ctr=C.Cartesian3.fromDegrees(r.lon,r.lat,base+h);
      let m=C.Transforms.eastNorthUpToFixedFrame(ctr); m=C.Matrix4.multiply(m,C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ(r.ang)),new C.Matrix4());
      m=C.Matrix4.multiply(m,C.Matrix4.fromScale(new C.Cartesian3(r.L+0.6,r.W+0.6,rh)),new C.Matrix4());
      m=C.Matrix4.multiply(m,C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ(Math.PI/4),new C.Cartesian3(0,0,0.5)),new C.Matrix4());
      const rc=C.Color.fromCssColorString(ROOF_TIN[el.id%ROOF_TIN.length]);
      roofs.push(new C.GeometryInstance({geometry:new C.CylinderGeometry({length:1,topRadius:0,bottomRadius:Math.SQRT1_2,slices:4,vertexFormat:VF}),modelMatrix:m,attributes:{color:C.ColorGeometryInstanceAttribute.fromColor(rc)}})); } }catch(err){}
  }
  if(!inst.length) return null;
  const col=new C.PrimitiveCollection();
  // nom des bâtiments connus (hôtels, galeries, ministères…) au-dessus du toit
  if(!GQ.mini){ const lab=col.add(new C.LabelCollection()); let nL=0; const maxL=GQ.mob?12:40;
    for(const el of elements){ const t=el.tags||{}, g=el.geometry; if(!t.name||!g||nL>=maxL) continue; const lv=parseFloat(t['building:levels'])||0; if(lv<4&&!(t.height>=25)&&!/hotel|commercial|office|public|government|hospital|church|cathedral|retail|civic/.test(t.building||'')&&!t.amenity) continue;
      let la=0,lo=0; for(const q of g){ la+=q.lat; lo+=q.lon; } la/=g.length; lo/=g.length; const hh=parseFloat(t.height)||lv*3.2||14; nL++;
      lab.add({position:C.Cartesian3.fromDegrees(lo,la,gb(g[0])+hh+8), text:t.name.length>34?t.name.slice(0,32)+'…':t.name, font:'600 12px system-ui', fillColor:C.Color.fromCssColorString('#fde68a'), outlineColor:C.Color.BLACK, outlineWidth:3, style:C.LabelStyle.FILL_AND_OUTLINE, distanceDisplayCondition:new C.DistanceDisplayCondition(0,2200), translucencyByDistance:new C.NearFarScalar(800,1,2200,0)}); } }
  col.add(new C.Primitive({geometryInstances:inst, appearance:facadeAppearance(), asynchronous:true, shadows:pinned&&GQ.hq?C.ShadowMode.CAST_ONLY:C.ShadowMode.DISABLED}));
  if(hips.size) col.add(kinRoofs(hips));
  if(roofs.length) col.add(new C.Primitive({geometryInstances:roofs,shadows:pinned&&GQ.hq?C.ShadowMode.CAST_ONLY:C.ShadowMode.DISABLED, appearance:new C.PerInstanceColorAppearance({flat:false,closed:true,translucent:false}), asynchronous:true}));
  V.scene.primitives.add(col); return col;
}
// rectangle orienté d'une emprise (axe = plus long côté) : centre, longueur, largeur, angle, taux de remplissage
function _roofFrame(g){
  const lat0=g[0].lat, kx=111320*Math.cos(lat0*Math.PI/180), ky=110540, P=g.slice(0,-1).map(q=>[(q.lon-g[0].lon)*kx,(q.lat-lat0)*ky]);
  let best=0, ang=0; for(let i=0;i<P.length;i++){ const a=P[i], b=P[(i+1)%P.length], l=Math.hypot(b[0]-a[0],b[1]-a[1]); if(l>best){ best=l; ang=Math.atan2(b[1]-a[1],b[0]-a[0]); } }
  const ca=Math.cos(ang), sa=Math.sin(ang); let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9, area=0;
  for(let i=0;i<P.length;i++){ const [x,y]=P[i], u=x*ca+y*sa, v=-x*sa+y*ca; u0=Math.min(u0,u); u1=Math.max(u1,u); v0=Math.min(v0,v); v1=Math.max(v1,v); const n=P[(i+1)%P.length]; area+=x*n[1]-n[0]*y; }
  const L=u1-u0, W=v1-v0; if(L<3||W<3) return null;
  const uc=(u0+u1)/2, vc=(v0+v1)/2, x=uc*ca-vc*sa, y=uc*sa+vc*ca;
  return {L,W,ang,fill:Math.abs(area/2)/(L*W),lat:lat0+y/ky,lon:g[0].lon+x/kx};
}

/* ---------- parcs, jardins, terrains, marchés (OpenStreetMap) et monuments ---------- */
const X3D={cells:new Map(), busy:false, fail:0, lmCity:new Map()};
const X_COL={park:'#4f8f3c',garden:'#5a9a45',pitch:'#3f9d4a',playground:'#6aa84f',grass:'#5f9a4a',recreation_ground:'#5a9445',forest:'#2f6b2a',wood:'#2f6b2a',cemetery:'#6b8f5a',marketplace:'#a88a5c'};
function cityExtrasTick(v,agl){
  if(agl>5000||X3D.busy||X3D.fail>=4||typeof OSM_CELL==='undefined') return;
  try{ landmarksTick(v); }catch(e){ console.warn(e); }
  const i=Math.floor(v.lat/OSM_CELL), j=Math.floor(v.lon/OSM_CELL), R=GQ.mob?0:1, want=[];
  for(let di=-R;di<=R;di++) for(let dj=-R;dj<=R;dj++) want.push([i+di,j+dj,di*di+dj*dj]);
  want.sort((x,y)=>x[2]-y[2]);
  const c=want.find(([a,b])=>!X3D.cells.has(a+','+b)); if(c) extrasLoad(c[0],c[1],v);
  // ménage
  const cap=GQ.mob?2:16;
  while(X3D.cells.size>cap){ let far=null, fd=-1; for(const k of X3D.cells.keys()){ const [a,b]=k.split(',').map(Number), d=(a-i)**2+(b-j)**2; if(d>fd){ fd=d; far=k; } }
    const old=X3D.cells.get(far); X3D.cells.delete(far); if(old) for(const p of old) G.viewer.scene.primitives.remove(p); }
}
async function extrasLoad(i,j,v){
  const key=i+','+j; X3D.cells.set(key,[]); X3D.busy=true;
  const s=i*OSM_CELL, w=j*OSM_CELL, n=s+OSM_CELL, e=w+OSM_CELL, bb=`(${s.toFixed(4)},${w.toFixed(4)},${n.toFixed(4)},${e.toFixed(4)})`;
  const q=`[out:json][timeout:25];(way["leisure"~"^(park|garden|pitch|playground)$"]${bb};way["landuse"~"^(grass|recreation_ground|forest|cemetery)$"]${bb};way["natural"="wood"]${bb};way["amenity"="marketplace"]${bb};);out geom 500;`;
  let js=null;
  for(const ep of (typeof OSM_EP!=='undefined'?OSM_EP:['https://overpass-api.de/api/interpreter'])){ try{ const r=await fetch(ep,{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded'}}); if(r.ok){ js=await r.json(); break; } }catch(err){} }
  X3D.busy=false;
  if(!js){ X3D.fail++; X3D.cells.delete(key); return; }
  X3D.fail=0; if(!G||!G.viewer||!X3D.cells.has(key)) return;
  let gs=p=>0; try{ gs=await cellGround(s,w,n,e,300); }catch(err){}
  if(!G||!G.viewer||!X3D.cells.has(key)) return;
  const C=Cesium, V=G.viewer, ground=[], obj=[], VF=C.PerInstanceColorAppearance.VERTEX_FORMAT, gh=(lat,lon)=>gs({lat,lon});
  const treeCap=GQ.mini?0:GQ.mob?90:1000, stallCap=GQ.mini?0:GQ.mob?80:600; let trees=0, stalls=0;
  const enu=(lat,lon,z,rot)=>{ let m=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(lon,lat,z)); if(rot) m=C.Matrix4.multiply(m,C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ(rot)),new C.Matrix4()); return m; };
  const colA=(h,a)=>({color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(h).withAlpha(a==null?1:a))});
  for(const el of js.elements||[]){
    const g=el.geometry, t=el.tags||{}; if(!g||g.length<4) continue;
    const kind=t.amenity==='marketplace'?'marketplace':t.leisure||t.landuse||t.natural, col=X_COL[kind]; if(!col) continue;
    try{ ground.push(new C.GeometryInstance({geometry:new C.PolygonGeometry({polygonHierarchy:new C.PolygonHierarchy(C.Cartesian3.fromDegreesArray(g.slice(0,-1).flatMap(p=>[p.lon,p.lat])))}),attributes:colA(col,0.92)})); }catch(err){ continue; }
    // surface (m²) et tirage de points à l'intérieur
    const lat0=g[0].lat, kx=111320*Math.cos(lat0*Math.PI/180), ky=110540; let area=0, s0=g[0].lat, n0=s0, w0=g[0].lon, e1=w0;
    for(let x=0;x<g.length-1;x++){ area+=(g[x].lon*g[x+1].lat-g[x+1].lon*g[x].lat); s0=Math.min(s0,g[x].lat); n0=Math.max(n0,g[x].lat); w0=Math.min(w0,g[x].lon); e1=Math.max(e1,g[x].lon); }
    area=Math.abs(area/2)*kx*ky;
    const inside=(la,lo)=>{ let c=false; for(let a=0,b=g.length-2;a<g.length-1;b=a++){ if((g[a].lat>la)!==(g[b].lat>la)&&lo<(g[b].lon-g[a].lon)*(la-g[a].lat)/(g[b].lat-g[a].lat)+g[a].lon) c=!c; } return c; };
    let seed=el.id%100000; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
    if(kind==='marketplace'){   // étals couverts de bâches colorées, en rangées
      const tarps=['#2563eb','#dc2626','#f59e0b','#16a34a','#0ea5e9','#e11d48','#f8fafc'];
      for(let la=s0+3/ky;la<n0&&stalls<stallCap;la+=5/ky) for(let lo=w0+3/kx;lo<e1&&stalls<stallCap;lo+=4.5/kx){ if(!inside(la,lo)||rnd()<0.12) continue; const z=gh(la,lo); stalls++;
        obj.push(new C.GeometryInstance({geometry:C.BoxGeometry.fromDimensions({dimensions:new C.Cartesian3(3.4,3.4,0.25),vertexFormat:VF}),modelMatrix:C.Matrix4.multiplyByTranslation(enu(la,lo,z),new C.Cartesian3(0,0,2.5),new C.Matrix4()),attributes:colA(tarps[Math.floor(rnd()*tarps.length)])}));
        obj.push(new C.GeometryInstance({geometry:C.BoxGeometry.fromDimensions({dimensions:new C.Cartesian3(2.6,1.2,1.0),vertexFormat:VF}),modelMatrix:C.Matrix4.multiplyByTranslation(enu(la,lo,z),new C.Cartesian3(0,0,0.5),new C.Matrix4()),attributes:colA('#7c5a3a')})); }
      continue;
    }
    if(kind==='pitch') continue;   // terrain de sport : pelouse seulement
    const dens=kind==='forest'||kind==='wood'?1/90:kind==='cemetery'?1/400:1/220, nT=Math.min(160,Math.round(area*dens));
    for(let x=0,tries=0;x<nT&&trees<treeCap&&tries<nT*4;tries++){ const la=s0+(n0-s0)*rnd(), lo=w0+(e1-w0)*rnd(); if(!inside(la,lo)) continue; x++; trees++;
      const z=gh(la,lo), hgt=6+rnd()*9, cr=2.5+rnd()*2.5, palm=rnd()<0.3;
      obj.push(new C.GeometryInstance({geometry:new C.CylinderGeometry({length:hgt*0.6,topRadius:0.25,bottomRadius:0.35,slices:6,vertexFormat:VF}),modelMatrix:C.Matrix4.multiplyByTranslation(enu(la,lo,z),new C.Cartesian3(0,0,hgt*0.3),new C.Matrix4()),attributes:colA('#6b4423')}));
      obj.push(new C.GeometryInstance({geometry:new C.EllipsoidGeometry({radii:palm?new C.Cartesian3(cr*1.2,cr*1.2,cr*0.45):new C.Cartesian3(cr,cr,cr*0.85),stackPartitions:5,slicePartitions:7,vertexFormat:VF}),modelMatrix:C.Matrix4.multiplyByTranslation(enu(la,lo,z),new C.Cartesian3(0,0,hgt*0.6+cr*0.4),new C.Matrix4()),attributes:colA(['#2f6b2a','#3a7d32','#4a8c3a','#2c5f2d'][Math.floor(rnd()*4)])})); }
  }
  const prims=X3D.cells.get(key);
  try{ await poiLoad(bb,gs,prims,key); }catch(e){ console.warn(e); }
  if(ground.length) prims.push(V.scene.primitives.add(new C.GroundPrimitive({geometryInstances:ground, appearance:new C.PerInstanceColorAppearance({flat:true,translucent:false}), asynchronous:true})));
  if(obj.length) prims.push(V.scene.primitives.add(new C.Primitive({geometryInstances:obj, appearance:new C.PerInstanceColorAppearance({flat:false,closed:true,translucent:false}), asynchronous:true})));
}
// monuments connus (même liste que la vue Ville 3D) : modélisés en 3D avec leur nom
function landmarksTick(v){
  if(typeof LANDMARKS==='undefined') return;
  const C=Cesium, V=G.viewer;
  for(const [k,st] of X3D.lmCity){ if(st.viewer!==V) X3D.lmCity.delete(k); }
  for(const L of LANDMARKS){ const city=L[1]; if(X3D.lmCity.has(city)) continue; if(Math.abs(L[2]-v.lat)>0.35||Math.abs(L[3]-v.lon)>0.35) continue;
    // attendre que l'altitude de chaque monument soit connue (sinon ils seraient enterrés)
    if(typeof terrElevSync==='function'&&TERRAIN.on&&LANDMARKS.some(M=>M[1]===city&&terrElevSync(M[2],M[3])==null)) continue;
    const inst=[], ents=[], VF=C.PerInstanceColorAppearance.VERTEX_FORMAT;
    for(const [name,c2,lat,lon,parts,color] of LANDMARKS){ if(c2!==city) continue;
      // Cesium utilise directement les emprises locales. Garder les modèles simples pour MapLibre.
      if(city==='Kinshasa'&&/SOZACOM|Fleuve Congo|Cathédrale|Gare de/.test(name)) continue;
      const z0=(typeof terrElevSync==='function'?terrElevSync(lat,lon):null)??(typeof groundAt==='function'?Math.max(0,groundAt(lat,lon)):0), base=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(lon,lat,z0)), col={color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(color))};
      const at=(dx,dy,dz)=>C.Matrix4.multiplyByTranslation(base,new C.Cartesian3(dx,dy,dz),new C.Matrix4());
      const limete=city==='Kinshasa'&&name.includes('Limete');
      if(limete) ents.push(V.entities.add({position:C.Cartesian3.fromDegrees(lon,lat,z0),
        model:{uri:'kin/limete.glb',shadows:C.ShadowMode.CAST_ONLY}}));
      else for(const [sh,w,b,t,dx=0,dy=0,l] of parts){ const H=t-b;
        if(sh==='s') inst.push(new C.GeometryInstance({geometry:C.BoxGeometry.fromDimensions({dimensions:new C.Cartesian3(2*w,2*(l||w),H),vertexFormat:VF}),modelMatrix:at(dx,dy,b+H/2),attributes:col}));
        else if(sh==='c') inst.push(new C.GeometryInstance({geometry:new C.CylinderGeometry({length:H,topRadius:w,bottomRadius:w,slices:24,vertexFormat:VF}),modelMatrix:at(dx,dy,b+H/2),attributes:col}));
        else if(sh==='r'){ const n=28; for(let q=0;q<n;q++){ const a=q/n*Math.PI*2, rx=w*(city==='Kinshasa'?0.85:1.05), ry=w*(city==='Kinshasa'?1.14:0.82); const m=C.Matrix4.multiply(at(dx+Math.cos(a)*rx,dy+Math.sin(a)*ry,b+H/2),C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ(Math.atan2(rx*Math.sin(a),ry*Math.cos(a)))),new C.Matrix4());
            inst.push(new C.GeometryInstance({geometry:C.BoxGeometry.fromDimensions({dimensions:new C.Cartesian3(w*0.32,2*Math.PI*Math.max(rx,ry)/n*1.05,H),vertexFormat:VF}),modelMatrix:m,attributes:col})); }
          inst.push(new C.GeometryInstance({geometry:new C.CylinderGeometry({length:0.4,topRadius:w*0.62,bottomRadius:w*0.62,slices:32,vertexFormat:VF}),modelMatrix:C.Matrix4.multiply(at(dx,dy,b+0.2),C.Matrix4.fromScale(city==='Kinshasa'?new C.Cartesian3(0.8,1.15,1):new C.Cartesian3(1.15,0.8,1)),new C.Matrix4()),attributes:{color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString('#2f8f3a'))}})); }
      }
      const top=Math.max(...parts.map(p=>p[3]));
      ents.push(V.entities.add({position:C.Cartesian3.fromDegrees(lon,lat,z0+top+12), label:{text:'🏛️ '+name, font:'600 13px system-ui', fillColor:C.Color.WHITE, outlineColor:C.Color.BLACK, outlineWidth:3, style:C.LabelStyle.FILL_AND_OUTLINE, distanceDisplayCondition:new C.DistanceDisplayCondition(0,9000), disableDepthTestDistance:Number.POSITIVE_INFINITY}}));
    }
    const prim=inst.length?V.scene.primitives.add(new C.Primitive({geometryInstances:inst, appearance:new C.PerInstanceColorAppearance({flat:false,closed:true,translucent:false}), asynchronous:true})):null;
    X3D.lmCity.set(city,{viewer:V,prim,ents});
  }
}

/* ---------- lieux de la ville : églises, mosquées, hôpitaux, écoles, stations, banques, hôtels ---------- */
const POI_ICON={hospital:'🏥',clinic:'🏥',school:'🎓',university:'🎓',college:'🎓',fuel:'⛽',bank:'🏦',hotel:'🏨'};
async function poiLoad(bb,gs,prims,key){
  const q=`[out:json][timeout:25];(nwr["amenity"~"^(place_of_worship|hospital|clinic|school|university|college|fuel|bank)$"]${bb};nwr["tourism"="hotel"]${bb};);out center tags ${GQ.mob?150:500};`;
  let js=null;
  for(const ep of (typeof OSM_EP!=='undefined'?OSM_EP:['https://overpass-api.de/api/interpreter'])){ try{ const r=await fetch(ep,{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded'}}); if(r.ok){ js=await r.json(); break; } }catch(err){} }
  if(!js||!G||!G.viewer||!X3D.cells.has(key)) return;
  const C=Cesium, V=G.viewer, VF=C.PerInstanceColorAppearance.VERTEX_FORMAT, inst=[], lab=new C.LabelCollection();
  const capL=GQ.mini?15:GQ.mob?30:120, capT=GQ.mini?6:GQ.mob?15:60; let nL=0, nT=0;
  const col=h=>({color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(h))});
  const at=(lat,lon,z,dz)=>C.Matrix4.multiplyByTranslation(C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(lon,lat,z)),new C.Cartesian3(0,0,dz),new C.Matrix4());
  const els=(js.elements||[]).map(e=>({t:e.tags||{},lat:e.lat!=null?e.lat:e.center&&e.center.lat,lon:e.lon!=null?e.lon:e.center&&e.center.lon})).filter(e=>e.lat!=null)
    .sort((a,b)=>(!!b.t.name-!!a.t.name)||((b.t.amenity==='place_of_worship')-(a.t.amenity==='place_of_worship')));
  for(const e of els){ const t=e.t, z=gs({lat:e.lat,lon:e.lon}), kind=t.amenity||(t.tourism==='hotel'?'hotel':''); let top=14;
    if(kind==='place_of_worship'&&nT<capT){ nT++;
      if(t.religion==='muslim'){   // minaret : fût blanc, balcon, flèche verte
        inst.push(new C.GeometryInstance({geometry:new C.CylinderGeometry({length:28,topRadius:1.5,bottomRadius:1.9,slices:10,vertexFormat:VF}),modelMatrix:at(e.lat,e.lon,z,14),attributes:col('#f8fafc')}));
        inst.push(new C.GeometryInstance({geometry:new C.CylinderGeometry({length:1.2,topRadius:2.6,bottomRadius:2.2,slices:10,vertexFormat:VF}),modelMatrix:at(e.lat,e.lon,z,22),attributes:col('#e2e8f0')}));
        inst.push(new C.GeometryInstance({geometry:new C.CylinderGeometry({length:5,topRadius:0,bottomRadius:1.6,slices:10,vertexFormat:VF}),modelMatrix:at(e.lat,e.lon,z,30.5),attributes:col('#15803d')}));
        top=34;
      } else {   // clocher : tour, flèche, croix
        inst.push(new C.GeometryInstance({geometry:C.BoxGeometry.fromDimensions({dimensions:new C.Cartesian3(5,5,20),vertexFormat:VF}),modelMatrix:at(e.lat,e.lon,z,10),attributes:col('#f1e9d8')}));
        inst.push(new C.GeometryInstance({geometry:new C.CylinderGeometry({length:9,topRadius:0,bottomRadius:3.6,slices:4,vertexFormat:VF}),modelMatrix:C.Matrix4.multiply(at(e.lat,e.lon,z,24.5),C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ(Math.PI/4)),new C.Matrix4()),attributes:col('#7f1d1d')}));
        inst.push(new C.GeometryInstance({geometry:C.BoxGeometry.fromDimensions({dimensions:new C.Cartesian3(0.35,0.35,3.2),vertexFormat:VF}),modelMatrix:at(e.lat,e.lon,z,30.6),attributes:col('#facc15')}));
        inst.push(new C.GeometryInstance({geometry:C.BoxGeometry.fromDimensions({dimensions:new C.Cartesian3(1.8,0.3,0.3),vertexFormat:VF}),modelMatrix:at(e.lat,e.lon,z,31.4),attributes:col('#facc15')}));
        top=33;
      }
    }
    const ic=kind==='place_of_worship'?(t.religion==='muslim'?'🕌':'⛪'):POI_ICON[kind]; if(!ic||nL>=capL) continue;
    if(!t.name&&!/fuel|bank|hotel|hospital/.test(kind)) continue;
    nL++; const big=/hospital|university|hotel/.test(kind);
    lab.add({position:C.Cartesian3.fromDegrees(e.lon,e.lat,z+top+6), text:ic+' '+(t.name?(t.name.length>30?t.name.slice(0,28)+'…':t.name):({fuel:'Station-service',bank:'Banque',hotel:'Hôtel',hospital:'Hôpital'})[kind]||''), font:'600 12px system-ui', fillColor:C.Color.WHITE, outlineColor:C.Color.BLACK, outlineWidth:3, style:C.LabelStyle.FILL_AND_OUTLINE, showBackground:true, backgroundColor:C.Color.fromCssColorString(kind==='place_of_worship'?'#7c2d12':/hospital|clinic/.test(kind)?'#b91c1c':/school|university|college/.test(kind)?'#1d4ed8':kind==='fuel'?'#a16207':kind==='bank'?'#166534':'#6b21a8').withAlpha(0.85), distanceDisplayCondition:new C.DistanceDisplayCondition(0,big?3000:1600), translucencyByDistance:new C.NearFarScalar(900,1,big?3000:1600,0.15), disableDepthTestDistance:700});
  }
  if(lab.length) prims.push(V.scene.primitives.add(lab)); else lab.destroy();
  if(inst.length) prims.push(V.scene.primitives.add(new C.Primitive({geometryInstances:inst, appearance:new C.PerInstanceColorAppearance({flat:false,closed:true,translucent:false}), asynchronous:true})));
}

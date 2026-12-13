/* ============================================================
   CARTE — Leaflet + imagerie satellite ESRI
   ============================================================ */
let map, L_airports, L_routes, L_planes, L_rival, L_night, L_drc;
const planeMarkers = new Map(); // id avion -> marker
const rivalMarkers = [];
const MAPOPT = Object.assign({ routes:true, airports:true, night:false, rival:true, trails:true, weather:false }, (()=>{ try{ return JSON.parse(localStorage.getItem('cst-mapopt')||'{}'); }catch(e){ return {}; } })());
let L_weather;
let selectedPlane = null, followPlane = false;
const parkedMarkers = new Map();

/* ---------- fonds de carte ---------- */
const MAPSTYLE_KEY='cst-map-style', GKEY='cst-google-key';
const ESRI='https://server.arcgisonline.com/ArcGIS/rest/services/';
const esri=(path,opt={})=>L.tileLayer(ESRI+path+'/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:opt.native||18,...opt});
const MAP_STYLES = {
  hybrid:{label:'🛰️ Satellite + routes & noms', desc:'Style Google Earth : imagerie satellite haute résolution, routes, villes et frontières.', make:()=>[
    esri('World_Imagery',{attribution:'Imagerie © Esri, Maxar, Earthstar Geographics'}),
    esri('Reference/World_Transportation',{opacity:0.75,minZoom:8}),
    esri('Reference/World_Boundaries_and_Places')]},
  satellite:{label:'🛰️ Satellite pur', desc:'Imagerie seule, sans étiquettes.', make:()=>[esri('World_Imagery',{attribution:'Imagerie © Esri, Maxar, Earthstar Geographics'})]},
  plan:{label:'🗺️ Plan (OpenStreetMap)', desc:'Carte routière détaillée.', make:()=>[L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© les contributeurs d’OpenStreetMap'})]},
  relief:{label:'⛰️ Relief', desc:'Topographie (fleuves, montagnes, forêts).', make:()=>[esri('World_Topo_Map',{attribution:'© Esri, HERE, Garmin, USGS'})]},
  sombre:{label:'🌑 Sombre', desc:'Fond sobre pour mieux voir les avions.', make:()=>[L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',{maxZoom:19,subdomains:'abcd',attribution:'© OpenStreetMap, © CARTO'})]},
  sentinel:{label:'🌿 Satellite Sentinel-2 (sans nuages)', desc:'Mosaïque Sentinel-2 de l’Agence spatiale européenne, sans nuages (résolution moyenne).', make:()=>[L.tileLayer('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg',{maxZoom:19,maxNativeZoom:14,attribution:'Sentinel-2 cloudless © EOX (Copernicus, modifié)'})]},
  gris:{label:'⚪ Gris clair', desc:'Fond clair et discret : les avions ressortent.', make:()=>[esri('Canvas/World_Light_Gray_Base',{native:16,attribution:'© Esri'}),esri('Canvas/World_Light_Gray_Reference',{native:16})]},
  google_sat:{label:'🌍 Google Maps — Satellite', google:'sat', desc:'Les vraies images Google Maps / Google Earth avec noms et routes (clé API Google requise).'},
  google_road:{label:'🌍 Google Maps — Plan', google:'road', desc:'Le plan Google Maps classique (clé API Google requise).'},
};
let baseLayers=[], currentStyle=null;
async function googleSession(kind){
  const key=localStorage.getItem(GKEY);
  if(!key) throw new Error('Aucune clé API Google enregistrée');
  const ck='cst-gsess-'+kind;
  let c=null; try{ c=JSON.parse(localStorage.getItem(ck)||'null'); }catch(e){}
  if(c && c.key===key && +c.expiry*1000>Date.now()+6*3600e3) return c;
  const body = kind==='road'? {mapType:'roadmap',language:'fr-FR',region:'CD'} : {mapType:'satellite',language:'fr-FR',region:'CD',layerTypes:['layerRoadmap']};
  const r=await fetch('https://tile.googleapis.com/v1/createSession?key='+encodeURIComponent(key),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!r.ok){ let m=''; try{ m=(await r.json()).error.message; }catch(e){} throw new Error(m||('Erreur Google '+r.status)); }
  const j=await r.json(); j.key=key; localStorage.setItem(ck,JSON.stringify(j)); return j;
}
let mapStyleRequest=0;
async function setMapStyle(id, silent){
  const request=++mapStyleRequest;
  const st=MAP_STYLES[id]||MAP_STYLES.hybrid;
  let layers;
  if(st.google){
    try{
      const sess=await googleSession(st.google), key=localStorage.getItem(GKEY);
      layers=[L.tileLayer(`https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=${sess.session}&key=${encodeURIComponent(key)}`,{maxZoom:19,maxNativeZoom:st.google==='sat'?19:20,attribution:'Données cartographiques © Google'})];
    }catch(e){
      if(!silent && typeof toast==='function') toast('⛔ Google Maps : '+e.message+' — retour au satellite hybride','bad');
      id='hybrid'; layers=MAP_STYLES.hybrid.make();
    }
  } else layers=st.make();
  if(request!==mapStyleRequest) return;
  if(id==='hybrid'||id==='satellite'){
    const imagery=layers[0];
    imagery.options.className='hv-satellite';
    imagery.options.keepBuffer=3;
    // Si une feuille manque, recadrer le bon quadrant du niveau précédent.
    imagery.on('tileerror',({tile,coords})=>{
      if(!tile||!coords) return;
      const level=1+Number(tile.dataset.parentLevel||0);
      if(level>2||coords.z<level) return;
      const n=2**level;
      tile.dataset.parentLevel=String(level);
      const x=(((coords.x% n)+n)%n), y=coords.y%n;
      tile.style.objectViewBox='inset('+(y*100/n)+'% '+((n-1-x)*100/n)+'% '+((n-1-y)*100/n)+'% '+(x*100/n)+'%)';
      if(!window.CSS?.supports('object-view-box','inset(0%)')) return;
      tile.src=ESRI+'World_Imagery/MapServer/tile/'+(coords.z-level)+'/'+Math.floor(coords.y/n)+'/'+Math.floor(((coords.x%2**coords.z+2**coords.z)%2**coords.z)/n);
    });
  }
  for(const l of baseLayers) map.removeLayer(l);
  baseLayers=layers; layers.forEach((l,i)=>{ l.addTo(map); l.setZIndex(i+1); });
  currentStyle=id; localStorage.setItem(MAPSTYLE_KEY,id);
  if(L_runways&&S) drawRunways();
  document.body.classList.toggle('google-map', !!MAP_STYLES[id].google);
  return id;
}

// Silhouettes vues de dessus (nez vers le haut), fuselage blanc, dérive et moteurs aux couleurs de la livrée
function planeCat(m){
  if(!m) return 'nb';
  if(m.fam==='CONC') return 'conc';
  if(m.fam==='TURBO') return 'prop';
  if(m.fam==='CRJ'||m.id==='E145'||m.id==='B712'||m.id==='AJ27') return 'rj';
  if(m.fam==='EMB') return 'rj';
  if(m.fam==='A340') return 'quad';
  if(m.id==='MD11') return 'wb';
  if(m.fam==='B747'||m.fam==='A380') return 'quad';
  if(['A330','A350','B777','B787','A340'].includes(m.fam)||m.id==='B763'||m.id==='B76F') return 'wb';
  if(m.custom) return m.seats>=400?'quad':m.seats>=250?'wb':m.seats<=80?'prop':'nb';
  return 'nb';
}
// Silhouettes vues de dessus (nez vers le haut), dessinées comme sur les radars de vols en ligne
const ENG='#2b3442';
const SHAPES = {
  nb:()=>`<path class="b" d="M32 2C34.2 2 35.2 4.5 35.2 8L35.2 22 60 34.5C61 35 61.5 35.8 61.5 36.8L61.5 38.5 35.2 32.5 35 47 43.5 53.5C44 54 44.2 54.5 44.2 55.2L44.2 56.6 33.4 54 32.8 59.5C32.6 60.6 31.4 60.6 31.2 59.5L30.6 54 19.8 56.6 19.8 55.2C19.8 54.5 20 54 20.5 53.5L29 47 28.8 32.5 2.5 38.5 2.5 36.8C2.5 35.8 3 35 4 34.5L28.8 22 28.8 8C28.8 4.5 29.8 2 32 2Z"/>
    <ellipse cx="17" cy="28.5" rx="2.4" ry="4.4" fill="${ENG}"/><ellipse cx="47" cy="28.5" rx="2.4" ry="4.4" fill="${ENG}"/>`,
  wb:()=>`<path class="b" d="M32 1C34.6 1 36 3.5 36 8L36 21 61.5 36C62.5 36.6 63 37.4 63 38.4L63 40.2 36 33.5 35.8 47.5 46 54.5C46.6 55 46.8 55.5 46.8 56.2L46.8 57.8 33.6 55 32.9 61C32.7 62.3 31.3 62.3 31.1 61L30.4 55 17.2 57.8 17.2 56.2C17.2 55.5 17.4 55 18 54.5L28.2 47.5 28 33.5 1 40.2 1 38.4C1 37.4 1.5 36.6 2.5 36L28 21 28 8C28 3.5 29.4 1 32 1Z"/>
    <ellipse cx="15" cy="28.5" rx="3.1" ry="5.2" fill="${ENG}"/><ellipse cx="49" cy="28.5" rx="3.1" ry="5.2" fill="${ENG}"/>`,
  quad:()=>`<path class="b" d="M32 1C34.6 1 36 3.5 36 8L36 21 61.5 36C62.5 36.6 63 37.4 63 38.4L63 40.2 36 33.5 35.8 47.5 46 54.5C46.6 55 46.8 55.5 46.8 56.2L46.8 57.8 33.6 55 32.9 61C32.7 62.3 31.3 62.3 31.1 61L30.4 55 17.2 57.8 17.2 56.2C17.2 55.5 17.4 55 18 54.5L28.2 47.5 28 33.5 1 40.2 1 38.4C1 37.4 1.5 36.6 2.5 36L28 21 28 8C28 3.5 29.4 1 32 1Z"/>
    <ellipse cx="20" cy="26" rx="2.5" ry="4.4" fill="${ENG}"/><ellipse cx="44" cy="26" rx="2.5" ry="4.4" fill="${ENG}"/><ellipse cx="10.5" cy="31.5" rx="2.3" ry="4" fill="${ENG}"/><ellipse cx="53.5" cy="31.5" rx="2.3" ry="4" fill="${ENG}"/>
    <ellipse cx="32" cy="9" rx="2.6" ry="6" fill="#fff" opacity=".25"/>`,
  rj:()=>`<path class="b" d="M32 3C33.8 3 34.5 5.5 34.5 9L34.5 25 55 35.5C55.7 35.9 56 36.5 56 37.2L56 38.6 34.5 33.5 34.3 50 33.4 59C33.2 60.3 30.8 60.3 30.6 59L29.7 50 29.5 33.5 8 38.6 8 37.2C8 36.5 8.3 35.9 9 35.5L29.5 25 29.5 9C29.5 5.5 30.2 3 32 3Z"/>
    <path class="b" d="M32 53.5 42.5 57.3 42.5 59 32 57.3 21.5 59 21.5 57.3Z"/>
    <ellipse cx="26.6" cy="44.5" rx="2.3" ry="4.6" fill="${ENG}"/><ellipse cx="37.4" cy="44.5" rx="2.3" ry="4.6" fill="${ENG}"/>`,
  prop:()=>`<path class="b" d="M32 4C34.2 4 34.7 7 34.7 11L34.7 19.5 58.5 20.5C59.5 20.6 60 21.2 60 22L60 24.5C60 25.2 59.4 25.6 58.6 25.6L34.7 26.5 34.4 50 33.3 60C33.1 61.2 30.9 61.2 30.7 60L29.6 50 29.3 26.5 5.4 25.6C4.6 25.6 4 25.2 4 24.5L4 22C4 21.2 4.5 20.6 5.5 20.5L29.3 19.5 29.3 11C29.3 7 29.8 4 32 4Z"/>
    <path class="b" d="M32 54 44 56.5 44 58.6 32 58 20 58.6 20 56.5Z"/>
    <rect x="17" y="15" width="4" height="13" rx="2" fill="${ENG}"/><rect x="43" y="15" width="4" height="13" rx="2" fill="${ENG}"/>
    <ellipse cx="19" cy="14.6" rx="7.5" ry="1.2" fill="#fff" opacity=".6"/><ellipse cx="45" cy="14.6" rx="7.5" ry="1.2" fill="#fff" opacity=".6"/>`,
  conc:()=>`<path class="b" d="M32 .5 33.2 6 33.6 22C38 30 50 44 55.5 52L56 56 36 56 34.5 60.5 29.5 60.5 28 56 8 56 8.5 52C14 44 26 30 30.4 22L30.8 6Z"/>
    <rect x="20.5" y="47" width="3" height="9" fill="${ENG}"/><rect x="24.5" y="47" width="3" height="9" fill="${ENG}"/><rect x="36.5" y="47" width="3" height="9" fill="${ENG}"/><rect x="40.5" y="47" width="3" height="9" fill="${ENG}"/>`,
};
function hvAirframe(cat){
  const wide=cat==='quad'||cat==='wb', w=wide?3.5:cat==='prop'||cat==='rj'?1.85:2.35;
  return `<path d="M32 3 Q${32+w} 4 ${32+w} 10 V43 L32 55 L${32-w} 43 V10 Q${32-w} 4 32 3" fill="#eef5fc"/>
  <path d="M32 4 Q${32+w} 5 ${32+w} 11 V42 L32 53Z" fill="#a2b7ce" opacity=".58"/>
  <path d="M29.9 7 Q32 4.8 34.1 7 L33.6 8.6 Q32 7.6 30.4 8.6Z" fill="#112c47"/>
  <path d="M${32-w} 11v30 M${32+w} 11v30" stroke="#284461" stroke-width=".8" stroke-dasharray="1 1.15"/>
  ${['nb','wb','quad'].includes(cat)?'<path d="M5 36L28 26M59 36L36 26" stroke="#fff" opacity=".6" stroke-width="1.25"/><circle cx="3" cy="37" r="1.25" fill="#ff435a"/><circle cx="61" cy="37" r="1.25" fill="#20eda4"/>':''}`;
}
const PLANE_SVG = (color, size=26, cat='nb', h)=>`<svg class="ac-svg" viewBox="0 0 64 64" width="${size}" height="${h||size}" preserveAspectRatio="none" style="--c:${color}">${SHAPES[cat]()}${hvAirframe(cat)}</svg>`;
// Taille à l'écran : grossie aux petits zooms, à l'échelle réelle (envergure × longueur) aux grands zooms
function acDims(m, lat, base){
  const sp=acSpec(m), z=map?map.getZoom():5, mpp=156543.03*Math.cos(toRad(lat||0))/Math.pow(2,z);
  const realW=sp.span/mpp, realH=sp.len/mpp;
  if(realW>=base) return {w:Math.round(realW), h:Math.round(realH), real:true};
  return {w:Math.round(base), h:Math.round(base*sp.len/sp.span), real:false};
}
function zoomScale(){ const z=map?map.getZoom():5; return z<=3?0.75:z<=5?1:z<=7?1.3:z<=9?1.7:z<=11?2.2:z<=13?2.8:3.4; }

function initMap(){
  map = L.map('map', { zoomControl:false, worldCopyJump:true, minZoom:2, maxZoom:19, attributionControl:true, preferCanvas:false, markerZoomAnimation:false })
    .setView([AP(S.company.hub).lat, AP(S.company.hub).lon], runwaysOf(S.company.hub).length?13:6);
  L.control.zoom({position:'topleft'}).addTo(map);
  L.control.scale({position:'bottomleft', imperial:false}).addTo(map);
  let style;
  try{ style=localStorage.getItem(MAPSTYLE_KEY); }catch{}
  setMapStyle(style||'hybrid', true);

  map.createPane('night'); map.getPane('night').style.zIndex=350; map.getPane('night').style.pointerEvents='none';
  map.createPane('drc'); map.getPane('drc').style.zIndex=360; map.getPane('drc').style.pointerEvents='none';
  L_night = L.layerGroup().addTo(map);
  L_drc = L.layerGroup().addTo(map);
  L_trails = L.layerGroup().addTo(map);
  L_weather = L.layerGroup().addTo(map);
  L_runways = L.layerGroup().addTo(map);
  L_routes = L.layerGroup().addTo(map);
  L_airports = L.layerGroup().addTo(map);
  L_rival = L.layerGroup().addTo(map);
  L_planes = L.layerGroup().addTo(map);

  // Frontière de la RDC, mise en valeur pour les compagnies congolaises
  if(homeCC()==='CD') for(const off of [-360,0,360]){
    const ring = DRC_BORDER.map(([la,lo])=>[la,lo+off]);
    L.polygon(ring,{pane:'drc', color:'#ffd54a', weight:1.6, opacity:0.8, fill:false, dashArray:'6 4'}).addTo(L_drc);
  }
  document.querySelectorAll('#mapctl [data-k]').forEach(b=>b.classList.toggle('on',!!MAPOPT[b.dataset.k]));
  drawAirports();
  drawRoutes();
  drawNight();
  drawWeather(true);
  map.on('click',()=>{ selectPlane(null); });
  let _mvT=0; map.on('moveend',()=>{ clearTimeout(_mvT); _mvT=setTimeout(()=>{ drawAirports(); updateRival(); try{ updatePlanes(); }catch(e){} },120); });
  map.on('zoomend',()=>{ if((map.getZoom()>=11)!==hvLocalRoutes) drawRoutes(); drawAirports(); for(const [,mk] of planeMarkers) L_planes.removeLayer(mk); planeMarkers.clear(); for(const [,mk] of parkedMarkers) L_planes.removeLayer(mk); parkedMarkers.clear(); updatePlanes(); updateRival(); drawWeather(); });
  initRivalCanvas();
  map.on('movestart zoomstart',()=>{ map._mv=true; }); map.on('moveend zoomend',()=>{ map._mv=false; });
  requestAnimationFrame(animateFrame);
}

function airportStyle(a){
  const hub = S.hubs? S.hubs.includes(a.code) : a.code===S.company.hub;
  const closed = airportClosed(a.code);
  const color = closed? '#ff4d4f' : hub? '#ffd60a' : a.drc? '#34d399' : '#7dd3fc';
  const r = hub? 8 : [0,3.2,3.8,4.5,5.2,6][a.cls] + (a.drc?0.6:0);
  return {radius:r, color:'#0b0f17', weight:1.2, fillColor:color, fillOpacity:0.95};
}
function airportTip(a){
  const c=COUNTRIES[a.cc];
  return `<b>${c[2]} ${a.city} — ${a.code}</b>${a.icao?' / '+a.icao:''}<br>${a.name}`+
    (a.drc? `<br>Province : ${a.prov}`:`<br>${c[0]}`)+
    `<br>Piste ${a.runway} m · ${a.surface} · classe ${a.cls}`+
    (airportClosed(a.code)?'<br><b style="color:#ff6b6b">FERMÉ</b>':'');
}
function servedSet(){ const set=new Set(S.hubs||[]); for(const r of S.routes) r.stops.forEach(c=>set.add(c)); return set; }
let L_runways, _rwCanvas;
// Pistes réelles : surface, marquages, balisage lumineux (allumé la nuit à l'heure locale), rampes d'approche et PAPI
let _rwDrawn=null;
function drawRunways(force){
  if(!L_runways) return;
  const z=map.getZoom();
  if(z<9 || !MAPOPT.airports){ if(_rwDrawn){ L_runways.clearLayers(); _rwDrawn=null; } return; }
  // inutile de tout redessiner à chaque déplacement : on garde le dessin tant que la vue reste dans la zone déjà tracée
  const vb=map.getBounds(), key=z+'|'+currentStyle+'|'+Math.floor(S.time/(30*MIN));
  if(!force && _rwDrawn && _rwDrawn.key===key && _rwDrawn.b.contains(vb) && _rwDrawn.lng===Math.round(map.getCenter().lng/360)) return;
  L_runways.clearLayers(); _rwDrawn={key, b:vb.pad(0.5), lng:Math.round(map.getCenter().lng/360)};
  if(!_rwCanvas) _rwCanvas=L.canvas({padding:0.35});
  const b=map.getBounds().pad(0.6), c0=map.getCenter().lng, sat=/hybrid|satellite|google_sat/.test(currentStyle||'hybrid');
  const LL=p=>[p.lat,unwrapLon(p.lon,c0)];
  const dot=(p,color,rad,op=1)=>L.circleMarker(LL(p),{renderer:_rwCanvas,interactive:false,stroke:false,fillColor:color,fillOpacity:op,radius:rad}).addTo(L_runways);
  const line=(pts,o)=>L.polyline(pts.map(LL),Object.assign({interactive:false},o)).addTo(L_runways);
  const label=(p,html,cls,size)=>L.marker(LL(p),{icon:L.divIcon({className:'rwy-label '+(cls||''),html,iconSize:[size||30,size||16],iconAnchor:[(size||30)/2,(size||16)/2]}),interactive:false}).addTo(L_runways);
  let budget=6000;
  for(const code of AIRPORT_CODES){
    const a=AP(code); if(!b.contains([a.lat,unwrapLon(a.lon,c0)])) continue;
    const rws=runwaysOf(code); if(!rws.length) continue;
    const night=sunElev(a.lat,a.lon,S.time)<-4, mpp=156543.03*Math.cos(toRad(a.lat))/Math.pow(2,z), px=m=>Math.max(1,m/mpp);
    for(let i=0;i<rws.length;i+=2){
      const r=rws[i], o=rws[i+1]||r, W=r.wid||45, hw=W/2, big=r.hard&&r.len>=1800;
      if(z<11){ line([r.thr,r.end],{color:night?'#ffd27a':r.hard?'#f8fafc':'#d4a373',weight:z<10?2:3,opacity:0.9,className:night?'rwlit':''}); continue; }
      // surface
      L.polygon([fromRw(r,0,-hw),fromRw(r,r.len,-hw),fromRw(r,r.len,hw),fromRw(r,0,hw)].map(LL),
        {color:night?'#ffe7a3':'#f1f5f9',weight:night?1.6:1,opacity:sat?0.6:0.85,fillColor:r.hard?'#1c2027':'#8a6238',fillOpacity:sat?0.3:0.8,interactive:false,className:night?'rwlit':''}).addTo(L_runways);
      if(z<14 && r.hard && r.len>=1500) for(const e of [r,o]) line([fromRw(e,-700,0),fromRw(e,-9500,0)],{color:'#e2e8f0',weight:1,opacity:0.35,dashArray:'4 9'});
      if(z>=13) line([fromRw(r,60,0),fromRw(r,r.len-60,0)],{color:'#fff',weight:px(0.9),opacity:sat?0.55:0.8,dashArray:`${px(30)} ${px(20)}`});
      for(const e of [r,o]){
        // identifiant de piste
        if(z>=15){ const fs=Math.max(10,Math.min(40,Math.round(18/mpp))); label(fromRw(e,70+18*mpp,0),`<span style="transform:rotate(${e.hdg}deg);font-size:${fs}px">${e.id}</span>`,'paint',fs*2); }
        else label(fromRw(e,-120*Math.pow(2,13-Math.min(z,15)),0),`<span style="transform:rotate(${e.hdg}deg)">${e.id}</span>`);
        if(z<13 || budget<0) continue;
        // marquages au sol (vue rapprochée)
        if(z>=15 && r.hard){
          const nb=W>=45?6:4, gap=(hw-3)/nb, mk={color:'#fff',opacity:sat?0.65:0.9,lineCap:'butt'};
          for(let j=0;j<nb;j++) for(const sg of [-1,1]){ const x=sg*(3+gap*(j+0.5)); line([fromRw(e,6,x),fromRw(e,36,x)],{...mk,weight:px(gap*0.55)}); }
          if(e.len>=1500) for(const sg of [-1,1]) line([fromRw(e,400,sg*hw*0.5),fromRw(e,450,sg*hw*0.5)],{...mk,weight:px(9)});
          for(const [d,n] of [[150,3],[300,3],[600,2],[750,2],[900,1]]) if(d+30<e.len/2) for(const sg of [-1,1]) for(let j=0;j<n;j++){ const x=sg*(hw*0.5+(j-(n-1)/2)*3.2*(d===300?0:1)); if(d===300) continue; line([fromRw(e,d,x),fromRw(e,d+22,x)],{...mk,weight:px(1.8)}); }
        }
        // feux de seuil (verts), rampe d'approche, PAPI, feux de bord la nuit
        const thrN=Math.max(4,Math.round(W/6));
        for(let j=0;j<=thrN;j++) dot(fromRw(e,-2,-hw+W*j/thrN),'#22c55e',night?2.4:1.2,night?1:0.6);
        if(big){
          for(let d=60;d<=900;d+=60){ dot(fromRw(e,-d,0),night?'#fff4c4':'#e5e7eb',night?(z>=15?3:2.2):1.1,night?1:0.5); budget--; }
          for(let x=-15;x<=15;x+=7.5) if(x) dot(fromRw(e,-300,x),night?'#fff4c4':'#e5e7eb',night?2.2:1.1,night?1:0.5);
          for(let j=0;j<4;j++) dot(fromRw(e,300,-(hw+14+j*9)),night?(j<2?'#ffffff':'#ef4444'):(j<2?'#f8fafc':'#f87171'),night?2.4:1.6,0.95);
        }
        if(night && z>=14){
          for(let d=0;d<=e.len/2;d+=60){ const col=d>e.len-600?'#fbbf24':'#fff1c1'; dot(fromRw(e,d,-(hw+2)),col,1.6); dot(fromRw(e,d,hw+2),col,1.6); budget-=2; }
          if(z>=15) for(let d=30;d<e.len/2;d+=30){ dot(fromRw(e,d,0),'#ffffff',1.1,0.9); budget--; }
        }
      }
    }
  }
}
const airportMk=new Map();
// Mise à jour incrémentale : on ne recrée que les aéroports qui entrent à l'écran ou changent d'aspect (carte fluide)
function drawAirports(){
  if(!map) return;
  drawRunways();
  if(!MAPOPT.airports){ if(airportMk.size){ L_airports.clearLayers(); airportMk.clear(); } return; }
  const z=map.getZoom(), served=servedSet(), bounds=map.getBounds().pad(0.2), c0=map.getCenter().lng, want=new Set();
  for(const code of AIRPORT_CODES){
    const a=AP(code), hub=(S.hubs||[]).includes(code), mine=served.has(code);
    // désencombrement : à petite échelle, seulement les grands aéroports et votre réseau
    const show = mine || hub || a._mine || (z>=2 && a.traffic>=30) || (z>=3 && a.traffic>=15) || (z>=4 && a.traffic>=5) || (z>=5 && (a.large||a.traffic>=1.5)) || (z>=6 && a.cls>=3) || z>=7;
    if(!show) continue;
    const lon=unwrapLon(a.lon,c0);
    if(!bounds.contains([a.lat,lon])) continue;
    const closed=airportClosed(code);
    const size = hub? 24 : a.traffic>=10||mine? 16 : a.large? 13 : 10;
    const cls = 'ap-pin'+(hub?' hub':'')+(mine&&!hub?' mine':'')+(a.drc?' drc':'')+(closed?' closed':'')+(a.cls>=4&&!hub?' big':'')+((typeof moodOf==='function'&&moodOf(a.cc).tension>0.4)?' tense':(typeof moodOf==='function'&&moodOf(a.cc).boom>0.3)?' boomy':'');
    const html = hub? '<span>★</span>' : a.traffic>=10||mine? '<span>✈</span>' : '';
    const label = (hub||mine||z>=7||(z>=5&&a.traffic>=3)||(z>=4&&a.traffic>=15)||(z>=3&&a.traffic>=35)||a.traffic>=60) ? `<b class="ap-name">${a.city}</b>` : '';
    const sig=cls+'|'+size+'|'+html+label+'|'+lon.toFixed(3);
    want.add(code);
    const old=airportMk.get(code); if(old&&old._sig===sig) continue;
    if(old) L_airports.removeLayer(old);
    const mk=L.marker([a.lat,lon],{icon:L.divIcon({className:cls, html:html+label, iconSize:[size,size], iconAnchor:[size/2,size/2]}), zIndexOffset:hub?600:mine?400:0, riseOnHover:true});
    mk.bindTooltip(()=>airportTip(a),{direction:'top',offset:[0,-size/2]});
    mk.on('click',(e)=>{ L.DomEvent.stopPropagation(e); openAirport(code); });
    mk._sig=sig; mk.addTo(L_airports); airportMk.set(code,mk);
  }
  for(const [code,mk] of airportMk) if(!want.has(code)){ L_airports.removeLayer(mk); airportMk.delete(code); }
}

let _routeCanvas=null;
// trajectoire montrée pour une ligne : celle de l'avion en vol sur ce tronçon s'il y en a un, sinon la route du jour
function routeLegPath(f,t){
  for(const ac of S.fleet||[]){ const fl=ac.flight; if(!fl) continue; const l=fl.legs[fl.li]; if(l&&l.from===f&&l.to===t) return legPath(l,modelOf(ac)); }
  return legPath({from:f,to:t,dist:dist(f,t),ownerCode:S.company.code,seed:Math.floor((S.time||0)/DAY)*3+(f<t?0:1)},getModel('A20N'));
}
// les tracés changent avec les vols : on redessine quand un nouveau jour commence ou qu'un vol part
setInterval(()=>{ try{ if(typeof S==='undefined'||!S||!map||mapCovered()) return; const k=Math.floor(S.time/DAY)+'|'+(S.fleet||[]).filter(a=>a.flight).map(a=>a.id+a.flight.li+(a.flight.legs[0].dep||0)).join(); if(k!==drawRoutes._k){ drawRoutes._k=k; drawRoutes(); } }catch(e){} },8000);
let hvLocalRoutes=false;
function drawRoutes(){
  if(!map) return;
  hvLocalRoutes=map.getZoom()>=11;
  L_routes.clearLayers();
  if(!MAPOPT.routes) return;
  // grand réseau : un seul canvas sans animation (des centaines de tracés SVG animés figeaient l'iPhone)
  const big=S.routes.length>25, rnd=big?(_routeCanvas||(_routeCanvas=L.canvas({padding:0.3}))):undefined;
  for(const r of S.routes){
    const color = r.color || S.company.color;
    for(const off of [-360,0,360]){
      let ref=AP(r.stops[0]).lon;
      for(let i=0;i<r.stops.length-1;i++){
        const A=AP(r.stops[i]), B=AP(r.stops[i+1]);
        const plan=airspaceRoutePlan(S.company.code,A.code,B.code);
        // le tracé suit la vraie trajectoire des avions (courbe), l'aller et le retour peuvent passer par des chemins différents
        const curve=(f,t,r0)=>{ try{ const P=routeLegPath(f,t); let pv=r0; return P.air.map(q=>{ const lo=unwrapLon(q.lon,pv); pv=lo; return [q.lat,lo]; }); }catch(e){ return []; } };
        let raw=curve(A.code,B.code,ref); if(!raw.length) raw=airspacePathCoordinates(S.company.code,A.code,B.code,ref); if(!raw.length) continue;
        const pts=raw.map(([la,lo])=>[la,lo+off]);
        ref=pts[pts.length-1][1]-off;
        if(!big&&!hvLocalRoutes){ const back=curve(B.code,A.code,ref).map(([la,lo])=>[la,lo+off]); if(back.length) L.polyline(back,{color, weight:1.6, opacity:0.45, dashArray:'3 7', interactive:false}).addTo(L_routes); }
        if(!big&&!hvLocalRoutes) L.polyline(pts,{color:'#000', weight:5, opacity:0.35, interactive:false}).addTo(L_routes);
        L.polyline(pts,hvLocalRoutes?{color,weight:1,opacity:.16,dashArray:'4 10',interactive:false}:big?{renderer:rnd, color, weight:2, opacity:0.8, dashArray:'8 6'}:{color, weight:2.6, opacity:0.95, className:'route-anim'}).addTo(L_routes)
          .bindTooltip(`${r.stops.join(' → ')}${plan.points.length>2?` · détour d’espace aérien (+${Math.max(0,Math.round(plan.distance-dist(A.code,B.code))).toLocaleString('fr-FR')} km)`:''}`,{sticky:true});
      }
      r.stops.slice(1,-1).forEach(c=>{
        const a=AP(c);
        L.circleMarker([a.lat,a.lon+off],{radius:6,color:'#3b2a00',weight:1.5,fillColor:'#ffcc33',fillOpacity:1}).addTo(L_routes)
          .bindTooltip(`Escale : ${a.city} (${c})`);
      });
    }
  }
}

/* ---------- jour / nuit ---------- */
function sunPosition(t){
  const d=new Date(t);
  const start=Date.UTC(d.getUTCFullYear(),0,0);
  const doy=(t-start)/DAY;
  const decl=-23.44*Math.cos(2*Math.PI/365*(doy+10));
  const hours=d.getUTCHours()+d.getUTCMinutes()/60;
  const lon=-15*(hours-12);
  return {decl, lon};
}
function drawNight(){
  if(!map) return;
  L_night.clearLayers();
  if(!MAPOPT.night) return;
  const {decl,lon}=sunPosition(S.time);
  const tanD=Math.tan(toRad(decl||0.01));
  const pts=[];
  for(let x=-540;x<=540;x+=2){
    const lat=toDeg(Math.atan(-Math.cos(toRad(x-lon))/tanD));
    pts.push([lat,x]);
  }
  const pole = decl>0? -89.9 : 89.9;
  pts.push([pole,540],[pole,-540]);
  // Limite solaire et bandes de crépuscule de part et d'autre du terminateur.
  for(const [delta,color,opacity] of [[4,'#e69060',.09],[0,'#353974',.16],[-5,'#132956',.16],[-11,'#021126',.16]]){
    const edge=pts.map(([lat,x],i)=>i>=pts.length-2?[lat,x]:[Math.max(-89.9,Math.min(89.9,lat+delta*Math.sign(tanD))),x]);
    L.polygon(edge,{pane:'night',stroke:false,fillColor:color,fillOpacity:opacity,interactive:false}).addTo(L_night);
  }
}

/* ---------- avions ---------- */
// Plan de dessus commun aux marqueurs Leaflet et aux images des concurrents.
// Les dimensions sont celles du modèle. La catégorie commerciale reste inchangée.
function mapShape(m){
  if(['C208','PC12'].includes(m.id)) return 'single';
  if(['B722','TU54'].includes(m.id)) return 'triRear';
  if(['MD11','DC10'].includes(m.id)) return 'tri';
  if(['RJ85','IL96'].includes(m.id)) return 'quad';
  if(['MD83','E145','F100','AJ27','B712'].includes(m.id)) return 'rj';
  if(['B762','B764','A310'].includes(m.id)) return 'wb';
  if(m.fam==='EMB' || m.fam==='A220') return 'regional';
  return planeCat(m);
}
function mapPaint(ac,m){
  return ac.expo?.livery || ac.livery || m.color || S.livery ||
    (typeof currentLivery==='function'?currentLivery():S.company.color);
}
function paintKey(l){
  return typeof l==='string'?l:[l.body,l.tail,l.stripe,l.engine,l.style].join('|');
}
function mapIconSVG(m,paint,w,h){
  const shape=mapShape(m), l=typeof paint==='string'?{tail:paint}:paint||{};
  const color=(x,fallback)=>typeof x==='string'&&/^(#[\da-f]{3,8}|hsla?\([\d.,% ]+\)|rgba?\([\d.,% ]+\))$/i.test(x)?x:fallback;
  const tail=color(l.tail,'#167ac4'), stripe=color(l.stripe,tail), engine=color(l.engine,tail);
  const rdc=l.style==='rdc', body=color(l.body,tail);
  const prop=shape==='prop'||shape==='single', rear=shape==='rj'||shape==='triRear';
  const big=['wb','quad','tri'].includes(shape), boeing=m.fam==='B737';
  const sweep=prop?0:rear?11:big?17:boeing?15:shape==='regional'?9:12;
  const root=prop?20:rear?25:big?19:22, tip=root+sweep;
  const radius=m.id==='A388'?5.4:big?4.3:rear||prop?2.7:3.4;
  const wing=shape==='conc'?'M32 13 Q40 31 62 50 V55 L32 52 L2 55 V50 Q24 31 32 13Z':
    `M32 ${root} L62 ${tip} v4 L32 ${root+(prop?8:12)} L2 ${tip+4} v-4 Z`;
  const tailY=prop||rear?52:47;
  const engines=shape==='single'?[]:shape==='quad'?[12,23]:shape==='conc'?[8,13]:[prop?14:rear?6:big?16:14];
  const nacelles=engines.flatMap(dx=>[-dx,dx]).map(x=>{
    const y=prop?21:rear?43:shape==='conc'?49:root+sweep*Math.abs(x)/30-1;
    const r=big&&shape!=='quad'?3.5:2.35;
    return `<g transform="translate(${32+x} ${y})"><rect x="-${r}" y="-5" width="${2*r}" height="11" rx="${r}" fill="${engine}" stroke="#122436" stroke-width="1"/><path d="M-${r} -3h${r*2}" stroke="#f4fbff" stroke-width="1.5"/>${prop?'<path d="M-8 -6h16" stroke="#14273b" stroke-width="2.5"/><path d="M-7 -6h14" stroke="white"/>':''}</g>`;
  }).join('');
  const hull=`M32 2 Q${32+radius} 3 ${32+radius} 10 V42 L33 60 Q32 63 31 60 L${32-radius} 42 V10 Q${32-radius} 3 32 2Z`;
  const band=l.style==='sans'?'':rdc?
    '<path d="M32 5V24" stroke="'+stripe+'" stroke-width="5"/><path d="M29 20l6 5" stroke="#ffdc28" stroke-width="6"/><path d="M29 20l6 5" stroke="#d52235" stroke-width="3"/>':
    `<path d="M32 ${l.style==='queue'?34:10}V48" stroke="${stripe}" stroke-width="${l.style==='ventre'?radius*1.6:radius}"/>${l.style==='double'?`<path d="M32 11V44" stroke="${body}" stroke-width="1"/>`:''}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="ac-svg" data-model="${esc(m.id)}" viewBox="0 0 64 64" width="${w}" height="${h}" preserveAspectRatio="none">
    <g stroke-linejoin="round"><path d="${wing}" fill="${tail}" stroke="#08172a" stroke-width="1.6"/>
    <path d="${wing}" fill="none" stroke="#fff" stroke-opacity=".82" stroke-width="1.25"/>
    ${shape!=='conc'?`<path d="M2 ${tip+2}l7 ${-sweep*7/30} M62 ${tip+2}l-7 ${-sweep*7/30}" stroke="${stripe}" stroke-width="3.3"/>
    <path d="M32 ${tailY} L${big?16:20} 56 V59 L32 56 L${big?48:44} 59 V56Z" fill="${tail}" stroke="#142237" stroke-width="1"/>`:''}
    ${nacelles}<path d="${hull}" fill="${body}" stroke="#102439" stroke-width="1.15"/>
    ${band}<path d="${hull}" fill="none" stroke="#f4fbff" stroke-opacity=".72" stroke-width="1.15"/><path d="M32 41L34 50L32 61L30 50Z" fill="${tail}"/>
    <path d="M30 8 Q32 6 34 8" fill="none" stroke="#102439" stroke-width="2"/>
    ${shape==='single'?'<path d="M22 2h20" stroke="#111e35" stroke-width="3"/><path d="M23 2h18" stroke="white"/>':''}
    ${shape==='tri'||shape==='triRear'?`<rect x="29" y="44" width="6" height="10" rx="2" fill="${engine}" stroke="#102439"/>`:''}
    ${m.fam==='B747'?'<ellipse cx="32" cy="14" rx="3.6" ry="9" fill="#ffffff" opacity=".42"/>':''}
    ${rdc?'<path d="M32 47l1 3h3l-2.5 2 1 3-2.5-2-2.5 2 1-3-2.5-2h3Z" fill="#ffe238"/>':''}
    </g></svg>`;
}

function markerPaintKey(ac){
  return ac.model+'|'+paintKey(mapPaint(ac,modelOf(ac)));
}
function mapModelTag(m){
  if(map.getZoom()<6||map.getZoom()>=12&&map.getZoom()<16) return '';
  return `<span class="map-model">${esc(m.id)}</span>`;
}
function updatePlanes(){
  if(!map) return;
  document.body.classList.toggle('bigfleet',S.fleet.length>60);
  const seen=new Set(), tNow=simNow(), cull=S.fleet.length>60?map.getBounds().pad(0.4):null;   // grande flotte : seulement les avions à l'écran
  for(const ac of S.fleet){
    if(ac.status!=='flight' || !ac.flight) continue;
    const st=flightState(ac, tNow); if(!st) continue;
    if(cull&&ac.id!==selectedPlane&&!cull.contains([st.lat,st.lon])) continue;
    seen.add(ac.id);
    let mk=planeMarkers.get(ac.id);
    const paint=markerPaintKey(ac);
    if(mk&&mk._paint!==paint){ L_planes.removeLayer(mk); mk=null; }
    const pos=[st.lat,st.lon];
    if(!mk){
      const m=modelOf(ac), cat=planeCat(m);
      const base = cat==='quad'?34 : cat==='wb'?31 : cat==='conc'?28 : cat==='nb'?26 : 22;
      const D=acDims(m, st.lat, map.getZoom()>=12? Math.round(base*.78) : base*zoomScale()), sz=Math.max(D.w,D.h); // vue aéroport : taille réelle
      mk=L.marker(pos,{icon:L.divIcon({className:'plane-icon'+(D.real?' real':''), html:`<div class="rot" style="width:${sz}px;height:${sz}px;display:grid;place-items:center">${mapIconSVG(m,mapPaint(ac,m),D.w,D.h)}</div>${mapModelTag(m)}`, iconSize:[sz,sz], iconAnchor:[sz/2,sz/2]}), zIndexOffset:1000});
      mk.bindTooltip('',{direction:'right',offset:[14,0],className:'flight-tip'});
      mk.on('tooltipopen',()=>{ const s2=flightState(ac); if(s2) mk.setTooltipContent(flightTipHtml(ac,s2)); });
      mk.on('click',(e)=>{ L.DomEvent.stopPropagation(e); selectPlane(ac.id); });
      mk._paint=paint; mk.addTo(L_planes); planeMarkers.set(ac.id,mk);
    } else mk.setLatLng(pos);
    mk._ac=ac;
    const el=mk.getElement();
    if(el){ const rot=mk._rot||(mk._rot=el.querySelector('.rot')); if(rot){ setRot(rot,st.hdg); const sh=Math.min(9,1+st.alt/1500)*Math.min(1.6,zoomScale()); if(Math.abs((rot._sh||0)-sh)>0.2){ rot._sh=sh; rot.style.setProperty('--sh',sh.toFixed(1)+'px'); } } el.classList.toggle('ground', st.phase<=1||st.phase>=8); el.classList.toggle('sel', selectedPlane===ac.id); }
    updateTrail(ac,st);
    if(mk.isTooltipOpen()) mk.setTooltipContent(flightTipHtml(ac,st));
  }
  for(const [id,mk] of planeMarkers){ if(!seen.has(id)){ L_planes.removeLayer(mk); planeMarkers.delete(id); if(selectedPlane===id) selectPlane(null); } }
  for(const [id,t] of trails){ if(!seen.has(id)){ L_trails.removeLayer(t.line); if(t.ahead) L_trails.removeLayer(t.ahead); trails.delete(id); } }
  updateParked();
  updateFlightCard();
}
function fmtLocal(t, code){ const u=AP(code)&&AP(code).utc; return (u===''||u===undefined||u===null)? fmtTime(t)+' UTC' : fmtTime(t+u*HOUR)+' loc.'; }
function flightTipHtml(ac,st){
  const m=modelOf(ac);
  const ft=Math.round(st.alt*3.28084/100)*100, fl=st.alt>3000? 'FL'+String(Math.round(ft/1000)*10).padStart(3,'0') : num(ft)+' ft';
  const kind = ac.flight.kind==='ferry'?'Convoyage':ac.flight.kind==='cargo'?'Contrat cargo':'Vol commercial';
  const w=st.wind||0, cruise=st.phase>=3&&st.phase<=5;
  return `<b>${S.company.code}${flightNumber(ac)} · ${ac.reg}</b> <span class="mut">${m.name}</span><br>`+
    `${st.origin} → ${st.dest} <span class="mut">(${kind})</span><br>`+
    `Phase : <b>${st.holding?(st.holding==='out'?'⏸ Attente au point d’arrêt (piste occupée)':'🔄 Circuit d’attente (piste occupée)'):PHASES[st.phase]}</b>${st.depRwy||st.arrRwy?` <span class="mut">· piste ${st.depRwy||'—'} → ${st.arrRwy||'—'}</span>`:''}<br>`+
    `Altitude : <b>${fl}</b> · Vitesse sol : <b>${Math.round(cruise?st.gs:st.spd)} km/h</b>${cruise&&Math.abs(w)>=10?` <span class="${w>0?'pos':'neg'}">(vent ${w>0?'arrière +':'de face '}${w} km/h)</span>`:''}<br>`+
    `Reste : <b>${num(st.remain||0)} km</b> <span class="mut">(${num((st.remain||0)/1.852)} NM)</span> · Cap ${String(Math.round(st.hdg)).padStart(3,'0')}°<br>`+
    `Arrivée : <b>${fmtLocal(st.eta,st.dest)}</b> <span class="mut">(${fmtTime(st.eta)} UTC, dans ${fmtDur(st.eta-S.time)})</span> · <b>${Math.round(st.progress*100)} %</b>`+
    `<div class="pbar"><i style="width:${(st.progress*100).toFixed(1)}%"></i></div>`;
}
function flightNumber(ac){ let h=0; for(const c of ac.id) h=(h*31+c.charCodeAt(0))%900; return 100+h; }
function selectPlane(id){
  selectedPlane=id; if(!id) followPlane=false;
  updateFlightCard();
  if(id){ const st=flightState(S.fleet.find(a=>a.id===id)); if(st) map.panTo([st.lat,st.lon]); }
}
// La carte du vol n'est reconstruite que si l'avion change ; le reste est mis à jour en place (pas de clignotement)
let _fcKey='', _fcAt=0;
function updateFlightCard(){
  const box=document.getElementById('flightcard');
  const ac=selectedPlane && S.fleet.find(a=>a.id===selectedPlane);
  if(!ac||!ac.flight){ box.hidden=true; _fcKey=''; return; }
  const st=flightState(ac, simNow()); if(!st){ box.hidden=true; _fcKey=''; return; }
  const mini=!!UI.fcMini, key=ac.id+'|'+followPlane+'|'+mini+'|'+ac.flight.li+'|'+ac.flight.legs[0].dep, now=performance.now();
  if(key!==_fcKey){
    _fcKey=key; _fcAt=0; box.classList.toggle('mini',mini);
    if(mini){ box.innerHTML=`<div class="fc-mini"></div><div class="btns sm"><button class="btn sm" data-act="fcMax">⬆️ Détails</button><button class="btn sm ${followPlane?'gold':''}" data-act="followCam">🎥 ${followPlane?'Ne plus suivre':'Suivre'}</button><button class="btn sm" data-act="closeCard">✖</button></div>`; }
    else box.innerHTML=`<button class="x" data-act="closeCard">×</button><button class="x" data-act="fcMin" style="right:34px" title="Réduire">▾</button>`+(typeof photoHtml==='function'?photoHtml(modelOf(ac),'banner'):'')+`<div class="fc-live"></div>`+
      `<div class="btns sm"><button class="btn sm ${followPlane?'gold':''}" data-act="followCam">🎥 ${followPlane?'Caméra attachée':'Suivre l’avion'}</button><button class="btn sm" data-act="zoomPlane">🔍 Zoom</button><button class="btn sm" data-act="zoomRoute">🧭 Trajet</button><button class="btn sm gold" data-act="view3D" data-id="${ac.id}">🎥 Vue 3D</button><button class="btn sm" data-act="manifest" data-id="${ac.id}">📋 Passagers</button></div><div class="fc-leg"></div>`;
    if(typeof hydratePhotos==='function') hydratePhotos();
  }
  box.hidden=false;
  if(now-_fcAt<450) return; _fcAt=now;
  if(mini){ const ft=Math.round(st.alt*3.28084/100)*100, fl=st.alt>3000?'FL'+String(Math.round(ft/1000)*10).padStart(3,'0'):num(ft)+' ft', eta=st.eta?fmtLocal(st.eta,st.dest):'';
    const mm=box.querySelector('.fc-mini'); if(mm) mm.innerHTML=`<b>${esc(S.company.code+flightNumber(ac))}</b> · ${st.from}→${st.to} · ${PHASES[st.phase]} · ${fl} · ${Math.round(st.gs||st.spd||0)} km/h${eta?` · arr. ${eta}`:''} · <b>${Math.round((st.progress||0)*100)} %</b>`; return; }
  const legs=ac.flight.legs, pax=legs[ac.flight.li].pax;
  const paxTxt = pax? `${pax.f+pax.j+pax.w+pax.y} passagers (F${pax.f} · J${pax.j} · W${pax.w} · Y${pax.y})` : legs[ac.flight.li].cargo? `${legs[ac.flight.li].cargo} t de fret` : '';
  box.querySelector('.fc-live').innerHTML=flightTipHtml(ac,st);
  const sg0=legProf(st.leg,modelOf(ac)).segs.find(x=>x.ph===1), std=sg0?st.leg.dep+sg0.t0:st.leg.dep;
  const vp=(()=>{ try{ return legPath(st.leg,modelOf(ac)).via||[]; }catch(e){ return []; } })();
  const legHtml=`<div class="mut" style="margin-top:4px">Tronçon ${ac.flight.li+1}/${legs.length} : ${AP(st.from).city} → ${AP(st.to).city} · ${Math.round(st.leg.dist)} km</div>`+(vp.length?`<div class="small">🧭 Route du jour : via ${vp.map(esc).join(', ')}</div>`:'')+
    `<div>🕒 Départ du poste prévu : <b>${fmtLocal(std,st.from)}</b>${st.leg.hOut>=MIN?` · attente piste ${Math.round(st.leg.hOut/MIN)} min`:''}</div>`+
    (paxTxt?`<div>${paxTxt}</div>`:'')+
    `<div class="phases">${PHASES.map((p,i)=>`<span class="${i<st.phase?'done':i===st.phase?'cur':''}">${p}</span>`).join('')}</div>`;
  const lg=box.querySelector('.fc-leg'); if(lg._h!==legHtml){ lg._h=legHtml; lg.innerHTML=legHtml; }
}

/* ---------- traînées de condensation ---------- */
const trails=new Map(); let L_trails;
function updateTrail(ac,st){
  if(!MAPOPT.trails) return;
  let t=trails.get(ac.id);
  const now=performance.now();
  if(t && now-t.at<900 && t.li===ac.flight.li) return;
  const leg=st.leg, path=legPath(leg,modelOf(ac)), s=(st.frac||0)*path.total;
  if(st.phase<=1) return;
  const pts=[]; let prev=path.air[0].lon;
  const push=p=>{ const lon=unwrapLon(p.lon,prev); pts.push([p.lat,lon]); prev=lon; };
  for(let i=0;i<path.air.length && path.cum[i]<s;i++) push(path.air[i]);
  push({lat:st.lat,lon:st.lon});
  const sel=selectedPlane===ac.id;
  if(!t){ t={line:L.polyline(pts,{color:'#ffffff',weight:sel?3:2,opacity:0.55,className:'trail',interactive:false}).addTo(L_trails)}; trails.set(ac.id,t); }
  else t.line.setLatLngs(pts);
  if(sel){
    const ahead=[[st.lat,pts[pts.length-1][1]]]; let pv=pts[pts.length-1][1];
    for(let i=0;i<path.air.length;i++) if(path.cum[i]>s){ const lon=unwrapLon(path.air[i].lon,pv); ahead.push([path.air[i].lat,lon]); pv=lon; }
    if(!t.ahead) t.ahead=L.polyline(ahead,{color:'#ff2bd6',weight:2.5,opacity:0.9,dashArray:'6 8',interactive:false}).addTo(L_trails); else t.ahead.setLatLngs(ahead);
  } else if(t.ahead){ L_trails.removeLayer(t.ahead); t.ahead=null; }
  t.at=now; t.li=ac.flight.li;
}

/* ---------- avions stationnés ---------- */
function updateParked(){
  const z=map.getZoom(), show = z>=7, real = z>=13;
  const want=new Map();
  if(show){
    const byAp={};
    for(const ac of S.fleet){ if(ac.status==='flight'||ac.status==='manual') continue; (byAp[ac.loc]=byAp[ac.loc]||[]).push(ac); }
    for(const [code,list] of Object.entries(byAp)){
      // au zoom rapproché : chaque avion sur son poste de stationnement réel (rangée le long de la piste)
      if(!AP(code)) continue;
      const used=new Set();
      list.slice().sort((a,b)=>a.id<b.id?-1:1).forEach((ac,i)=>{ const N=(typeof apGates==='function'&&(apGates(code)||[]).length)||40; let k=gateIdx(code,ac,!!ac.gIntl), t=0; while(used.has(k)&&t++<N) k=(k+1)%N; if(real&&used.has(k)) return; used.add(k); want.set(ac.id,{ac,code,i,k}); });
    }
  }
  for(const [id,mk] of parkedMarkers){ const w=want.get(id); if(!w || mk._code!==w.code || mk._i!==(real?w.k:w.i) || mk._st!==w.ac.status || mk._real!==real || mk._paint!==markerPaintKey(w.ac)){ L_planes.removeLayer(mk); parkedMarkers.delete(id); } }
  for(const [id,{ac,code,i,k}] of want){
    if(parkedMarkers.has(id)) continue;
    const a=AP(code), m=modelOf(ac);
    let mk;
    const tip=`<b>${ac.reg}</b> ${m.name}<br>${ac.status==='maint'?'🔧 En maintenance':'Au sol'} à ${a.city}`;
    if(real){
      const sp=(typeof RIV_GATE_AP!=='undefined'&&RIV_GATE_AP.has(code)&&typeof ownGatePt==='function')?ownGatePt(code,ac):slotPt(code,k), D=acDims(m,sp.lat,Math.min(24,11+acSpec(m).span*.19)), zz=Math.max(D.w,D.h);
      mk=L.marker([sp.lat,sp.lon],{icon:L.divIcon({className:'plane-icon parked'+(D.real?' real':'')+(ac.status==='maint'?' maint':''),html:`<div class="rot" style="transform:rotate(${sp.hdg}deg);--sh:1px;width:${zz}px;height:${zz}px;display:grid;place-items:center">${mapIconSVG(m,mapPaint(ac,m),D.w,D.h)}</div>${mapModelTag(m)}`,iconSize:[zz,zz],iconAnchor:[zz/2,zz/2]}),zIndexOffset:800});
      mk._i=k;
    } else {
      const D=acDims(m,a.lat,14*zoomScale()), zz=Math.max(D.w,D.h), ang=i*0.9+0.6, rad=zz*0.9+i*zz*0.25;
      const dx=Math.cos(ang)*rad, dy=Math.sin(ang)*rad;
      mk=L.marker([a.lat,a.lon],{icon:L.divIcon({className:'plane-icon parked'+(ac.status==='maint'?' maint':''),html:`<div class="rot" style="transform:rotate(${(i*47)%360}deg);--sh:1px;width:${zz}px;height:${zz}px;display:grid;place-items:center">${mapIconSVG(m,mapPaint(ac,m),D.w,D.h)}</div>${mapModelTag(m)}`,iconSize:[zz,zz],iconAnchor:[zz/2-dx,zz/2-dy]}),zIndexOffset:800});
      mk._i=i;
    }
    mk.bindTooltip(tip,{direction:'top'}).on('click',e=>{ L.DomEvent.stopPropagation(e); setTab('fleet'); });
    mk._paint=markerPaintKey(ac); mk._code=code; mk._st=ac.status; mk._real=real;
    mk.addTo(L_planes); parkedMarkers.set(id,mk);
  }
}

/* ---------- avions du rival ---------- */
// Marqueurs conservés d'une image à l'autre et déplacés en douceur (plus de reconstruction chaque seconde)
const rivalPool=new Map();
// Les avions des autres compagnies suivent le même profil que les vôtres : roulage, décollage dans l'axe
// de la vraie piste, montée, croisière, approche, atterrissage, dégagement et roulage jusqu'au poste.
const TRAFFIC_MODEL={prop:'AT76', rj:'CRJ9', nb:'A20N', wb:'B789', quad:'A388', conc:'CONC'};
// horaire d'une ligne d'une autre compagnie : chaque avion part du poste à une heure locale fixe (la même chaque jour)
const _tzAp=c=>{ const a=AP(c); if(!a) return 0; if(typeof ahStd==='function') return ahStd(c)*HOUR; return (a.utc!==undefined&&a.utc!==null&&a.utc!==''?+a.utc:a.lon/15)*HOUR; };   /* heure d'hiver fixe : base des horaires des compagnies */
function rivalSched(r){
  const hv=(typeof ahSig==='function'?'h3|'+ahSig(r.a)+'|'+ahSig(r.b):'h0')+(r.model?'|'+r.model:'');
  let K=r._tk; if(K&&K.c===(r.c||'')&&K.P&&K.pv===airspacePolicyRev()&&K.hv===hv) return K;
  const A=AP(r.a), B=AP(r.b); if(!A||!B) return null;
  const d=typeof airspaceRouteDistance==='function'?airspaceRouteDistance(r.c||'',r.a,r.b):gcDist(A,B), assigned=r.model&&getModel(r.model),
    cat=assigned?planeCat(assigned):r.cat||(d<1200?'prop':d<5000?'nb':'wb'),
    m=assigned||getModel(TRAFFIC_MODEL[cat])||getModel('B789'); if(!m) return null;
  const pA=legProfile(d,m,0,r.a,r.b), pB=legProfile(d,m,0,r.b,r.a), turn=55*MIN, T0=pA.total+pB.total+2*turn, f=Math.max(1,r.freq||1), nP=Math.max(1,Math.min(f,5));
  const base=Math.max(T0,nP*DAY/f), P=base<=DAY? DAY/Math.floor(DAY/base) : Math.ceil(base/DAY)*DAY;   // période : un nombre entier de départs par jour (ou un départ tous les n jours)
  const hs=hashStr(r.a+r.b+(r.c||'')), hb=(6+(hs%1000)/1000*9)*HOUR, tzA=_tzAp(r.a), tzB=_tzAp(r.b), bA=pA.segs[0].t1-pA.segs[0].t0, bB=pB.segs[0].t1-pB.segs[0].t0;
  const anchors=[]; for(let i=0;i<nP;i++){ const x=hb+i*P/nP+(hashStr(r.a+r.b+(r.c||'')+i)%6)*5*MIN, H=Math.round(((x%DAY)+DAY)%DAY/(5*MIN))*5*MIN; anchors.push(H-tzA+(P>DAY?(i%Math.round(P/DAY))*DAY:0)); }
  // aéroports fermés la nuit : on décale chaque rotation pour que départs et arrivées tombent aux heures d'ouverture (au plus près de l'horaire d'origine)
  const cf=typeof apHours==='function'&&!!(apHours(r.a)||apHours(r.b)), K0={pA,pB,turn,P,bA,bB};
  if(cf){ const k=P<=DAY?Math.max(1,Math.round(DAY/P)):1, now=(typeof S!=='undefined'&&S)?S.time:Date.now();
    for(let i=0;i<nP;i++){ let best=0, bs=-1; for(let j=0;j<=96;j++){ const sh=(j%2?1:-1)*Math.ceil(j/2)*15*MIN, an=anchors[i]+sh, c0=Math.floor((now-an)/P); let sc=0; for(let c=0;c<k;c++) if(rivOpsAt(r,K0,an,c0+c)) sc++; if(sc>bs){ bs=sc; best=sh; if(sc===k) break; } } anchors[i]+=best; } }
  const fu=!!((A.drc&&r.a!=='FIH')||(B.drc&&r.b!=='FIH'));
  return r._tk={c:r.c||'',pv:airspacePolicyRev(),hv,cf,fu,d,cat,m,pA,pB,turn,T:P,P,nP,anchors,bA,bB,tzA,tzB,AB:null,BA:null,h:0};
}
// vol opéré ? (départ et arrivée aux heures d'ouverture des deux aéroports ; sinon l'avion reste au sol pour cette rotation)
function rivOpsAt(r,K,anchor,cyc){ if(typeof apOpenAt!=='function') return true; const base=anchor-K.bA+cyc*K.P, aB=base+K.pA.total, dB=aB+K.turn+K.bB, aA=base+K.pA.total+K.turn+K.pB.total;
  return apOpenAt(r.a,base+K.bA)&&apOpenAt(r.b,aB)&&apOpenAt(r.b,dB)&&apOpenAt(r.a,aA); }
function rivOps(K,r,i,cyc){ if(!K) return true; const an=K.anchors[Math.min(i,K.nP-1)]; if(K.cf&&!rivOpsAt(r,K,an,cyc)) return false;
  if(K.fu&&typeof ahFuel==='function'){ const base=an-K.bA+cyc*K.P, f1=ahFuel(r.a,base+K.bA), f2=ahFuel(r.b,base+K.pA.total+K.turn+K.bB); if(((f1&&f1.sev===2)||(f2&&f2.sev===2))&&(typeof ahH==='function'?ahH('fx'+r.a+r.b+i+'|'+cyc):hashStr('fx'+r.a+r.b+i+cyc))%3===0) return false; }   /* pénurie grave de kérosène : un vol sur trois annulé */
  return true; }
// ⏱️ retards des autres compagnies : UN seul calcul (déterministe, par vol) utilisé par la carte, la 3D, le contrôle aérien et l'aérogare
// dep = retard au départ (embarquement prolongé), hIn = circuit d'attente avant l'atterrissage, ga = remise de gaz ; le retard de l'aller se répercute sur le retour
let _rivDlN=0;
function rivDelays(r,i,dir,cyc){ const K=rivalSched(r); if(!K) return {dep:0,hIn:0,ga:0}; i=Math.min(i,K.nP-1);
  const kk=(r.c||'')+r.a+r.b+'|'+i+dir+cyc, store=(typeof S!=='undefined'&&S)?(S.rivDl||(S.rivDl={})):null, sv=store&&store[kk]; if(sv) return {dep:sv[0],hIn:sv[1],ga:sv[2],wxD:!!sv[4],wxA:!!sv[5],vip:!!sv[6],fuel:!!sv[7]};
  // heure prévue de repoussage de ce vol
  const ab=dir==='AB', base=K.anchors[i]-K.bA+cyc*K.P, t0=base+(ab?0:K.pA.total+K.turn), P0=t0+(ab?K.bA:K.bB), from=ab?r.a:r.b, to=ab?r.b:r.a;
  const u=(hashStr(kk+'d')%10007)/10007, u2=(hashStr(kk+'h')%10007)/10007, u3=(hashStr(kk+'g')%10007)/10007, u4=(hashStr(kk+'m')%10007)/10007;
  // météo réelle des deux aéroports (comme vos vols : décidé à la programmation, puis figé) — seulement à l'approche du vol
  const lock=store&&S.time>=P0-190*MIN; let wf=null, wt=null; if(lock&&typeof towerWx==='function'){ try{ wf=towerWx(from); wt=towerWx(to); }catch(e){} }
  const pDep=0.18+(wf?(wf.st?0.55:0)+(wf.gust?0.12:0)+(wf.vis<3000?0.15:0):0), pHold=0.08+(wt?(wt.st?0.5:0)+(wt.gust?0.1:0)+(wt.vis<2500?0.15:0):0), pGA=0.015+(wt?(wt.st?0.08:0)+(wt.gust?0.03:0)+(wt.vis<2500?0.02:0):0);
  let dep=u<pDep?Math.round(10+Math.pow(u4,1.4)*30+(wf&&wf.st?15:0))*MIN:0, hIn=u2<pHold?Math.round(6+((u2*7919)%1)*12+(wt&&wt.st?6:0))*MIN:0, ga=u3<pGA?7*MIN:0;
  let depMin=0; if(!ab){ const a=rivDelays(r,i,'AB',cyc), late=a.dep+a.hIn+a.ga; depMin=Math.max(0,late-20*MIN); dep=Math.max(dep,depMin); }   // escale trop courte pour rattraper le retard de l'aller
  // réalités congolaises : pénurie de kérosène au départ
  let fuel=0, vip=0; if(typeof ahFuel==='function'){ const fu=ahFuel(from,P0); if(fu){ fuel=1; dep+=((fu.sev===2?35:20)+(hashStr(kk+'f')%15))*MIN; } }
  const cap=40*MIN; dep=Math.min(dep,Math.max(cap,depMin)); hIn=Math.max(0,Math.min(hIn,cap-dep)); ga=Math.min(ga,Math.max(0,cap-dep-hIn));
  // mouvement présidentiel : aucune utilisation de la piste pendant la fermeture (décollage retardé, ou attente en l'air avant l'atterrissage)
  if(typeof ahVipHit==='function'&&(from==='FIH'||from==='FBM'||to==='FIH'||to==='FBM')){ const pr=ab?K.pA:K.pB, s2=pr.segs.find(x=>x.ph===2), s7=pr.segs.find(x=>x.ph===7), s8=pr.segs.find(x=>x.ph===8);
    if(s2&&s7&&s8){ const tk=t0+s2.t0, rl=Math.max(MIN,s2.t1-s2.t0), e1=ahVipHit(from,tk+dep,tk+dep+rl);   /* au moins une minute de marge sur la course au décollage */
      if(e1){ vip=1; const after=e1+MIN-tk, w=ahVip(from,tk+dep), bef=w?w.s-MIN-rl-tk:-1; dep=after<=54*MIN||bef<depMin?after:bef; }
      const l0=t0+s7.t0, ll=s8.t0-s7.t0, lm=Math.max(0,90000-ll), e2=ahVipHit(to,l0+dep+hIn+ga-lm,l0+dep+hIn+ga+ll);   /* piste libre au moins 90 s avant le toucher */
      if(e2){ vip=1; const D=e2+MIN+lm-l0; if(D<=54*MIN) hIn=D-dep-ga; else { const w=ahVip(to,l0+dep+hIn+ga), D2=w?w.s-MIN-ll-l0:-1; if(D2>=depMin){ ga=0; dep=Math.min(dep,D2); hIn=D2-dep; } else hIn=D-dep-ga; } } } }
  if(lock){ store[kk]=[dep,hIn,ga,P0,wf&&(wf.st||wf.gust||wf.vis<3000)?1:0,wt&&(wt.st||wt.gust||wt.vis<2500)?1:0,vip,fuel]; if((++_rivDlN)%500===0){ const ks=Object.keys(store); if(ks.length>8000){ for(const k of ks) if(store[k][3]<S.time-2*DAY) delete store[k]; const k2=Object.keys(store); if(k2.length>8000){ k2.sort((a,b)=>store[a][3]-store[b][3]); for(let j=0;j<k2.length-6000;j++) delete store[k2[j]]; } } } }   /* ménage de temps en temps seulement (avant : à chaque vol au-delà de 8000, très lent) */   // figé dans la sauvegarde
  return {dep,hIn,ga,wxD:!!(wf&&(wf.st||wf.gust||wf.vis<3000)),wxA:!!(wt&&(wt.st||wt.gust||wt.vis<2500)),vip:!!vip,fuel:!!fuel}; }
// profil du vol avec ses retards (embarquement prolongé, attente, remise de gaz) : mêmes segments que pour vos avions
function rivProf(base,dl){ if(!dl||(!dl.dep&&!dl.hIn&&!dl.ga)) return base; if(!(base._dc instanceof Map)) Object.defineProperty(base,'_dc',{value:new Map(),enumerable:false,writable:true,configurable:true});   /* mémoire de calcul jamais enregistrée dans la sauvegarde (sinon elle revient abîmée au rechargement) */ const k=dl.dep+'|'+dl.hIn+'|'+dl.ga; let p=base._dc.get(k); if(p) return p;
  const segs=[]; let sh=0; for(const sg of base.segs){
    if(sg.ph===0&&dl.dep){ segs.push({...sg,t1:sg.t1+dl.dep}); sh+=dl.dep; continue; }
    if(sg.ph===6&&dl.hIn){ segs.push({ph:6,hold:'in',t0:sg.t0+sh,t1:sg.t0+sh+dl.hIn,d0:sg.d0,d1:sg.d0,a0:sg.a0,a1:sg.a0,s0:sg.s0,s1:sg.s0}); sh+=dl.hIn; }
    segs.push({...sg,t0:sg.t0+sh,t1:sg.t1+sh});
    if(sg.ph===6&&dl.ga){ segs.push({ph:6,ga:true,t0:sg.t1+sh,t1:sg.t1+sh+dl.ga,d0:sg.d1,d1:sg.d1,a0:sg.a1,a1:sg.a1,s0:sg.s1,s1:sg.s1}); sh+=dl.ga; } }
  p={segs,total:base.total+dl.dep+dl.hIn+dl.ga,airborne:(base.airborne||0)+dl.hIn+dl.ga}; base._dc.set(k,p); if(base._dc.size>200) base._dc.clear(); return p; }
// heures locales de départ du poste, dans chaque sens : [{a:[minutes],b:[minutes],every:jours}]
function rivalTimes(r){ const K=rivalSched(r); if(!K) return null; const day=x=>Math.round((((x%DAY)+DAY)%DAY)/MIN);
  const a=K.anchors.map(x=>day(x+K.tzA)), b=K.anchors.map(x=>day(x+K.pA.total+K.turn+K.bB+K.tzB));
  const rep=K.P<=DAY? Math.round(DAY/K.P):1; const out=(L)=>{ const o=[]; for(const m of L) for(let k=0;k<rep;k++) o.push((m+Math.round(k*K.P/MIN))%1440); return o.sort((x,y)=>x-y); };
  return {a:out(a),b:out(b),every:K.P>DAY?Math.round(K.P/DAY):1}; }
function rivalPos(r,i,t){
  const K=rivalSched(r); if(!K) return null;
  const d=K.d, cat=K.cat, m=K.m, pA=K.pA, pB=K.pB, turn=K.turn, T=K.P, cnt=K.nP;
  i=Math.min(i,cnt-1);
  let rel=((t-K.anchors[i]+K.bA)%T+T)%T, from=r.a, to=r.b, prof=pA, dir='AB';
  if(rel>=pA.total+turn){ rel-=pA.total+turn; from=r.b; to=r.a; prof=pB; dir='BA'; }
  if((K.cf||K.fu)&&!rivOps(K,r,i,Math.floor((t-K.anchors[i]+K.bA)/T))) return null;   /* rotation annulée (aéroport fermé) : l'avion reste garé */
  prof=rivProf(prof,rivDelays(r,i,dir,Math.floor((t-K.anchors[i]+K.bA)/T)));   // retards : les mêmes partout
  if(rel>=prof.total) return null;                    // au poste, entre deux vols
  const seg=prof.segs.find(x=>rel<x.t1)||prof.segs[prof.segs.length-1];
  if(seg.ph===0) return null;                         // embarquement : avion au poste
  const u=seg.t1>seg.t0? clamp((rel-seg.t0)/(seg.t1-seg.t0),0,1) : 1;
  let uD=u, alt=seg.a0+(seg.a1-seg.a0)*u;
  if(seg.ph===2){ const R=0.45; if(u<R){ const k=u/R; uD=0.4*k*k; alt=0; } else { const k=(u-R)/(1-R); uD=0.4+0.6*k; alt=seg.a1*Math.pow(k,1.3); } }
  else if(seg.ph===7){ uD=1-(1-u)*(1-u); alt=u<0.12? seg.a0*Math.pow(1-u/0.12,1.6) : 0; }
  let pp;
  const cyc=Math.floor((t-K.anchors[i]+K.bA)/T), path=legPath({from,to,dist:d,ownerCode:r.c||'',seed:cyc*16+i*2+(dir==='AB'?0:1)},m);   // chaque rotation suit une route différente
  // retards calculés (rivDelays) : remise de gaz = tour de piste ; circuit d'attente = boucle d'attente avant l'approche
  if(seg.ga&&typeof gaPt==='function'&&path.arr){ const g=gaPt(path,{dist:d},seg,u); return {p:{lat:g.lat,lon:g.lon},hdg:g.hdg,from:AP(from),to:AP(to),d,alt:g.alt,ph:6,gnd:false,cat,holding:'ga'}; }
  if(seg.hold==='in'){ const f=pointOnPath(path,clamp(seg.d0/d,0,1)*path.total), c=destPt(f.lat,f.lon,(f.hdg||0)+90,4.5), b0=bearing(c,f), th=(t/(4*MIN)*360)%360, q2=destPt(c.lat,c.lon,b0+th,4.5);
    return {p:{lat:q2.lat,lon:q2.lon},hdg:(b0+th+90)%360,from:AP(from),to:AP(to),d,alt:Math.max(900,seg.a0||900),ph:6,gnd:false,cat,holding:'in'}; }
  if(seg.ph===4){ const F=AP(from),Tt=AP(to),f=clamp((seg.d0+(seg.d1-seg.d0)*u)/d,0,1),pp=pointOnPath(path,f*path.total);
    return {p:{lat:pp.lat,lon:pp.lon},hdg:pp.hdg,from:F,to:Tt,d,alt,ph:4,gnd:false,cat}; }
  const fake={id:r.a+r.b+i};
  // contrôle aérien : une seule machine sur la piste — sinon on attend
  if((seg.ph===2||seg.ph===7||(seg.ph===6&&alt<300))&&typeof atcRivalBlocked==='function'){
    const dep=seg.ph===2, rw=dep?path.dep:path.arr;
    if(rw&&atcRivalBlocked(rwyKey(dep?from:to,rw),r.a+r.b+(r.c||'')+i+dir,t)){
      if(dep){ const hp=holdPoint(path,typeof rivGatePt==='function'?rivGatePt(from,r,i,t,AP(from).cc!==AP(to).cc):gateSlot(from,fake,AP(from).cc!==AP(to).cc),1+hashStr(r.a+r.b+(r.c||'')+i)%4); return {p:{lat:hp.lat,lon:hp.lon}, hdg:hp.hdg, from:AP(from), to:AP(to), d, alt:0, ph:1, gnd:true, cat, holding:'out'}; }
      const s6=prof.segs.find(x=>x.ph===6), f=pointOnPath(path,clamp(s6.d0/d,0,1)*path.total), c=destPt(f.lat,f.lon,(f.hdg||0)+90,4.5), b0=bearing(c,f), th=(t/(4*MIN)*360)%360, q2=destPt(c.lat,c.lon,b0+th,4.5);
      return {p:{lat:q2.lat,lon:q2.lon}, hdg:(b0+th+90)%360, from:AP(from), to:AP(to), d, alt:900+305*(1+hashStr(r.a+r.b+(r.c||'')+i)%5), ph:6, gnd:false, cat, holding:'in'};
    }
  }
  if(seg.ph===1) pp=polyAt(filletPts(taxiOutPts(path,typeof rivGatePt==='function'?rivGatePt(from,r,i,t,AP(from).cc!==AP(to).cc):gateSlot(from,fake,AP(from).cc!==AP(to).cc)),40),u);
  else if(seg.ph>=8) pp=polyAt(filletPts(taxiInPts(path,typeof rivGatePt==='function'?rivGatePt(to,r,i,t,AP(from).cc!==AP(to).cc):gateSlot(to,fake,AP(from).cc!==AP(to).cc)),40),u);
  else { const dd=seg.d0+(seg.d1-seg.d0)*uD; pp=pointOnPath(path, clamp(dd/d,0,1)*path.total); }
  return {p:{lat:pp.lat,lon:pp.lon}, hdg:pp.hdg, from:AP(from), to:AP(to), d, alt, ph:seg.ph, gnd:alt<5, cat};
}
const phaseLbl=q=>q.holding==='out'?'⏸ attend la piste':q.holding==='in'?'🔄 attente':q.ph===2?(q.gnd?'🛫 décolle':'🛫 décollage'):q.ph===7?(q.gnd?'🛬 atterrit':'🛬 toucher'):(q.ph===6&&q.alt<450)?'🛬 finale':'';
function routeBBox(r){
  if(r._bb) return r._bb;
  const A=AP(r.a); let minLat=1e9,maxLat=-1e9,minLon=1e9,maxLon=-1e9, prev=A.lon;
  const coords=airspacePathCoordinates(r.c||'',r.a,r.b,A.lon);
  for(const [lat,lon0] of coords){ const lon=unwrapLon(lon0,prev); prev=lon;
    if(lat<minLat)minLat=lat; if(lat>maxLat)maxLat=lat; if(lon<minLon)minLon=lon; if(lon>maxLon)maxLon=lon; }
  return r._bb={minLat:minLat-14,maxLat:maxLat+14,minLon:minLon-14,maxLon:maxLon+14};   // les routes s'écartent de la ligne droite
}
/* Les avions des autres compagnies sont dessinés sur UN canvas (au lieu de centaines d'éléments HTML) : la carte reste fluide. */
let rivalCv=null, rivalCtx=null, rivalHover=null, rivalTipLayer=null, rivalTipPinned=false, _rvTipAt=0, _rvDirty=false;
const spriteCache=new Map();
function rivalSprite(e){
  const m=e.model, paint=e.R.livery||e.R.color||airlineColor(e.R.code);
  const key=m.id+'|'+paintKey(paint);
  const hit=spriteCache.get(key);
  if(hit) return hit.canvas;
  const entry={canvas:null}, img=new Image();
  if(spriteCache.size>=320) spriteCache.delete(spriteCache.keys().next().value);
  spriteCache.set(key,entry);
  img.onload=()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=96;
    const ctx=canvas.getContext('2d');
    if(ctx) ctx.drawImage(img,0,0,96,96);
    entry.canvas=ctx?canvas:img;
    _rvDirty=true;
  };
  img.onerror=()=>spriteCache.delete(key);
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(mapIconSVG(m,paint,96,96));
  return null;
}
function initRivalCanvas(){
  const host=document.getElementById('map'); if(!host||rivalCv) return;
  rivalCv=document.createElement('canvas'); rivalCv.className='rival-canvas'; host.appendChild(rivalCv); rivalCtx=rivalCv.getContext('2d');
  const fit=()=>{ const r=host.getBoundingClientRect(), d=Math.min(2,window.devicePixelRatio||1); rivalCv.width=Math.round(r.width*d); rivalCv.height=Math.round(r.height*d); rivalCv._d=d; _rvDirty=true; };
  fit(); window.addEventListener('resize',fit); map.on('resize',fit);
  map.on('move',()=>{ _rvDirty=true; });
  map.on('zoomstart',()=>{ rivalCv.style.visibility='hidden'; });   // pendant l'animation de zoom, on masque (réapparaît net à la fin)
  map.on('zoomend',()=>{ rivalCv.style.visibility='visible'; _rvDirty=true; });
  // survol / toucher : infobulle de l'avion le plus proche
  const pick=(pt)=>{ let best=null, bd=18*18; for(const e of rivalPool.values()){ if(e.px===undefined) continue; const dx=e.px-pt.x, dy=e.py-pt.y, d=dx*dx+dy*dy; if(d<bd){ bd=d; best=e; } } return best; };
  const show=(e,pin=false)=>{ if(rivalHover===e&&(!e||rivalTipPinned===pin)) return; rivalHover=e; rivalTipPinned=!!(e&&pin); if(rivalTipLayer){ map.removeLayer(rivalTipLayer); rivalTipLayer=null; }
    if(e) rivalTipLayer=L.tooltip({permanent:true,direction:'auto',offset:[10,0],className:'flight-tip rival-detail',interactive:false}).setLatLng([e.lat,e.lon]).setContent(rivalTip(e)).addTo(map); };
  map.on('mousemove',ev=>{ if(map._mv||rivalTipPinned) return; const e=pick(ev.containerPoint); host.style.cursor=e?'pointer':''; show(e); });
  map.on('click',ev=>{ const e=pick(ev.containerPoint); if(e){ if(rivalHover===e&&rivalTipPinned) show(null); else show(e,true); } else show(null); });
  map.on('movestart zoomstart',()=>show(null));
}
function drawRivals(){
  if(!rivalCtx||!map) return; _rvDirty=false;
  const g=rivalCtx, d=rivalCv._d||1; g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,rivalCv.width,rivalCv.height);
  if(!MAPOPT.rival||!rivalPool.size) return;
  const clean=typeof mcOn==='function'&&mcOn(), zoom=map.getZoom();
  const base=zoom>=12?20:21*zoomScale(), W=rivalCv.width/d, H=rivalCv.height/d;
  g.setTransform(d,0,0,d,0,0);
  for(const e of rivalPool.values()){
    const p=map.latLngToContainerPoint([e.lat,e.lon]); e.px=p.x; e.py=p.y;
    if(p.x<-100||p.y<-100||p.x>W+100||p.y>H+100) continue;
    const img=rivalSprite(e); if(!img) continue;
    const scale=Math.max(.7,Math.min(1.45,Math.sqrt(e.spec.span/36)));
    const min=base*scale*(clean?.92:1)*(e.gnd?.88:1);
    const width=Math.round(Math.max(min,zoom>=12?e.spec.span*2**zoom/(156543.03*Math.cos(toRad(e.lat))):0));
    const height=Math.round(width*e.spec.len/e.spec.span);
    g.save();
    g.translate(p.x,p.y); g.rotate(e.hdg*Math.PI/180);
    g.globalAlpha=clean?.93:1;
    g.drawImage(img,-width/2,-height/2,width,height); g.restore();
    const label=zoom>=16 ? [e.R.code,e.model.id,e.lbl].filter(Boolean).join(' · ') : e.lbl;
    if(label&&base>=20){
      g.font='600 10px system-ui'; g.fillStyle='#fff'; g.strokeStyle='rgba(0,0,0,.8)'; g.lineWidth=3;
      const x=p.x+width/2+2;
      g.strokeText(label,x,p.y+3); g.fillText(label,x,p.y+3);
    }
  }
}
function clearRivals(){ rivalPool.clear(); rivalHover=null; rivalTipPinned=false; if(rivalTipLayer&&map){ map.removeLayer(rivalTipLayer); rivalTipLayer=null; } _rvDirty=true; }
function setRivalSize(){ _rvDirty=true; }
function rivalTip(e){
  const q=rivalPos(e.r,e.i,simNow()); if(!q) return `<b>${esc(e.R.name)}</b>`;
  const code=e.r.c||e.R.code, K=rivalSched(e.r), mn=typeof realMinutes==='function'?realMinutes(e.r.a,e.r.b):0;
  let carrier=null, demand=0, freq=0, routePax=0, pax=null, seats=Number(K&&K.m&&K.m.seats)||0;
  try{
    if(typeof lineAirlines==='function') carrier=lineAirlines(q.from.code,q.to.code).find(x=>x.code===code)||null;
    if(typeof marketDemand==='function') demand=Math.max(0,marketDemand(q.from.code,q.to.code));
    freq=Math.max(0,Number(carrier&&carrier.freq)||Number(e.r.freq)||Number(K&&K.nP)||0);
    if(carrier&&freq>0&&seats>0){ routePax=Math.max(0,Math.round(demand*(carrier.share||0))); pax=Math.min(seats,Math.max(0,Math.round(routePax/freq))); }
  }catch(err){ carrier=null; }
  const load=pax!==null&&seats?Math.round(pax/seats*100):0, share=carrier?Math.round((carrier.share||0)*100):null;
  const progress=q.d>0?clamp(gcDist(q.from,q.p)/q.d,0,1):0, travelled=Math.round(q.d*progress), remain=Math.max(0,Math.round(q.d-travelled));
  const position=q.p&&Number.isFinite(q.p.lat)&&Number.isFinite(q.p.lon)?`${q.p.lat.toFixed(2)}°, ${q.p.lon.toFixed(2)}°`:'—';
  const phase=q.gnd?'Au sol / roulage':(PHASES[q.ph]||'En vol');
  return `<div class="rv-title"><b>${esc(e.R.name)}</b> <span class="mut">${esc(code)} · ligne modélisée</span></div>`+
    `<div class="rv-route"><b>${esc(q.from.city)} (${esc(q.from.code)})</b> → <b>${esc(q.to.city)} (${esc(q.to.code)})</b></div>`+
    `<div class="rv-phase">${esc(phase)}${q.gnd?'':` · ${num(Math.round(q.alt*3.28/100)*100)} ft`} · cap ${String(Math.round(q.hdg||0)).padStart(3,'0')}°</div>`+
    `<div class="rv-progress"><i style="width:${(progress*100).toFixed(1)}%"></i></div><div class="mut">Position simulée ${position} · ${num(travelled)} km parcourus · ${num(remain)} km restants</div>`+
    `<div class="rv-kpis"><div><small>Avion représenté</small><b>${esc(K&&K.m&&K.m.name||'modèle estimé')}</b></div><div><small>Capacité estimée</small><b>${seats?`${num(seats)} sièges`:'—'}</b></div>`+
    `<div><small>Passagers / vol</small><b>${pax===null?'Estimation indisponible':`~${num(pax)} (${load} %)`}</b></div><div><small>Fréquence / sens</small><b>${freq?`~${num(freq)} vol${freq>1?'s':''}/jour`:'—'}</b></div></div>`+
    `<div class="rv-market">Demande modélisée : ${num(Math.round(demand))} passagers/jour/sens${share===null?'':` · part de cette compagnie ~${share} % · ~${num(routePax)} passagers/jour/sens`}</div>`+
    `<div class="mut">Liaison ${num(q.d)} km${mn?` · durée estimée ${fmtDur(mn*MIN)}`:''}${carrier&&carrier.price?` · tarif éco estimé ${fmtMoney(carrier.price)}`:''}</div>`+
    `<div class="rv-note">Avion, fréquence et passagers sont estimés par le jeu; ce n’est pas un manifeste réel.</div>`;
}
// Une première vue de la carte peut nécessiter des milliers de calculs de trajet.
// Répartir les routes sur plusieurs images sans empiler les demandes.
let rivalJob=null;
function updateRival(){
  if(!UI.mobile){ for(const _ of rivalFrames()){} return; }
  if(mapCovered()||UI.catching||rivalJob) return;
  const job=rivalJob=rivalFrames();
  function next(){
    if(job!==rivalJob) return;
    if(mapCovered()||UI.catching||!MAPOPT.rival){
      rivalJob=null;
      if(!MAPOPT.rival) clearRivals();
      return;
    }
    try{
      if(job.next().done) rivalJob=null;
      else requestAnimationFrame(next);
    }catch(error){rivalJob=null;throw error;}
  }
  requestAnimationFrame(next);
}
function* rivalFrames(){
  if(!map) return;
  if(!MAPOPT.rival || !S.rivals){ if(rivalPool.size) clearRivals(); return; }
  const bounds=map.getBounds().pad(0.3), t=simNow(), c0=map.getCenter().lng, want=new Set();
  let n=0;
  // vos concurrents suivis + toutes les compagnies réelles qui desservent les aéroports à l'écran
  const list=[]; for(const R of S.rivals) for(const r of R.routes){ if(typeof airspaceViolation==='function'&&airspaceViolation(R.code,r.a,r.b)) continue; if(typeof godCcDead==='function'&&godCcDead(r.a,r.b)) continue; if(!r.c) r.c=R.code; list.push({R,r}); }
  if(map.getZoom()>=4 && typeof visibleRealRoutes==='function') list.push(...visibleRealRoutes(map.getBounds().pad(0.1), c0, map.getZoom()>=7?32:75));
  const cap=map.getZoom()>=6?380:280;   // plus d'avions dans le ciel
  const vb=bounds, W=vb.getWest(), E=vb.getEast(), So=vb.getSouth(), No=vb.getNorth();
  let start=performance.now();
  outer: for(const {R,r} of list){
    if(UI.mobile && performance.now()-start>7){ yield; start=performance.now(); }
    const bb=routeBBox(r);   // ligne entièrement hors de l'écran : on ne calcule rien
    if(bb.maxLat<So||bb.minLat>No||![-360,0,360].some(o=>bb.maxLon+o>=W&&bb.minLon+o<=E)) continue;
    const sc=rivalSched(r); if(!sc) continue; const cnt=Math.min(typeof routeMoodFreq==='function'? Math.min(routeMoodFreq(r),5) : Math.min(r.freq,3), sc.nP);
    for(let i=0;i<cnt;i++){
      const q=rivalPos(r,i,t); if(!q) continue;
      const lon=unwrapLon(q.p.lon,c0);
      if(!bounds.contains([q.p.lat,lon])) continue;
      if(n++>cap) break outer;
      const key=R.code+'|'+r.a+'|'+r.b+'|'+i; if(want.has(key)) continue; want.add(key);
      let e=rivalPool.get(key);
      if(!e||e.model!==sc.m||e.R!==R||e.r!==r){ e={key,R,r,i,cat:sc.cat,model:sc.m,spec:acSpec(sc.m)}; rivalPool.set(key,e); }
      e.lat=q.p.lat; e.lon=lon; e.hdg=q.hdg; e.gnd=q.gnd; e.lbl=phaseLbl(q);
    }
  }
  for(const k of rivalPool.keys()) if(!want.has(k)) rivalPool.delete(k);
  if(rivalHover&&!want.has(rivalHover.key)){ if(rivalTipLayer){ map.removeLayer(rivalTipLayer); rivalTipLayer=null; } rivalHover=null; rivalTipPinned=false; }
  _rvDirty=true;
}
function animateRivals(t,b){
  for(const e of rivalPool.values()){
    const q=rivalPos(e.r,e.i,t); if(!q) continue;
    e.lat=q.p.lat; e.lon=unwrapLon(q.p.lon,e.lon); e.hdg=q.hdg; e.gnd=q.gnd; e.lbl=phaseLbl(q);
  }
  if(rivalTipPinned&&rivalHover&&rivalTipLayer){ const now=performance.now(); rivalTipLayer.setLatLng([rivalHover.lat,rivalHover.lon]); if(now-_rvTipAt>2500){ _rvTipAt=now; rivalTipLayer.setContent(rivalTip(rivalHover)); } }
  _rvDirty=true;
}
/* ---------- animation fluide (60 images/s) ---------- */
// Rotation sans « tour complet » quand le cap passe de 359° à 1°
function setRot(el,h){ const a=el._a===undefined?h:el._a, d=((h-a)%360+540)%360-180; if(Math.abs(d)<0.2&&el._a!==undefined) return; el._a=a+d; el.style.transform=(el._pre||'')+`rotate(${el._a.toFixed(1)}deg)`; }
// Heure de jeu affichée : interpolée entre deux pas de simulation
let _clk={perf:0,t:-1};
function simNow(){
  if(!S) return 0; const now=performance.now();
  if(_clk.t!==S.time){ _clk.perf=now; _clk.t=S.time; }
  if(typeof smoothClock==='function'){ _clk.c=_clk.c||{}; return smoothClock(_clk.c,S.time,_clk.perf); }   // même horloge douce que la 3D : jamais de recul
  if(S.paused) return S.time;
  return S.time + Math.min(now-_clk.perf,450)*SPEEDS[S.speed].mult;
}
function mapCovered(){
  return UI.catching || document.hidden || document.body.classList.contains('globe-on') ||
    (typeof TM!=='undefined' && TM.open) || (window.seIntroOn && seIntroOn());
}
let _rafT=0;
function animateFrame(now){
  requestAnimationFrame(animateFrame);
  if(!map||!S||map._animatingZoom||mapCovered()) return;
  const n=planeMarkers.size+rivalPool.size, gap=n>260?50:(UI.mobile||n>120)?30:15;
  if(now-_rafT<gap) return; _rafT=now;
  const t=simNow(), b=map.getBounds().pad(0.4);
  for(const [id,mk] of planeMarkers){
    const ac=mk._ac; if(!ac||!ac.flight) continue;
    if(id!==selectedPlane && !b.contains(mk.getLatLng())) continue;
    const st=flightState(ac,t); if(!st) continue;
    mk.setLatLng([st.lat,st.lon]); if(mk._rot) setRot(mk._rot,st.hdg);
  }
  if(!map._mv) animateRivals(t,b);
  if(_rvDirty) drawRivals();
  if(followPlane&&selectedPlane){ const mk=planeMarkers.get(selectedPlane); if(mk) map.panTo(mk.getLatLng(),{animate:false}); }
}
function hashStr(s){ let h=0; for(const c of s) h=(h*131+c.charCodeAt(0))%100000; return h; }

function zoomPlane(){ const ac=S.fleet.find(a=>a.id===selectedPlane), st=ac&&flightState(ac); if(st) map.flyTo([st.lat,st.lon],Math.max(map.getZoom(),st.phase<=1||st.phase>=7?14:8),{duration:1}); }
function zoomRoute(){ const ac=S.fleet.find(a=>a.id===selectedPlane); if(!ac?.flight) return; const pts=ac.flight.legs.flatMap(l=>[[AP(l.from).lat,AP(l.from).lon],[AP(l.to).lat,unwrapLon(AP(l.to).lon,AP(l.from).lon)]]); map.flyToBounds(pts,{padding:[60,60],duration:1}); }
function focusDRC(){ focusCountry('CD'); }
function focusCountry(cc){
  const pts=countryAirports(cc).slice(0,60).map(c=>[AP(c).lat,AP(c).lon]);
  if(!pts.length) return;
  if(pts.length===1) return map.flyTo(pts[0],7,{duration:1.2});
  map.flyToBounds(pts,{padding:[40,40],maxZoom:7,duration:1.2});
}
function focusAirport(code){ const a=AP(code), rws=runwaysOf(code); if(!rws.length) return map.flyTo([a.lat,a.lon],13,{duration:1.2}); const pts=rws.flatMap(r=>[[r.thr.lat,r.thr.lon],[r.end.lat,r.end.lon]]); const pn=document.getElementById('panel'), pw=(!UI.mobile&&pn&&pn.offsetWidth)||0; map.flyToBounds(pts,{paddingTopLeft:[150,60],paddingBottomRight:[pw+40,60],maxZoom:15,duration:1.2}); }
function focusWorld(){ map.flyTo([15,20],2,{duration:1.2}); }

/* ---------- météo ---------- */
let _wxKey='';
function drawWeather(force){
  if(!map||!L_weather) return;
  const key=(S.wxHour||0)+'|'+map.getZoom()+'|'+MAPOPT.weather;
  if(!force && key===_wxKey) return; _wxKey=key;
  L_weather.clearLayers();
  if(!MAPOPT.weather) return;
  for(const c of S.weather||[]){
    for(const off of [-360,0,360]){
      const ll=[c.lat,c.lon+off];
      L.circle(ll,{radius:c.r*1000,stroke:false,fillColor:'#e2e8f0',fillOpacity:0.18*c.power,className:'storm',interactive:false}).addTo(L_weather);
      L.circle(ll,{radius:c.r*600,stroke:false,fillColor:'#94a3b8',fillOpacity:0.22*c.power,interactive:false}).addTo(L_weather);
      L.circle(ll,{radius:c.r*300,stroke:false,fillColor:'#334155',fillOpacity:0.25*c.power,className:'storm-core'}).addTo(L_weather)
        .bindTooltip(`⛈️ Cellule orageuse · ${Math.round(c.r)} km<br><span class="mut">Attentes et retards à l’arrivée</span>`);
    }
  }
}

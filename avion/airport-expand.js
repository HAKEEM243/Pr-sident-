/* =========================================================
   Hakvision Empire — agrandir les aéroports de vos pays
   Dans les pays où vous avez un hub, vous pouvez agrandir les
   aéroports en 5 étapes (chantiers réels avec durée et coût) :
   1. extension du terminal, 2. nouvelle jetée, 3. deuxième piste,
   4. terminal 2, 5. ville aéroportuaire.
   Effets : plus de voyageurs, plus de portes, moins de retards
   (piste dédiée aux arrivées), plus grands avions, et l'aéroport
   grandit aussi en 3D.
   ========================================================= */
'use strict';
const XP_STEPS=[
  {k:'xp1', icon:'🏗️', name:'Extension du terminal', days:60, cost:a=>14e6+a.traffic*6e6, traffic:1.12, gates:4, desc:'Terminal agrandi : +12 % de voyageurs dans cet aéroport, 4 portes de plus.'},
  {k:'xp2', icon:'🛬', name:'Nouvelle jetée d’embarquement', days:90, cost:a=>28e6+a.traffic*9e6, traffic:1.15, gates:8, desc:'Une jetée avec passerelles : +15 % de voyageurs, 8 portes de plus, embarquement plus rapide.'},
  {k:'xp3', icon:'🛫', name:'Deuxième piste parallèle', days:150, cost:a=>60e6+a.traffic*12e6, traffic:1.10, gates:0, desc:'Une piste réservée aux arrivées, l’autre aux départs : beaucoup moins d’attente au sol et en l’air (visible en 3D).'},
  {k:'xp4', icon:'🏢', name:'Terminal 2', days:240, cost:a=>120e6+a.traffic*25e6, traffic:1.25, gates:12, desc:'Un second terminal : +25 % de voyageurs, 12 portes, et l’aéroport monte d’une classe (avions plus gros).'},
  {k:'xp5', icon:'🌆', name:'Ville aéroportuaire', days:120, cost:a=>80e6+a.traffic*10e6, traffic:1.15, gates:0, desc:'Hôtels, centre d’affaires, train rapide vers la ville : +15 % de voyageurs, surtout en classe Affaires.'},
  {k:'xp6', icon:'🏬', name:'Terminal 3', days:240, cost:a=>150e6+a.traffic*25e6, traffic:1.20, gates:10, desc:'Un troisième terminal à l’autre bout des pistes : +20 % de voyageurs, 10 portes (visible en 3D et sur la carte).'},
  {k:'xp7', icon:'🏙️', name:'Terminal 4', days:300, cost:a=>200e6+a.traffic*30e6, traffic:1.20, gates:12, desc:'Un quatrième terminal derrière le terminal 1 : +20 % de voyageurs, 12 portes. Votre aéroport devient une plaque tournante mondiale.'},
];
const XPN=XP_STEPS.length;
const xpHubCountries=()=>new Set((S.hubs||[]).map(h=>AP(h)&&AP(h).cc));
const xpMine=a=>!!a&&(xpHubCountries().has(a.cc)||!!((S.ownedAp||{})[a.code])||(S.myAp||[]).some(m=>m.code===a.code));   /* pays d'un hub, ou aéroport à vous (construit ou racheté, même à l'étranger) */
// chaque étape devient un chantier du jeu (même système que les autres investissements)
XP_STEPS.forEach((st,i)=>{ UPGRADES[st.k]={name:`${st.name} (étape ${i+1}/${XPN})`, icon:st.icon, days:st.days, cost:a=>Math.round(st.cost(a)/1e5)*1e5,
  can:a=>xpMine(a)&&(a.xp||0)===i&&a.cls>=2&&!(S.projects||[]).some(p=>p.code===a.code&&p.type.startsWith('xp')),
  desc:st.desc, apply:a=>{ a.xp=i+1; a.traffic=+(a.traffic*st.traffic).toFixed(3); a.gatesX=XP_STEPS.slice(0,i+1).reduce((t,x)=>t+x.gates,0); if(st.k==='xp3') a.rw2=true; if(st.k==='xp4') a.cls=Math.min(5,a.cls+1); if(st.k==='xp5'){ a.lounge=true; a.terminal=true; } xpRefresh(a.code); }}; });
// piste supplémentaire : se construit plusieurs fois (jusqu'à 4 de plus), chacune parallèle aux autres
UPGRADES.rwx={name:'Piste supplémentaire', icon:'🛫', days:0, cost:a=>Math.round((50e6+a.traffic*10e6)*(1+0.25*(a.rwN||0))/1e5)*1e5,
  can:a=>xpMine(a)&&a.cls>=2&&(a.rwN||0)<4,
  desc:'Une nouvelle piste parallèle, construite tout de suite : plus de mouvements, moins d’attente, +5 % de voyageurs. Visible sur la carte et en 3D.',
  apply:a=>{ a.rwN=Math.max(1,((S.upgrades||{})[a.code]||[]).filter(t=>t==='rwx').length); a.rw2=true; a.traffic=+(a.traffic*1.05).toFixed(3); xpRefresh(a.code); }};
// les caches qui dépendent de l'aéroport sont recalculés
function xpRefresh(code){ try{ delete _rwCache[code]; delete _apron[code]; delete _gates[code]; _pathCache.clear(); const cc=AP(code).cc; if(typeof _cTraffic!=='undefined') delete _cTraffic[cc]; }catch(e){}
  // la 3D et la carte 2D se redessinent tout de suite (nouvelle piste, nouveaux terminaux)
  try{ if(typeof G!=='undefined'&&G&&G.apNear) G.apNear.c={lat:-89,lon:0}; }catch(e){}
  try{ if(typeof _rwDrawn!=='undefined') _rwDrawn=null; if(typeof drawRunways==='function'&&typeof map!=='undefined'&&map) setTimeout(()=>{ try{ drawRunways(true); }catch(e){} },50); }catch(e){} }
// emplacement des terminaux (repère de la piste principale : a = le long de la piste, x = de côté), partagé par la 3D et la 2D
function apTerminals(code){ const A=AP(code), ap=apronOf(code), r=ap&&ap.rw; if(!A||!r) return [];
  const s=ap.side, gx=ap.x, a0=ap.a, xp=A.xp||0, span=Math.round((A.cls>=3?1900:700)*(1+0.1*Math.min(5,xp))), out=[{n:'T1',a:a0,x:gx+s*72,L:span}];
  if(xp>=4){ const L=Math.round(span*0.55); out.push({n:'T2',a:a0+span/2+L/2+260,x:gx+s*110,L}); }
  if(xp>=6){ const L=Math.round(span*0.55); out.push({n:'T3',a:a0-span/2-L/2-260,x:gx+s*110,L}); }
  if(xp>=7){ const L=Math.round(span*0.7); out.push({n:'T4',a:a0,x:gx+s*360,L}); }
  return out.map(t=>({...t,r,s})); }

// portes réelles de chaque terminal : ligne de stationnement à 72 m devant la façade, une porte tous les 85 m
const _gates={};
function apGates(code){ const A=AP(code); if(!A) return null; const key=(A.xp||0)+':'+(A.cls||0);
  if(_gates[code]&&_gates[code].key===key) return _gates[code].g;
  const ap=apronOf(code), r=ap&&ap.rw; if(!r) return null;
  const s=ap.side, gx=ap.x, a0=ap.a, hdg=(r.hdg+90*s+360)%360, out=[];
  const T=apTerminals(code), t1=T[0], span=t1.L;
  for(const t of T){ const ax=t.x-s*72, max=t.n==='T1'?24:t.n==='T4'?14:12, n=Math.max(t.n==='T1'?8:4,Math.min(max,Math.floor(t.L/85)));
    // T4 est derrière T1 : on y roule en contournant l'aérogare par son extrémité
    const aC=a0-span/2-130, via=t.n==='T4'? [fromRw(r,aC,ax),fromRw(r,aC,gx)] : null;
    for(let k=0;k<n;k++){ const off=t.n==='T1'? ((k%2)?1:-1)*Math.ceil(k/2)*85 : (k-(n-1)/2)*85;
      const p=fromRw(r,t.a+off,ax), g={lat:p.lat, lon:p.lon, hdg, t:t.n}; if(via) g.via=via; out.push(g); } }
  _gates[code]={key,g:out}; return out; }

/* ---------- deuxième piste : parallèle, à 1 050 m, du côté opposé à l'aérogare ---------- */
{ const _rw=runwaysOf; runwaysOf=function(code){ const out=_rw(code); const a=AP(code); if(!a||!a.rw2||out._xp||!out.length) return out;
  out._xp=true;
  const main=out.reduce((x,y)=>y.len>x.len?y:x,out[0]), ap=apronOf(code), side=(ap&&ap.rw===main?-ap.side:-1);
  const id=String(main.id||'').replace(/\D/g,'')||'09', opp=out.find(r=>r.thr===main.end)||null, oid=opp?String(opp.id||'').replace(/\D/g,''):'27';
  const nX=Math.max(1,(a.rwN||0)+((a.xp||0)>=3?1:0));   /* nombre de pistes ajoutées : deuxième piste (étape 3) + pistes supplémentaires */
  for(let k=1;k<=Math.min(5,nX);k++){ const off=side*1050*k, p1=fromRw(main,0,off), p2=fromRw(main,main.len,off), suf=k===1?'':String(k);
    out.push({id:id+(side>0?'R':'L')+suf, hdg:main.hdg, thr:p1, end:p2, len:main.len, wid:main.wid||45, hard:true, xp:true, xk:k},
             {id:oid+(side>0?'L':'R')+suf, hdg:(main.hdg+180)%360, thr:p2, end:p1, len:main.len, wid:main.wid||45, hard:true, xp:true, xk:k}); }
  out._xp=true; return out; }; }
// pistes spécialisées : les arrivées se posent sur la nouvelle piste, les départs gardent l'ancienne
let _xpCall=-1, _xpLeg=null;
{ const _lp=legPath; legPath=function(leg,m){ _xpCall=0; _xpLeg=leg; try{ return _lp(leg,m); } finally{ _xpCall=-1; _xpLeg=null; } }; }
// identité d'un vol pour répartir les arrivées sur les pistes ajoutées (la même partout : carte, 3D, aérogare)
function xpLegKey(leg){ return leg?((leg.ownerCode||'')+'|'+(leg.seed!=null?'s'+leg.seed:'d'+Math.round((leg.dep||0)/60000))):''; }
function xpNx(code){ const a=AP(code); return a&&a.rw2?Math.max(1,(a.rwN||0)+((a.xp||0)>=3?1:0)):0; }
// pistes : n° 0 = piste d'origine, 1, 2, 3… = pistes ajoutées. Les paires (0, 2, 4…) servent aux décollages, les impaires (1, 3…) aux atterrissages : 4 pistes = 2 + 2
const xpDepN=code=>{ const T=1+xpNx(code); return T<2?1:Math.ceil(T/2); }, xpArrN=code=>{ const T=1+xpNx(code); return T<2?1:Math.floor(T/2); };
function xpArrIdx(code,key){ const n=xpArrN(code); return n>1?hashStr(code+'|'+key)%n:0; }
function xpDepIdx(code,key){ const n=xpDepN(code); return n>1?hashStr(code+'|d|'+key)%n:0; }
{ const _br=bestRunway; bestRunway=function(code,course,m){ const role=_xpCall>=0?(_xpCall++===0?'dep':'arr'):null; const a=AP(code);
  if(!a||!a.rw2) return _br(code,course,m);
  const all=runwaysOf(code), real=all.filter(r=>!r.xp), virt=all.filter(r=>r.xp);
  const pickIn=list=>list.slice().sort((x,y)=>angDiff(x.hdg,course)-angDiff(y.hdg,course))[0];
  if(virt.length&&role){ const b=pickIn(all), same=all.filter(r=>angDiff(r.hdg,b.hdg)<20), k=r=>r.xp?(r.xk||1):0;   /* pistes de même sens, rangées par numéro */
    if(role==='arr'){ const L=same.filter(r=>k(r)%2===1).sort((x,y)=>k(x)-k(y)); if(L.length) return L[Math.min(L.length-1,xpArrIdx(code,xpLegKey(_xpLeg)))]; }
    else { const L=same.filter(r=>k(r)%2===0).sort((x,y)=>k(x)-k(y)); if(L.length) return L[Math.min(L.length-1,xpDepIdx(code,xpLegKey(_xpLeg)))]; } }   /* chaque vol sur l'une des pistes : toutes servent */
  return pickIn(real)||_br(code,course,m); }; }

/* ---------- interface : où agrandir ---------- */
function xpTabHtml(){
  const ccs=xpHubCountries(); if(!ccs.size&&!(S.myAp||[]).length&&!Object.keys(S.ownedAp||{}).length) return '';
  const own=new Set([...(S.myAp||[]).map(m=>m.code),...Object.keys(S.ownedAp||{})].filter(c=>AP(c))), list=[...own,...AIRPORT_CODES.filter(c=>!own.has(c)&&ccs.has(AP(c).cc)&&AP(c).cls>=2).sort((x,y)=>(S.hubs.includes(y)-S.hubs.includes(x))||(AP(y).traffic-AP(x).traffic)).slice(0,12)];
  return `<h3>🏗️ Agrandir les aéroports de vos pays</h3><div class="small mut">Dans les pays où vous avez un hub, vous pouvez agrandir les aéroports en ${XPN} étapes (jusqu’à 4 terminaux). Touchez un aéroport pour lancer le chantier.</div>
    ${list.map(c=>{ const a=AP(c), lv=a.xp||0, pr=(S.projects||[]).find(p=>p.code===c&&p.type.startsWith('xp')), nx=XP_STEPS[lv];
      return `<div class="card row" data-act="openAp" data-c="${c}" style="cursor:pointer"><div class="grow"><b>${esc(a.city)}</b> <span class="mut">${c}${S.hubs.includes(c)?' · 🏢 hub':''}</span><br>
        <span class="small">${'▰'.repeat(lv)}${'▱'.repeat(XPN-lv)} étape ${lv}/${XPN} · ${a.traffic>=1?a.traffic.toFixed(1)+' M':Math.round(a.traffic*1000)+' k'} voyageurs/an${a.rw2?' · '+(1+Math.max(1,(a.rwN||0)+((a.xp||0)>=3?1:0)))+' pistes':''}${own.has(c)?' · ✅ à vous':''}</span><br>
        <span class="small ${pr?'warnt':'mut'}">${pr?`🏗️ Chantier en cours : ${XP_STEPS[+pr.type.slice(2)-1].name}, fin le ${fmtDate(pr.until)}`:nx?`Prochaine étape : ${nx.icon} ${nx.name} · ${fmtMoney(UPGRADES[nx.k].cost(a))} · immédiat`:'✅ Aéroport complètement agrandi'}</span></div></div>`; }).join('')}`;
}

function registerXpActions(){
  MODALS.xp=()=>showModal('🏗️ Agrandir mes aéroports', xpTabHtml()||'<p>Achetez d’abord un hub : vous pourrez agrandir les aéroports de ce pays.</p>', true);
  Object.assign(ACTIONS,{ xpOpen:()=>openM('xp') }); }

/* ---------- carte 2D : les nouveaux terminaux se dessinent sur la carte ---------- */
function xp2D(){ if(typeof drawRunways!=='function'||drawRunways._xp) return;
  const _dr=drawRunways; drawRunways=function(force){ const was=_rwDrawn; _dr(force); if(!_rwDrawn||_rwDrawn===was||!L_runways) return;
    const z=map.getZoom(); if(z<11) return; const b=map.getBounds().pad(0.4), c0=map.getCenter().lng, LL=p=>[p.lat,unwrapLon(p.lon,c0)];
    for(const code of AIRPORT_CODES){ const A=AP(code); if(!(A.xp>=1)||!b.contains([A.lat,unwrapLon(A.lon,c0)])) continue;
      for(const t of apTerminals(code)){ if(t.n!=='T1'){ const ax=t.x-t.s*72, ap=[fromRw(t.r,t.a-t.L/2-50,ax-t.s*60),fromRw(t.r,t.a+t.L/2+50,ax-t.s*60),fromRw(t.r,t.a+t.L/2+50,t.x),fromRw(t.r,t.a-t.L/2-50,t.x)];
          L.polygon(ap.map(LL),{stroke:false,fillColor:'#9ca3af',fillOpacity:0.7,interactive:false}).addTo(L_runways); }
        const d=t.s*40, pts=[fromRw(t.r,t.a-t.L/2,t.x),fromRw(t.r,t.a+t.L/2,t.x),fromRw(t.r,t.a+t.L/2,t.x+d),fromRw(t.r,t.a-t.L/2,t.x+d)];
        L.polygon(pts.map(LL),{color:'#ffd60a',weight:2,fillColor:'#e7e5e4',fillOpacity:0.85,interactive:false}).addTo(L_runways);
        const c=fromRw(t.r,t.a,t.x+d/2); L.marker(LL(c),{icon:L.divIcon({className:'rwy-label',html:`<span style="background:#111827cc;color:#ffd60a;padding:1px 4px;border-radius:4px;font-weight:700">${t.n}</span>`,iconSize:[30,16],iconAnchor:[15,8]}),interactive:false}).addTo(L_runways); } } };
  drawRunways._xp=true; }
{ const _rx=registerXpActions; registerXpActions=function(){ _rx(); try{ xp2D(); }catch(e){ console.warn(e); } }; }

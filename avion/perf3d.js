/* =========================================================
   Hakvision Empire — 🛟 3D toujours fluide (tous les modes, aussi Minimal)
   Mesure les images par seconde de la vue 3D. Si le téléphone n'arrive
   plus à suivre, on retire les décors dans cet ordre, sans fermer la 3D :
   1. trafic d'ambiance et aéroport vivant allégés, nuages réduits ;
   2. moins d'avions des autres compagnies, résolution un peu plus basse ;
   3. trafic d'ambiance et nuages coupés, aéroport en version simple.
   Si ça redevient fluide longtemps, le niveau redescend d'un cran.
   ========================================================= */
'use strict';
const P3={lvl:0, n:0, t0:0, low:0, good:0, raf:0, viewer:null};
function p3Apply(){
  const L=P3.lvl; window.SE_P3=L;
  try{ if(typeof TR!=='undefined'){ TR.cap=L>=3?0:L>=1?2:null; if(L>=3&&typeof trClear==='function') trClear(); } }catch(e){}
  try{ if(typeof CL!=='undefined'){ CL.cap=L>=3?0:L>=1?10:null; CL.at=null; } }catch(e){}
  try{ if(G&&G.viewer){ if(L<3&&P3.autoLite){ P3.autoLite=false; if(!GQ.mini) G.lite=false; } if(L>=2){ G.rivalCap=Math.min(G.rivalCap||99,L>=3?4:8); G.rivAt=0; const v=G.viewer, cur=v.resolutionScale||1; v.resolutionScale=Math.min(cur,Math.max(0.55*(G.resBase||1),cur*.86)); } if(L>=3&&!G.lite){ P3.autoLite=true; G.lite=true; if(G.apNear) G.apNear.lite=true; // conserver le terminal déjà visible jusqu’au changement de secteur
 } } }catch(e){}
}
function p3Frame(){
  P3.raf=0; if(typeof G==='undefined'||!G||!G.viewer||document.getElementById('globe').hidden){ P3.t0=0; return; }
  P3.raf=requestAnimationFrame(p3Frame);
  if(P3.viewer!==G.viewer){ P3.since=performance.now(); P3.viewer=G.viewer; P3.autoLite=false; P3.t0=0; P3.lvl=(typeof GQ!=='undefined'&&GQ.crashed)?2:0; P3.low=0; P3.up=0;   // la 3D a planté la fois d'avant : on repart allégé
    P3.good=0; p3Apply(); }
  if(document.hidden||G.viewer.useDefaultRenderLoop===false){ P3.t0=0; return; }
  const now=performance.now(); if(!P3.t0){ P3.t0=now; P3.startFrame=G.viewer.scene.frameState.frameNumber; return; }
  const el=now-P3.t0; if(el<3000) return; // Cesium peut plafonner à 30 i/s même sur un écran 120 Hz.
  const current=G.viewer.scene.frameState.frameNumber;
  const fps=(current-P3.startFrame)*1000/el;
  P3.t0=now; P3.startFrame=current;
  if(document.hidden||el>8000) return;
  const mob=typeof GQ!=='undefined'&&GQ.mob, need=mob?18:15;
  if(fps<need){ P3.good=0; if(++P3.low>=2&&P3.lvl<3){ P3.low=0; P3.lvl++; p3Apply(); if(typeof toast==='function') toast(`🛟 3D allégée pour rester fluide (${Math.round(fps)} images/s)`,'info'); try{ log3D('allègement '+P3.lvl,Math.round(fps)+' i/s'); }catch(e){} } }
  else { P3.low=0; if(fps<=26) P3.good=0; if(fps>26&&++P3.good>=20&&P3.lvl>0){ P3.good=0; P3.lvl--; p3Apply(); }
    // marge confortable : image plus nette, pas à pas (jamais au-delà de l'écran du téléphone)
    if(P3.lvl===0&&!GQ.mini&&fps>27&&!G.safe&&++P3.up>=3){ P3.up=0; try{ const V=G.viewer, sc=V.scene, max=G.resBase;
        if((V.resolutionScale||1)<max-0.01){ V.resolutionScale=Math.min(max,(V.resolutionScale||1)+0.08); P3.sharp=(P3.sharp||0)+1; }
        else if(sc.globe.maximumScreenSpaceError>1.5) sc.globe.maximumScreenSpaceError=Math.max(1.5,sc.globe.maximumScreenSpaceError-0.2); }catch(e){} }
    if(fps<=27) P3.up=0; }
}
function p3Hook(){ if(p3Hook.done) return; p3Hook.done=true;
  setInterval(()=>{ if(!P3.raf&&typeof G!=='undefined'&&G&&G.viewer&&!document.getElementById('globe').hidden) P3.raf=requestAnimationFrame(p3Frame); },1000); }
if(typeof window!=='undefined') window.addEventListener('load',()=>setTimeout(()=>{ try{ p3Hook(); }catch(e){ console.warn(e); } },0));

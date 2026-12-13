// Exécuter avec Node et Playwright. Aucune connexion externe requise.
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
(async()=>{
 const server=spawn('python3',['-m','http.server','8814','--bind','127.0.0.1'],{cwd:path.resolve(__dirname,'../..'),stdio:'ignore'});
 let b;
 try{
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({...devices['iPhone 13'],serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('dialog',d=>d.accept());
 await p.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8814/')?r.continue():r.abort());
 await p.goto('http://127.0.0.1:8814/avion/');
 await p.evaluate(()=>{UI.ng=null;newGameModal();UI.ng.hub='FIH';});
 await p.click('[data-act="ngGo"]');
 await p.waitForTimeout(1400);
 const id=await p.evaluate(()=>{
   ACTIONS.guideSkip?.(); closeModal(); S.cash+=1e9;
   const ac=addAircraft('A20N',{hub:'FIH'});
   for(let k=0;k<4;k++) S.pilots.push(makePilot(['A320']));
   const rt=openLine(['FIH','BZV']); rt.audit=true;
   ac.plan=[{routeId:rt.id,weekly:7}]; ac.readyAt=0;
   const before=JSON.stringify(rt);
   if(!lineModalHtml(rt).includes('Simuler un tarif')||before!==JSON.stringify(rt)) throw Error('Simulation des prix');
   dispatchRoute(ac,rt,1,S.time);
   const leg=ac.flight.legs[0], price=leg.soldPrices.y;
   ACTIONS.price({id:rt.id,k:'y',d:0.1});
   if(!price||leg.soldPrices.y!==price||rt.pm.y!==1.1) throw Error('Prix');
   return ac.id;
 });
 assert(await p.evaluate(async id=>{
   const [a,b]=await Promise.all([open3D(),open3D()]);
   if(!a||!b) return false;
   globeFollow(id); return true;
 },id));
 const ready=()=>p.waitForFunction(id=>G?.follow===id&&G.viewer.scene.frameState.frameNumber>=3&&document.querySelectorAll('#globe .cesium-widget canvas').length===1,id,{timeout:60000});
 await ready();
 console.log('Vol et tarifs OK');
 assert(await p.evaluate(async id=>{
   const viewer=G.viewer;
   close3D();
   if(viewer.useDefaultRenderLoop||!await open3D()||G.viewer!==viewer) return false;
   globeFollow(id);
   return true;
 },id));
 const lose=()=>p.evaluate(()=>{
   const c=G.viewer.scene.canvas;
   const gl=c.getContext('webgl2')||c.getContext('webgl');
   gl.getExtension('WEBGL_lose_context').loseContext();
 });
 await lose();
 await p.waitForFunction(()=>window._se3dLost>0);
 await ready();
 console.log('Relance après perte WebGL OK');
 await lose();
 await p.waitForFunction(()=>!G&&document.querySelector('#globe').hidden);
 assert(await p.evaluate(()=>!document.body.classList.contains('globe-follow')&&!document.body.classList.contains('globe-on')&&S.fleet.length>0));
 assert.deepEqual(errors,[]);
 console.log('Retour en 2D et partie conservée OK');
 } finally {server.kill();await b?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

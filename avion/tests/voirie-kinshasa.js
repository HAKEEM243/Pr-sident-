// Exécuter avec Node et Playwright. Aucune connexion externe requise.
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
(async()=>{
 const server=spawn('python3',['-m','http.server','8816','--bind','127.0.0.1'],{cwd:path.resolve(__dirname,'../..'),stdio:'ignore'});
 let b;
 try{
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({...devices['iPhone 13'],serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.error(e)});
 p.on('dialog',d=>d.accept());
 await p.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8816/')?r.continue():r.abort());
 await p.goto('http://127.0.0.1:8816/avion/');
 await p.evaluate(()=>{UI.ng=null;newGameModal();UI.ng.hub='FIH';});
 await p.click('[data-act="ngGo"]');
 await p.waitForTimeout(1400);
 await p.evaluate(async()=>{
   ACTIONS.guideSkip?.();closeModal();
   TERRAIN.on=false;
   await open3D();
   globeFollow(null);
   G.viewer.camera.lookAt(Cesium.Cartesian3.fromDegrees(15.31408,-4.30189,20),new Cesium.HeadingPitchRange(.55,-.52,248));
   rdTick();
   await KIN_VOIRIE.loading;
   rdTick();
 });
 await p.waitForFunction(()=>KIN_VOIRIE.active&&KIN_VOIRIE.cars.some(m=>m.e.show)&&KIN_VOIRIE.walkers.some(m=>m.e.show),null,{timeout:60000});
 const state=await p.evaluate(()=>{
   const k=KIN_VOIRIE,car=k.cars.find(m=>m.p?.len>90&&m.speed>0);
   const from=car?.d;
   kinAnimate(.05,performance.now());
   const visible=k.cars.filter(m=>m.e.show).length;
   const walkers=k.walkers.filter(m=>m.e.show).length;
   const advanced=from!==car?.d;
   const Gombe={lat:-4.30189,lon:15.31408};
   const active=k.layer.show;
   kinTraffic({lat:48.82,lon:2.33},300);
   const hidden=!k.layer.show&&k.walkers.every(m=>!m.e.show)&&k.cars.every(m=>!m.e.show);
   kinTraffic(Gombe,120);
   const restored=k.layer.show;
   return {visible,walkers,active,hidden,restored,advanced};
 });
 console.log(state);
 assert(state.active&&state.hidden&&state.restored&&state.advanced);
 assert.deepEqual(errors,[]);
 } finally {server.kill();await b?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

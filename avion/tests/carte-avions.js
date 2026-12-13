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
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('dialog',d=>d.accept());
 await p.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8816/')?r.continue():r.abort());
 await p.goto('http://127.0.0.1:8816/avion/');
 await p.evaluate(()=>{UI.ng=null;newGameModal();UI.ng.hub='FIH';});
 await p.click('[data-act="ngGo"]');
 await p.waitForTimeout(1400);
 await p.evaluate(()=>{
   ACTIONS.guideSkip?.();closeModal();S.paused=true;
   map.stop();map.setView([AP('FIH').lat,AP('FIH').lon],16,{animate:false});
   for(const id of ['A388','AT76','CRJ9','A20N','B738','B744']) addAircraft(id,{hub:'FIH'});
   updatePlanes();
 });
 const result=await p.evaluate(async()=>{
   const models=['AT76','CRJ9','A20N','B738','B744','A388'];
   const parked=[...parkedMarkers.values()].map(m=>m.getElement()?.querySelector('svg')?.dataset.model);
   const html=()=>[...parkedMarkers.values()].find(m=>m._ac?.model==='A388'||m.getElement()?.querySelector('[data-model="A388"]')).getElement().innerHTML;
   const initial=html();
   S.livery={body:'#122442',stripe:'#ffce07',tail:'#ec1446',engine:'#2eb991',style:'double'};
   updatePlanes();
   const changed=html();
   const sprites=models.map(id=>({model:getModel(id),R:ghostAirline('ET')}));
   sprites.push({model:getModel('A388'),R:ghostAirline('EK')});
   const ac=addAircraft('A20N',{hub:'FIH'});
   for(let i=0;i<4;i++) S.pilots.push(makePilot(['A320']));
   const rt=openLine(['FIH','BZV']);
   ac.readyAt=0;
   dispatchRoute(ac,rt,1,S.time);
   updatePlanes();
   const flight=planeMarkers.get(ac.id)?.getElement()?.querySelector('svg');
   const flying=flight?.dataset.model==='A20N'&&flight.outerHTML.includes('#ec1446');
   const until=performance.now()+4000;
   while(sprites.some(e=>!rivalSprite(e))&&performance.now()<until) await new Promise(resolve=>setTimeout(resolve,30));
   const pixels=sprites.map(e=>rivalSprite(e).toDataURL());
   const route={a:'FIH',b:'ADD',c:'ET',freq:1,model:'B738'};
   const assigned=rivalSched(route).m.id;
   const color=airlineColor('ET');
   return {flying,parked:models.every(id=>parked.includes(id)),changed:initial!==changed&&changed.includes('#ec1446')&&changed.includes('#2eb991'),
     sprites:new Set(pixels).size,assigned,colors:mapIconSVG(getModel('B738'),color,32,32).includes(color)};
 });
 console.log(result);
 assert.deepEqual(result,{flying:true,parked:true,changed:true,sprites:7,assigned:'B738',colors:true});
 assert.deepEqual(errors,[]);
 }finally{server.kill();await b?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

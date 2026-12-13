// Exécuter avec Node et Playwright. Aucune connexion externe requise.
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
(async()=>{
 const server=spawn('python3',['-m','http.server','8815','--bind','127.0.0.1'],{cwd:path.resolve(__dirname,'../..'),stdio:'ignore'});
 let b;
 try{
 b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
 const p=await b.newPage({...devices['iPhone 13'],serviceWorkers:'allow',reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('dialog',d=>d.accept());
 await p.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8815/')?r.continue():r.abort());
 await p.goto('http://127.0.0.1:8815/avion/');
 await p.evaluate(()=>{UI.ng=null;newGameModal();UI.ng.hub='FIH';});
 await p.click('[data-act="ngGo"]');
 await p.waitForTimeout(1400);
 await p.evaluate(()=>{ACTIONS.guideSkip?.();closeModal();});
await p.evaluate(async()=>{
 await navigator.serviceWorker.ready;
 await save();
 window.visits=0;
 const prev=animateRivals; animateRivals=(...a)=>{visits++;return prev(...a)};
 document.body.classList.add('globe-on');
});
await p.waitForTimeout(5400);

assert(await p.evaluate(()=>!visits&&!OFF.busy&&UI.modal!=='whatsnew'));
await p.evaluate(()=>document.body.classList.remove('globe-on'));
await p.waitForFunction(()=>visits>0);
const quota=await p.evaluate(async()=>{
 const prev=Storage.prototype.setItem, last=localStorage.getItem(SAVE_KEY);
 Storage.prototype.setItem=function(k,v){if(k===SAVE_KEY)throw new DOMException('Full','QuotaExceededError');return prev.call(this,k,v)};
 const old=svPut;
 try{
  svPut=()=>Promise.reject(new Error('Full'));
  const failed=await save();
  svPut=old;
  S.company.name="Essai restauration";
  const fallback=await save();
  return [failed,fallback,!!last&&localStorage.getItem(SAVE_KEY)===last];
 }finally{Storage.prototype.setItem=prev;svPut=old}
});
assert.deepEqual(quota,[false,true,true]);
await p.evaluate(()=>{window._svNoUnloadSave=true;});
await p.reload();
await p.waitForFunction(()=>booted&&S?.company.name==='Essai restauration');
console.log('OK stockage saturé, reprise IndexedDB, rafraîchissement carte, téléchargement au lancement');
// Deux heures réelles à vitesse standard représentent cinq jours.
const savedTime=await p.evaluate(async()=>{
 S.speed='standard'; S.paused=false;
 S.lastReal=Date.now()-2*3600000;
 const txt=JSON.stringify(S);
 localStorage.setItem(SAVE_KEY,txt);
 await svPut('main',{txt,meta:svMeta(S)});
 window._svNoUnloadSave=true;
 return S.time;
});
await p.addInitScript(()=>localStorage.removeItem('se-lr'));
await p.reload();
await p.waitForSelector('#resume-flight');
await p.reload();
await p.click('#resume-flight button:first-of-type');
assert(await p.evaluate(t=>!UI.catching && S.time-t<HOUR,savedTime));
await p.evaluate(()=>resumeOnLaunch({total:7*HOUR,left:7*HOUR,real:420000,
 before:{time:S.time,cash:S.cash,flights:S.stats.flights,pax:S.stats.pax,rev:0,cost:0}}));
await p.click('#resume-flight button:last-of-type');
await p.waitForFunction(()=>!UI.catching);
assert(await p.evaluate(t=>S.time-t>=7*HOUR,savedTime));
console.log('OK reprise directe et simulation');
assert.deepEqual(errors,[]);
 }finally{server.kill();await b?.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

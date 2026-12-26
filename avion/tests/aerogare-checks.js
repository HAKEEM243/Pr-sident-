#!/usr/bin/env node
/* =========================================================
   Hakvision Empire — contrôles automatiques avant chaque mise en ligne
   Lancer :  node avion/tests/aerogare-checks.js
   (Playwright + Chromium nécessaires ; le serveur local est démarré tout seul)
   Chaque contrôle doit afficher ✅ ; un seul ❌ = on ne met pas en ligne.
   ========================================================= */
'use strict';
const http=require('http'), fs=require('fs'), path=require('path'), {execFileSync}=require('child_process');
const ROOT=path.resolve(__dirname,'..','..'), APP=path.join(ROOT,'avion'), PORT=8799;
let fails=0; const ok=(c,lab,extra)=>{ console.log((c?'✅ ':'❌ ')+lab+(extra?' — '+extra:'')); if(!c) fails++; };

// 1. syntaxe de tous les fichiers du jeu
const files=fs.readdirSync(APP).filter(f=>f.endsWith('.js'));
let bad=[]; for(const f of files){ try{ execFileSync(process.execPath,['--check',path.join(APP,f)],{stdio:'pipe'}); }catch(e){ bad.push(f); } }
ok(!bad.length,'Syntaxe des '+files.length+' fichiers',bad.join(', '));

// 2. serveur local
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{ const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0])); if(!p.startsWith(ROOT)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){ r.writeHead(404); return r.end(); } r.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'}); fs.createReadStream(p).pipe(r); }).listen(PORT);

(async()=>{ let b;
  try{ const {chromium,devices}=require('playwright'); const exe=process.env.CHROMIUM_PATH||'/opt/pw-browsers/chromium';
    b=await chromium.launch(fs.existsSync(exe)?{executablePath:exe}:{});
    const ctx=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'}), p=await ctx.newPage(), errs=[];
    p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
    await ctx.route('**/*',r=>r.request().url().startsWith('http://localhost')?r.continue():r.abort());
    await p.goto(`http://localhost:${PORT}/avion/index.html`); await p.waitForTimeout(1500);
    await p.evaluate(()=>{ UI.ng=null; newGameModal(); UI.ng.hub='FIH'; }); await p.click('[data-act="ngGo"]'); await p.waitForTimeout(1500);
    await p.evaluate(()=>{ try{ ACTIONS.guideSkip&&ACTIONS.guideSkip(); }catch(e){} window.maybeShowDecision=()=>{}; S.cash+=1e9; try{ closeModal(); }catch(e){} });
    const id=await p.evaluate(()=>{ const ac=addAircraft('A20N',{hub:'FIH'}); for(let k=0;k<4;k++) S.pilots.push(makePilot(['A320'])); const rt=openLine(['FIH','BZV']); S.fleet.forEach(a=>a.plan=[]); ac.readyAt=0; dispatchRoute(ac,rt,1,S.time); return ac.id; });

    // 3. aérogares : passagers visibles au départ et à l'arrivée, nombre de vols conforme
    const ap=await p.evaluate(async()=>{ const o=[]; for(const c of ['FIH','BZV','ADD','CDG','NBO']){ TM.code=null; tmOpen(c); const deadline=performance.now()+6000;
      while(!TM.L||TM.loading||!TM.pts?.length){
        if(performance.now()>deadline) throw Error('Aérogare non prête après 6 s à '+c);
        await new Promise(r=>setTimeout(r,50));
      }
      const pp=TM.ppl||[]; o.push({c,dep:pp.filter(x=>x.dep===1).length,arr:pp.filter(x=>x.dep===0).length,vis:(TM.pts||[]).length,nd:TM.F.deps.length,na:TM.F.arrs.length}); tmClose(); } return o; });
    for(const a of ap) ok(a.vis>50&&a.dep>0&&a.nd<=(a.c==='FIH'?32:16)&&a.na<=(a.c==='FIH'?48:8),'Aérogare '+a.c+' : passagers visibles',`${a.vis} visibles, ${a.dep} départ, ${a.arr} arrivée, ${a.nd}/${a.na} vols`);

    // 4. règles : étrangers à la police, personne vers une porte fermée
    const r=await p.evaluate(()=>{ S.time=S.time; TM.code='FIH'; TM.cache={}; TM.built=0; tmBuild(); let fd=0,fp=0,late=0,n=0;
      for(const q of TM.ppl){ if(!q.f||!q.row) continue; const D=q.f.D; if(q.dep===1){ n++; if(!D.intl&&q.row.nat!==D.A.cc&&!q.K.some(k=>/vol manqué|raté son vol|trop tard|voyage refusé/.test(k.st))){ fd++; if(q.K.some(k=>/police/.test(k.st))) fp++; } if(q.K.some(k=>k.t>D.gate.close+1000&&/porte |embarquement|passerelle/.test(k.st)&&!/fermée|pas présenté/.test(k.st))) late++; } }
      return {n,fd,fp,late}; });
    ok(r.fd===r.fp,'Étrangers des vols nationaux contrôlés par la police',`${r.fp}/${r.fd}`); ok(r.late===0,'Aucun passager vers une porte fermée',`${r.late} sur ${r.n}`);

    // 4 bis. chaque vol reçoit sa porte avant l'ouverture de son embarquement
    const gt=await p.evaluate(()=>{ const T0=S.time; let n=0,bad=0; for(const code of ['FIH','ADD']) for(let t=T0;t<T0+6*HOUR;t+=20*MIN){ S.time=t; TM.code=code; TM.cache={}; const F=tmFlights(code); for(const f of F.later||[]){ n++; if(t>=f.D.gate.open-MIN) bad++; } } S.time=T0; return {n,bad}; });
    ok(gt.bad===0,'Chaque vol a sa porte avant l’embarquement',`${gt.bad} vol(s) sans porte à l’embarquement sur ${gt.n} vols en attente`);

    // 4 ter. chaque passager passe par les comptoirs de SA compagnie (jamais à travers la file d'une autre)
    const ck=await p.evaluate(()=>{ TM.code='FIH'; TM.cache={}; TM.built=0; tmBuild(); let n=0,bad=0;
      for(const q of TM.ppl){ if(q.dep!==1||!q.f) continue; const g=TM.L.deps.find(d=>d.f===q.f)||(TM.L.later||[]).find(d=>d.f===q.f); if(!g||g.cx0==null||q.K.some(k=>/enregistrement prioritaire|enregistrement VIP/.test(k.st))) continue; n++; const K=q.K, tEnd=(K.find(k=>/sûreté|coupe-file/.test(k.st))||K[K.length-1]).t;
        for(let t=K[0].t;t<tEnd;t+=20000){ const z=tmAt(K,t); if(z&&z.y>1026&&z.y<1154&&z.x<612&&(z.x<g.cx0-6||z.x>g.cx1+6)){ bad++; break; } } }
      return {n,bad}; });
    ok(ck.bad===0,'Chaque passager passe par les comptoirs de SA compagnie',`${ck.bad} passager(s) traversent la file d’une autre compagnie sur ${ck.n}`);

    // 5. vos avions : l'aérogare montre ce que montre la 3D (départ et arrivée, avec retards)
    const c3=await p.evaluate(id=>{ const ac=S.fleet.find(a=>a.id===id), l=ac.flight.legs[0], T0=S.time; l.hOut=15*MIN; l.hIn=20*MIN; l.ga=6*MIN; const ARR=l.dep+legProf(l,modelOf(ac)).total; let bad=0,n=0,done=false; S.tmRecent=S.tmRecent||[];
      for(const code of ['FIH','BZV']) for(let t=T0-30*MIN;t<T0+5*HOUR;t+=10*MIN){ S.time=t; if(code==='BZV'&&!done&&t>=ARR){ done=true; S.tmRecent.push({acId:ac.id,reg:ac.reg,model:modelOf(ac).name,fn:S.company.code+flightNumber(ac),leg:{from:l.from,to:l.to,dep:l.dep,pax:l.pax,dist:l.dist},t:ARR}); ac.status='idle'; ac.loc='BZV'; }
        TM.code=code; TM.cache={}; TM.built=0; TM.th=null; tmBuild(); const fl=ac.flight, lg=fl.legs[fl.li]; let g3=false, tol=false; if(ac.status==='flight'){ const st=flightState(ac,t); if(lg.from===code&&(t<lg.dep||(st&&st.phase<=1))) g3=true; if(lg.to===code&&st&&st.phase>=8) g3=true; if(st&&((lg.from===code&&st.phase>=2&&st.phase<=3)||(lg.to===code&&st.phase>=6&&st.phase<=7))) tol=true; } else g3=ac.loc===code;   /* décollage et atterrissage visibles sur la piste de l'aérogare */
        let tm=false; for(const d of [...TM.L.deps,...(TM.L.taxi||[])]) if(d.f.acId===id&&tmDepPlane(d,t)) tm=true; for(const a of TM.L.arrs) if(a.f.acId===id&&tmArrPlane(a,t)) tm=true; if((TM.F.parked||[]).some(x=>x.a.id===id)) tm=true; n++; if(g3!==tm&&!(tol&&tm)) bad++; }
      S.time=T0; ac.status='flight'; return {n,bad}; },id);
    ok(c3.bad===0,'Vos avions : aérogare = 3D (avec attente, circuit d’attente, remise de gaz)',`${c3.bad} écart(s) sur ${c3.n}`);

    // 6. autres compagnies : heures identiques à la carte et à la 3D (rivalPos)
    const rv=await p.evaluate(()=>{ const code='FIH', L=[], seen=new Set(); for(const bb of AP_ROUTES[code]||[]) for(const c of carriersOn(code,bb)){ const k=c+pairKey(code,bb); if(seen.has(k)) continue; seen.add(k); L.push([ghostAirline(c),ghostRouteOf(c,code,bb)]); }
      const _b=atcRivalBlocked; atcRivalBlocked=()=>false; let n=0,bad=0;
      for(const [R,r] of L.slice(0,25)){ const K=rivalSched(r); if(!K) continue; for(let i=0;i<K.nP;i++) for(const dir of ['AB','BA']) for(let cyc=Math.floor((S.time-K.anchors[i])/K.P), e=cyc+3; cyc<e; cyc++){ const f=rivFlight(R,r,i,dir,cyc); if(!f) continue; n++; const q=t=>rivalPos(r,i,t);
        if(q(f.P-MIN)) bad++; const a=q(f.P+MIN); if(!(a&&a.ph<=1)) bad++; if(f.tko){ const c=q(f.tko+20000); if(!(c&&c.ph===2)) bad++; } if(f.td){ const c=q(f.td+20000); if(!(c&&c.ph===8)) bad++; } if(q(f.arr+MIN)) bad++; } }
      atcRivalBlocked=_b; return {n,bad}; });
    ok(rv.bad===0,'Autres compagnies : heures identiques carte / 3D / aérogare',`${rv.bad} écart(s) sur ${rv.n} vols`);

    // 6 bis. avions des autres compagnies : ceux de l'aérogare sont ceux de la 3D (garés à leur porte ou en train de rouler), et inversement
    const r3=await p.evaluate(()=>{ const code='FIH', T0=S.time, A=AP(code); let n=0,bad=0,miss=0;
      for(let t=T0;t<T0+12*HOUR;t+=10*MIN){ S.time=t; TM.code=code; TM.cache={}; TM.built=0; tmBuild(); const sh=rivPresentShown(code,t), pres=new Set(sh.map(x=>x.reg)), mov=new Set();
        for(const [R,r] of rivRoutesAt(code)){ const K=rivalSched(r); if(!K) continue; for(let i=0;i<K.nP;i++){ const q=rivalPos(r,i,t); if(q&&q.gnd&&gcDist(q.p,A)<12) mov.add(rivReg(R,r,i)); } }
        const stand=new Set(), onRw=q=>q&&!(TM.L.rwyDs||[TM.L.rwyY]).includes(q.y)&&!(TM.L.rwyAs||[TM.L.rwyA]).includes(q.y); for(const d of [...TM.L.deps,...(TM.L.taxi||[])]) if(d.f.riv&&d.f.reg&&onRw(tmDepVis(d,t))) stand.add(d.f.reg);   /* tel que dessiné */ for(const a of TM.L.arrs) if(a.f.riv&&a.f.reg&&onRw(tmArrPlane(a,t))) stand.add(a.f.reg);   /* sur la piste (décollage, atterrissage) : vérifié à part */
        for(const r of stand){ n++; if(!pres.has(r)&&!mov.has(r)) bad++; }
        const per=TM.L.parkPer||1, rem=sh.filter(x=>!stand.has(x.reg)).length+(TM.F.parked||[]).length; if(rem>Math.min(8,TM.L.parkRows||0)*per) miss++; }
      S.time=T0; return {n,bad,miss}; });
    ok(r3.bad===0&&r3.miss===0,'Autres compagnies : mêmes avions garés dans l’aérogare et en 3D',`${r3.bad} avion(s) de l’aérogare absents en 3D sur ${r3.n} ; ${r3.miss} débordement(s) des postes éloignés`);

    // 6 ter. horaires : aucun vol ne décolle ni n'atterrit dans un aéroport fermé (autres compagnies et vos vols) ; heure d'été correcte
    const hz=await p.evaluate(()=>{ let n=0,bad=0; const seen=new Set();
      for(const code of ['MJM','KGA','FRA']) for(const [R,r] of rivRoutesAt(code)){ const k=(r.c||R.code)+r.a+r.b; if(seen.has(k)) continue; seen.add(k); const K=rivalSched(r); if(!K) continue;
        for(let i=0;i<K.nP;i++){ const c0=Math.floor((S.time-K.anchors[i])/K.P); for(let c=c0;c<c0+3;c++) for(const dir of ['AB','BA']){ const f=rivFlight(R,r,i,dir,c); if(!f||f.ops===false) continue; n++; if(!apOpenAt(f.from,f.P0)||!apOpenAt(f.to,f.arr-(f.late||0)*MIN)) bad++; } } }
      const mid=(MODELS.find(m=>m.fam==='TURBO')||{}).id, ac=addAircraft(mid,{hub:'FIH'}); for(let k=0;k<3;k++) S.pilots.push(makePilot([modelOf(ac).fam])); S.staff.pnc=(S.staff.pnc||0)+60;
      const rt=openLine(['FIH','MJM']); ac.readyAt=0; const t=S.time+(((22-ahLocalHour('FIH',S.time))+24)%24)*HOUR; dispatchRoute(ac,rt,1,t); const l=ac.flight&&ac.flight.legs[0], own=!!l&&apOpenAt('MJM',l.dep+legProf(l,modelOf(ac)).total)&&apOpenAt('FIH',l.dep);
      const dst=tzAt('CDG',Date.UTC(2026,0,15))===1&&tzAt('CDG',Date.UTC(2026,6,15))===2&&tzAt('FIH',Date.UTC(2026,6,15))===1;
      return {n,bad,own,dst}; });
    ok(hz.bad===0&&hz.own&&hz.dst,'Horaires : aucun vol dans un aéroport fermé, heure d’été correcte',`${hz.bad} vol(s) concurrents aux heures fermées sur ${hz.n} ; votre vol de nuit reporté : ${hz.own} ; heure d’été : ${hz.dst}`);

    // 6 quater. réalités : mouvement présidentiel (aucun décollage ni atterrissage pendant la fermeture), pénurie de kérosène (vol annulé partout), affluence, correspondances
    const rz=await p.evaluate(()=>{ const o={vN:0,vBad:0,wins:0,over:0,fN:0,fBad:0,dem:false,own:false,tr:0,trBad:0,trA:0}; const T0=S.time, _b=atcRivalBlocked; atcRivalBlocked=()=>false;
      { const ws=new Set(); for(let h=0;h<12*24;h++){ const w=ahVip('FIH',T0+h*HOUR); if(w) ws.add(w.s); } o.wins=ws.size; }
      for(const [R,r] of rivRoutesAt('FIH').slice(0,30)){ const K=rivalSched(r); if(!K) continue; for(let i=0;i<K.nP;i++){ const c0=Math.floor((T0-K.anchors[i])/K.P); for(let c=c0;c<c0+Math.ceil(12*DAY/K.P);c++) for(const dir of ['AB','BA']){ const f=rivFlight(R,r,i,dir,c); if(!f||f.ops===false) continue;
        if(f.late>56) o.over++; if(f.tko&&f.from==='FIH'){ o.vN++; if(ahVipHit('FIH',f.tko,f.tko+MIN)) o.vBad++; } if(f.td&&f.to==='FIH'){ o.vN++; if(ahVipHit('FIH',f.td-90000,f.td)) o.vBad++; } } } }
      const seen=new Set(); for(const code of ['FKI','GOM','FBM','MJM','KGA','FKW']) for(const [R,r] of rivRoutesAt(code).slice(0,15)){ const K=rivalSched(r), k=(r.c||'')+r.a+r.b; if(!K||!K.fu||seen.has(k)) continue; seen.add(k);
        for(let i=0;i<K.nP;i++){ const c0=Math.floor((T0-K.anchors[i])/K.P); for(let c=c0;c<c0+Math.ceil(40*DAY/K.P);c++){ if(rivOps(K,r,i,c)||(K.cf&&!rivOpsAt(r,K,K.anchors[i],c))) continue; o.fN++; const f=rivFlight(R,r,i,'AB',c); if(f.ops!==false) o.fBad++; if(rivalPos(r,i,f.P+5*MIN)) o.fBad++; } } }
      atcRivalBlocked=_b;
      const D=(y,m,d,h)=>Date.UTC(y,m,d,h); o.dem=ahDemand('FIH','CDG',D(2026,2,13,8))>ahDemand('FIH','CDG',D(2026,2,10,8))&&ahDemand('FIH','CDG',D(2026,2,13,0))<ahDemand('FIH','CDG',D(2026,2,13,8))&&ahDemand('FIH','CDG',D(2026,11,18,8))>ahDemand('FIH','CDG',D(2026,2,13,8))&&ahDemand('FIH','JED',D(2026,4,20,8))>1.5;
      { let t=T0, w=null; for(let k=0;k<24*20&&!w;k++){ t+=HOUR; w=ahVip('FIH',t); } const ac=addAircraft('A20N',{hub:'FIH'}); for(let k=0;k<3;k++) S.pilots.push(makePilot([modelOf(ac).fam])); S.staff.pnc=(S.staff.pnc||0)+60; const rt=S.routes.find(x=>x.stops.join()==='FIH,BZV')||openLine(['FIH','BZV']); ac.readyAt=0; o.ownErr=dispatchRoute(ac,rt,1,w.s-12*MIN)||'';
        const m=modelOf(ac); o.own=!!(ac.flight&&ac.flight.legs.every(l=>{ const pr=legProf(l,m), s2=pr.segs.find(x=>x.ph===2), s7=pr.segs.find(x=>x.ph===7), s8=pr.segs.find(x=>x.ph===8); return !ahVipHit(l.from,l.dep+s2.t0,l.dep+s2.t1)&&!ahVipHit(l.to,l.dep+s7.t0,l.dep+s8.t0); })); }
      S.time=T0+(((11-ahLocalHour('ADD',T0))+24)%24)*HOUR; TM.code='ADD'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const ts=TM.L.poi.some(x=>x.k==='tsec');
      for(const q of TM.ppl){ if(q.staff||q.crew||q.lead) continue; const tr=q.K.some(k=>/correspondance/i.test(k.st)); if(!tr) continue; if(q.dep) o.tr++; else o.trA++;
        if(q.K.some(k=>/enregistr|à la sûreté|police|immigration|passeport|douane|tapis n°|taxi/i.test(k.st))) o.trBad++; const last=q.K[q.K.length-1].st; if(q.dep&&!/passerelle|banc|nouveau vol|ne s’est pas présenté|raté|affichage de sa porte/.test(last)) o.trBad++; if(!q.dep&&!/jetée|correspondance/.test(last)) o.trBad++; }
      o.ts=ts; S.time=T0; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; return o; });
    ok(rz.wins>0&&rz.vN>50&&rz.vBad===0&&rz.over===0,'Mouvement présidentiel : aucun avion ne décolle ni n’atterrit pistes fermées',`${rz.vBad} vol(s) pendant la fermeture sur ${rz.vN} ; ${rz.wins} fermeture(s) en 12 jours ; ${rz.over} retard(s) > 56 min`);
    ok(rz.fN>0&&rz.fBad===0,'Pénurie de kérosène : vol annulé = absent de la carte, de la 3D et de l’aérogare',`${rz.fBad} écart(s) sur ${rz.fN} annulation(s)`);
    ok(rz.own,'Vos vols : décalés pendant un mouvement présidentiel',`${rz.own} ${rz.ownErr||''}`);
    ok(rz.dem,'Affluence selon le jour, l’heure et la saison (vendredi, nuit, Noël, pèlerinage)',`${rz.dem}`);
    ok(rz.ts&&rz.tr>50&&rz.trA>10&&rz.trBad===0,'Correspondances (Addis-Abeba) : ni enregistrement, ni immigration, ni douane',`${rz.tr} au départ, ${rz.trA} à l’arrivée, ${rz.trBad} erreur(s)`);

    // 6 quinquies. N'Djili : chaque avion sur son poste de la 3D, jamais deux avions au même poste, bus de piste, tout le monde à bord avant le repoussage, coin des vols nationaux
    const nj=await p.evaluate(()=>{ window._ovInfo=(o,arr,T0)=>{ try{ const f=o.f, code='FIH'; if(!f.rr) return {fn:f.fn,own:1,x:Math.round(arr?o.door.x:o.stand.x)}; const t=arr?f.D.arr:f.D.P-MIN, rk=rgOwner(f.rr)+f.rr.a+f.rr.b, x=rgBlockX(code,t), en=[];
        for(let xx=x;xx>=x-2;xx--){ const Lb=rivGateBlock(code,xx,true).get(rk+'|'+f.ri); if(Lb) for(const v of Lb) if(Math.abs(v.s-t)<20*HOUR) en.push([xx-x,Math.round((v.s-T0)/MIN),Math.round((v.e-T0)/MIN),v.k]); }
        return {fn:f.fn,arr,t:Math.round((t-T0)/MIN),k:rivGateK(code,f.rr,f.ri,t),x:Math.round(arr?o.door.x:o.stand.x),en}; }catch(e){ return {err:e.message}; } }; const T0=S.time; let dg=null; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const L=TM.L; let late=0,n=0,bus=0,arrBus=0,mism=0,ov=0,pairs=0;
      for(const q of TM.ppl){ if(!q.f) continue; if(q.dep===0&&q.K.some(k=>k.bus)) arrBus++; if(q.dep!==1) continue; const last=q.K[q.K.length-1]; if(/escalier/.test(last.st)){ n++; if(last.t>q.f.D.P+1000) late++; } if(q.K.some(k=>k.bus)) bus++; }
      for(const d of L.deps){ const gp=ndjGate(d.f,'FIH',0); if(gp&&Math.abs(ndjX(gp)-d.stand.x)>1) mism++; } for(const a of L.arrs){ const gp=ndjGate(a.f,'FIH',1); if(gp&&Math.abs(ndjX(gp)-a.door.x)>1) mism++; }
      for(let t=T0;t<T0+3*HOUR;t+=10*MIN){ const P=[]; for(const d of L.deps){ const q=tmDepPlane(d,t); if(q&&q.at) P.push([d.stand.x,d.stand.y,d.f.reg,d,0]); } for(const a of L.arrs){ const q=tmArrPlane(a,t); if(q&&q.at) P.push([a.door.x,a.sy,a.f.reg,a,1]); }
        for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++){ pairs++; if(Math.abs(P[i][0]-P[j][0])<60&&P[i][1]===P[j][1]&&P[i][2]!==P[j][2]){ ov++; if(!dg) dg={dt:Math.round((t-T0)/MIN),A:_ovInfo(P[i][3],P[i][4],T0),B:_ovInfo(P[j][3],P[j][4],T0)}; } } }
      let gOv=0; { const code='FIH', x=Math.floor((T0+ahStd(code)*HOUR-12*HOUR)/DAY), M=rivGateBlock(code,x,true), byK=new Map(); for(const Lv of M.values()) for(const v of Lv) (byK.get(v.k)||byK.set(v.k,[]).get(v.k)).push(v); for(const [k,Lv] of byK) if(k<rivGateN(code)) for(let i=0;i<Lv.length;i++) for(let j=i+1;j<Lv.length;j++) if(Lv[i].s<Lv[j].e&&Lv[j].s<Lv[i].e) gOv++; }
      return {shape:L.shape,n,late,bus,arrBus,mism,ov,pairs,gOv,dom:L.ndDom||0,dg}; });
    ok(nj.shape==='ndjili'&&nj.n>100&&nj.late===0&&nj.bus>0&&nj.arrBus>0&&nj.mism===0&&nj.ov===0&&nj.gOv===0,'N’Djili : chaque avion à son poste de la 3D, jamais deux au même poste, bus de piste, à bord avant le repoussage',`${nj.mism} poste(s) différent(s) de la 3D ; ${nj.ov} chevauchement(s) sur ${nj.pairs} ; ${nj.gOv} double(s) attribution(s) ; ${nj.late} en retard sur ${nj.n} ; ${nj.bus}/${nj.arrBus} en bus ; ${nj.dom} vol(s) nationaux${nj.dg?' · '+JSON.stringify(nj.dg):''}`);

    // 6 sexies. aucun avion collé à un autre : aux postes et dans les raquettes d'attente (jamais en file serrée sur la voie de circulation)
    const cl=await p.evaluate(()=>{ const T0=S.time, o={};
      /* emprise réelle de l'avion dessiné : envergure 108 × longueur 104 (× échelle), nez au point donné ; chevauchement si les emprises se recouvrent (marge 15 %) */
      const box=(q,f,k)=>{ const sc=tmPSc(f), dx=-Math.sin(q.a||0), dy=Math.cos(q.a||0), cx=q.x-dx*52*sc, cy=q.y-dy*52*sc, hw=Math.abs(dy)*54*sc+Math.abs(dx)*52*sc, hh=Math.abs(dx)*54*sc+Math.abs(dy)*52*sc; return [cx,cy,f.reg,hw,hh,{fn:f.fn,k,riv:!!f.rr,ty:f.ty||f.m,hold:!!q.hold,x:Math.round(q.x),y:Math.round(q.y),a:+(q.a||0).toFixed(2)}]; }; let dg=null;
      const hit=(A,B)=>Math.abs(A[0]-B[0])<(A[3]+B[3])*0.85&&Math.abs(A[1]-B[1])<(A[4]+B[4])*0.85;
      for(const code of ['FIH','ADD','BZV','NBO','CDG','LTN']){ const fih=code==='FIH'; S.time=T0+((((fih?6:9)-ahLocalHour(code,T0))+24)%24)*HOUR; TM.code=code; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const L=TM.L, t0=S.time; let ov=0,n=0,hold=0;
        let lb=t0; for(let t=t0;t<t0+(fih?12:3)*HOUR;t+=5*MIN){   /* Kinshasa : 12 h (postes éloignés et raquettes d'attente pleins), aérogare recalculée toutes les 10 min comme dans le jeu */ if(fih&&t-lb>=10*MIN){ S.time=t; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); lb=t; } const L=TM.L; const P=[]; for(const d of [...L.deps,...(L.taxi||[])]){ const q=tmDepPlane(d,t); if(q&&(q.at||q.hold)){ P.push(box(q,d.f,L.deps.includes(d)?'dep':'taxi')); if(q.hold) hold++; } } for(const a of L.arrs){ const q=tmArrPlane(a,t); if(q&&q.at) P.push(box(q,a.f,'arr')); }
          for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++){ n++; if(P[i][2]!==P[j][2]&&hit(P[i],P[j])){ ov++; if(!dg) dg={code,dt:Math.round((t-T0)/MIN),A:P[i][5],B:P[j][5]}; } } }
        o[code]={ov,n,hold}; } o.dg=dg; S.time=T0; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; return o; });
    const cdg=cl.dg; delete cl.dg; ok(Object.values(cl).every(x=>x.ov===0)&&cl.FIH.n>50,'Aucun avion collé : postes, postes éloignés (85 m) et raquettes d’attente (6 aéroports, emprise réelle des avions, Kinshasa sur 12 h)',Object.entries(cl).map(([c,x])=>`${c} ${x.ov}/${x.n}`).join(' · ')+(cdg?' · '+JSON.stringify(cdg):''));

    // 6 septies. zoom : on peut toujours zoomer assez pour voir les gens en détail, même à Kinshasa (tarmac très large)
    const zm=await p.evaluate(async()=>{ const o={}; for(const c of ['FIH','ADD']){ TM.code=null; TM.th=null; tmOpen(c); await new Promise(r=>setTimeout(r,2500)); const w=TM.cv.clientWidth, h=TM.cv.clientHeight; for(let k=0;k<50;k++) tmZoomAt(1.25,w/2,h/2); o[c]=Math.round(3.3*TM.cam.s*10)/10; tmClose(); } return o; });
    ok(zm.FIH>=12&&zm.ADD>=12,'Zoom : les personnes assez grandes pour être bien vues (Kinshasa, Addis-Abeba)',`taille d’une personne au zoom maximal : Kinshasa ${zm.FIH} px, Addis-Abeba ${zm.ADD} px`);

    // 6 octies. vos avions : un poste unique chacun à Kinshasa, jamais pris par une autre compagnie ; décollages et atterrissages visibles sur la piste de l'aérogare
    const rw=await p.evaluate(()=>{ const T0=S.time, code='FIH'; for(let k=0;k<10;k++) addAircraft('A20N',{hub:'FIH'});
      const own=S.fleet.map(a=>{ const g=gateSlot(code,a); return g.lat.toFixed(6)+','+g.lon.toFixed(6); }), uniq=new Set(own).size===own.length, ownSet=new Set(own);
      let clash=0; { const x=Math.floor((T0+ahStd(code)*HOUR-12*HOUR)/DAY); for(const Lv of rivGateBlock(code,x,true).values()) for(const v of Lv){ const n=rivGateN(code), g=v.k<n?slotPt(code,v.k):rivRemotePt(code,v.k-n); if(ownSet.has(g.lat.toFixed(6)+','+g.lon.toFixed(6))) clash++; } }
      let land=0, tko=0; S.time=T0+(((9-ahLocalHour(code,T0))+24)%24)*HOUR; const t0=S.time;
      for(let t=t0;t<t0+3*HOUR;t+=5*MIN){ S.time=t; TM.code=code; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const L=TM.L; for(let t2=t;t2<t+5*MIN;t2+=15000){ for(const a of L.arrs){ const q=tmArrPlane(a,t2); if(q&&(L.rwyAs||[L.rwyA]).includes(q.y)) land++; } for(const d of [...L.deps,...(L.taxi||[])]){ const q=tmDepPlane(d,t2); if(q&&(L.rwyDs||[L.rwyY]).some(y=>Math.abs(q.y-y)<8)&&q.air>0) tko++; } } }
      const Lz=TM.L, rowsOk=Lz.parkTop!=null&&Lz.parkTop+30>Lz.rwyY+30&&Lz.rwyA<Lz.rwyY-60;
      S.time=T0; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; return {uniq,n:own.length,clash,land,tko,rowsOk}; });
    ok(rw.uniq&&rw.clash===0,'Vos avions : un poste unique chacun à Kinshasa, jamais pris par une autre compagnie',`${rw.n} avion(s), postes uniques : ${rw.uniq}, ${rw.clash} poste(s) pris par une autre compagnie`);
    ok(rw.land>0&&rw.tko>0&&rw.rowsOk,'Décollages et atterrissages visibles (deux pistes), aucun avion garé sur une piste',`${rw.land} position(s) d’atterrissage, ${rw.tko} position(s) en vol au décollage en 3 h`);

    // 6 nonies. voyage demandé du passager vedette (Kinshasa → Paris le 11 octobre 2026), avion présidentiel (poste réservé, décollage ou atterrissage, rien par-dessus), pensées cohérentes
    const vp=await p.evaluate(()=>{ const T0=S.time, o={}; const sn=tmStarNext()||[]; S.time=Date.UTC(2026,9,10,12); const ex=tmStarExtra(); o.trip=false; o.inTerm=false;
      if(ex.length){ const m=/(\d+)(AB|BA)(-?\d+)$/.exec(ex[0]), [R,r]=tmStarRoute(), f=rivFlight(R,r,+m[1],m[2],+m[3]), loc=new Date(f.P+tzAt('FIH',f.P)*HOUR); o.trip=f.from==='FIH'&&f.to==='CDG'&&loc.getUTCDate()===11&&loc.getUTCMonth()===9&&loc.getUTCHours()>=8;
        S.time=f.P-70*MIN; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const st=TM.ppl.find(q=>q.row&&q.row.star); o.inTerm=!!st&&st.f.D.B.code==='CDG'; }
      let t=Date.UTC(2026,9,10,6), w=null; for(let k=0;k<24*30&&!w;k++){ t+=HOUR; w=ahVip('FIH',t); } o.pres=false; o.presOv=0; o.presRw=0;
      if(w){ S.time=w.s-30*MIN; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const L=TM.L; let parked=0; for(let tt=w.s-30*MIN;tt<w.s+40*MIN;tt+=15000){ const q=tmPres(tt); if(!q) continue; if(q.at){ parked++; for(const d of L.deps){ const z=tmDepPlane(d,tt); if(z&&z.at&&Math.abs(z.x-q.x)<60&&Math.abs(z.y-q.y)<40) o.presOv++; } for(const a of L.arrs){ const z=tmArrPlane(a,tt); if(z&&z.at&&Math.abs(z.x-q.x)<60&&Math.abs(z.y-q.y)<40) o.presOv++; } } if(q.y===L.rwyY||q.y===L.rwyA) o.presRw++; }
        o.pres=parked>0; o.k13=[...rivOwnRes('FIH')].includes(RIV_PRES_K); }
      TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; S.time=T0; tmBuild(); let bad=0; for(const q of TM.ppl){ const z=tmAt(q.K,S.time); if(z&&/salon business/.test(z.st)&&/maison/.test(tmThought(q,z)||'')) bad++; } o.thBad=bad; return o; });
    ok(vp.trip&&vp.inTerm,'Passager vedette : vol Kinshasa → Paris le dimanche 11 octobre 2026, présent dans l’aérogare',`vol trouvé : ${vp.trip}, dans l’aérogare : ${vp.inTerm}`);
    ok(vp.pres&&vp.presOv===0&&vp.presRw>0&&vp.k13,'Avion présidentiel : poste réservé, rien par-dessus, décolle ou atterrit pendant le mouvement présidentiel',`garé : ${vp.pres}, avion par-dessus : ${vp.presOv}, sur la piste : ${vp.presRw}, poste réservé : ${vp.k13}`);
    ok(vp.thBad===0,'Pensées cohérentes (pas « direction la maison » au salon business)',`${vp.thBad}`);

    // 6 decies. vitesses de l'aérogare : ×1, ×5, ×60 seulement
    const spd=await p.evaluate(async()=>{ const s0=S.speed; S.speed='realiste'; TM.code=null; TM.th=null; tmOpen('FIH'); await new Promise(r=>setTimeout(r,1500)); const b=document.querySelector('[data-tsp]'), labs=[b.textContent.trim()], mult=[];
      for(let k=0;k<3;k++){ b.click(); labs.push(b.textContent.trim()); mult.push(SPEEDS[S.speed].mult); } tmClose(); S.speed=s0; return {labs,mult}; });
    ok(spd.labs.join(' ')==='⏱️ ×1 ⏱️ ×5 ⏱️ ×60 ⏱️ ×1'&&spd.mult.join()==='5,60,1','Aérogare : trois vitesses ×1, ×5, ×60',`${spd.labs.join(' → ')} (multiplicateurs ${spd.mult.join(', ')})`);

    // 6 undecies. N'Djili : palpation avant le bus ; paroles variées qui changent avec le temps ; route d'accès dessinée
    const pv=await p.evaluate(()=>{ TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); let pat=0,n=0; for(const q of TM.ppl) if(q.dep===1&&q.K.some(k=>/escalier/.test(k.st))){ n++; if(q.K.some(k=>/palpation par un agent/.test(k.st))) pat++; }
      const fake={i:3,K:[{t:0,st:'⏰ arrive en retard à l’aéroport (embouteillages sur la route de l’aéroport)'},{t:1,st:'x'}],dep:1}, says=new Set(); for(let t=0;t<60*MIN;t+=3*MIN){ const M=tmMood(fake,{st:'⛔ enregistrement clôturé : vol manqué'},t); if(M) says.add(M.t); }
      return {pat,n,says:says.size,road:typeof tmRoad==='function'}; });
    ok(pv.n>100&&pv.pat===pv.n&&pv.says>=5&&pv.road,'N’Djili : palpation avant le bus, paroles variées qui changent, route d’accès',`${pv.pat}/${pv.n} palpés, ${pv.says} phrases différentes en une heure`);

    // 6 duodecies. Kinshasa : contrôle Ebola (QR code), voie rapide payante, salle des visas (jusqu'à 1 h 30), porteurs qui réclament, militaires
    const kn=await p.evaluate(()=>{ TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const o={eb:0,n:0,fast:0,visa:0,vmax:0,port:0,mil:0,ref:0};
      for(const q of TM.ppl){ if(q.staff==='mil') o.mil++; if(q.dep===1&&q.K.length){ o.n++; if(q.K.some(k=>/contrôle Ebola/.test(k.st))) o.eb++; if(/voie rapide/.test(q.K[0].st)) o.fast++; if(q.K.some(k=>/voyage refusé/.test(k.st))) o.ref++; }
        if(q.dep===0){ const v=q.K.findIndex(k=>/attend son visa/.test(k.st)); if(v>0){ o.visa++; o.vmax=Math.max(o.vmax,(q.K[v].t-q.K[v-1].t)/MIN); } if(q.K.some(k=>/porteur/.test(k.st))) o.port++; } } o.vmax=Math.round(o.vmax); return o; });
    ok(kn.eb>kn.n*0.9&&kn.fast>0&&kn.visa>0&&kn.vmax<=92&&kn.port>0&&kn.mil>=6&&kn.ref<kn.n*0.02,'Kinshasa : contrôle Ebola, voie rapide, salle des visas, porteurs, militaires',`${kn.eb}/${kn.n} contrôlés Ebola (${kn.ref} refusés), ${kn.fast} par la voie rapide, ${kn.visa} au visa (max ${kn.vmax} min), ${kn.port} porteurs, ${kn.mil} militaires`);

    // 6 terdecies. personne ne disparaît en plein parcours quand l'aérogare se met à jour (toutes les 10 min de jeu), ni à l'arrivée ni au départ
    const vn=await p.evaluate(()=>{ const T0=S.time; let prev=null, vanish=0, n=0, ex='';
      for(let t=T0;t<T0+2*HOUR;t+=10*MIN){ S.time=t; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const cur=new Set(); for(const q of TM.ppl){ if(q.staff||q.crew||!q.f) continue; if(tmAt(q.K,t)) cur.add(q.f.D.key+'|'+q.dep+'|'+q.i); }
        if(prev) for(const [k,st] of prev){ n++; if(!cur.has(k)){ vanish++; if(!ex) ex=st; } } prev=new Map(); for(const q of TM.ppl){ if(q.staff||q.crew||!q.f) continue; const z=tmAt(q.K,t+10*MIN); if(z) prev.set(q.f.D.key+'|'+q.dep+'|'+q.i,z.st); } }
      S.time=T0; TM.ppl=[]; return {vanish,n,ex}; });
    ok(vn.n>500&&vn.vanish===0,'Personne ne disparaît en plein parcours (mises à jour de l’aérogare)',`${vn.vanish} disparition(s) sur ${vn.n} passagers suivis${vn.ex?' — ex. : '+vn.ex:''}`);

    // 6 quaterdecies. N'Djili agrandi (terminaux 2 à 4) : aucun avion collé, salles d'embarquement occupées
    const xq=await p.evaluate(()=>{ const A=AP('FIH'), xp0=A.xp, gx0=A.gatesX, T0=S.time; A.xp=7; A.gatesX=60; TM._nds=null; TM.ppl=[];
      const box=(q,f)=>{ const sc=tmPSc(f), dx=-Math.sin(q.a||0), dy=Math.cos(q.a||0); return [q.x-dx*52*sc,q.y-dy*52*sc,f.reg,Math.abs(dy)*54*sc+Math.abs(dx)*52*sc,Math.abs(dx)*54*sc+Math.abs(dy)*52*sc]; }, hit=(P,Q)=>Math.abs(P[0]-Q[0])<(P[3]+Q[3])*0.85&&Math.abs(P[1]-Q[1])<(P[4]+Q[4])*0.85;
      let ov=0,n=0,inL=0; for(let t=T0;t<T0+2*HOUR;t+=10*MIN){ S.time=t; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const L=TM.L, P=[]; for(const d of [...L.deps,...(L.taxi||[])]){ const q=tmDepPlane(d,t); if(q&&(q.at||q.hold)) P.push(box(q,d.f)); } for(const a of L.arrs){ const q=tmArrPlane(a,t); if(q&&q.at) P.push(box(q,a.f)); }
        for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++){ n++; if(P[i][2]!==P[j][2]&&hit(P[i],P[j])) ov++; } for(const q of TM.ppl){ const z=tmAt(q.K,t); if(z&&!q.staff&&z.y>44&&z.y<392&&z.x<640) inL++; } }
      A.xp=xp0; A.gatesX=gx0; TM._nds=null; S.time=T0; TM.ppl=[]; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; return {ov,n,inL}; });
    ok(xq.ov===0&&xq.n>50&&xq.inL>500,'N’Djili agrandi (terminaux 2 à 4) : aucun avion collé, salles d’embarquement occupées',`${xq.ov} chevauchement(s) sur ${xq.n} ; ${xq.inL} présences en salle d’embarquement`);

    // 7. pas d'avion en double, pas de valise sortant d'un poste vide
    const dv=await p.evaluate(()=>{ const T0=S.time; let dup=0,orph=0; for(let t=T0;t<T0+8*HOUR;t+=30*MIN){ S.time=t; TM.code='FIH'; TM.cache={}; TM.built=0; tmBuild(); const regs={};
        for(const d of TM.L.deps){ if(tmDepPlane(d,t)&&d.f.reg) regs[d.f.reg]=(regs[d.f.reg]||0)+1; } for(const a of TM.L.arrs){ if(tmArrPlane(a,t)&&a.f.reg) regs[a.f.reg]=(regs[a.f.reg]||0)+1; }
        for(const v of Object.values(regs)) if(v>1) dup++;
        for(const a of TM.L.arrs){ if(a.f.soon) continue; const pl=tmArrPlane(a,t); if(pl&&pl.at) continue; for(const B of TM.bags) if(B.belt===a.belt&&(!B.p||B.p.f===a.f)&&t>=B.t0&&t<B.t0+B.dur*0.15){ orph++; break; } } }
      S.time=T0; return {dup,orph}; });
    ok(dv.dup===0,'Aucun avion affiché en double',`${dv.dup}`); ok(dv.orph===0,'Aucune valise sortant d’un poste vide',`${dv.orph}`);

    // 8. passager vedette : une seule identité, un vol à la fois
    const st=await p.evaluate(()=>{ const n=tmStarNext()||[]; const id=tmStarId({to:'FIH'}); return {n:n.length,age:id.age,job:id.job}; });
    ok(st.n>=1&&st.job==='écrivain renommé','Passager vedette : prochain vol annoncé, identité fixe',`${st.n} vol(s), ${st.age} ans`);

    // N'Djili agrandi : tous les vols de Kinshasa présents (aile d'embarquement, second hall), chacun avec des passagers, files d'enregistrement stables
    const big=await p.evaluate(()=>{ const T0=S.time; let n=0,noPax=0,trunc=0,cross=0,nck=0,ovl=0,wing=0,tk=0,prem=0,pck=0,minSal=1e9,belt=0; const ex=[];
      for(let t=T0;t<T0+12*HOUR;t+=30*MIN){ S.time=t; TM.code='FIH'; TM.cache={}; TM.built=0; TM.th=null; tmBuild(); const F=TM.F, L=TM.L, cnt=new Map();
        for(const q of TM.ppl) if(q.f&&!q.staff&&!q.crew&&q.K&&q.K.length&&q.K[0].t<=t&&q.K[q.K.length-1].t>t) cnt.set(q.f,(cnt.get(q.f)||0)+1);
        if((F.later||[]).length>=60||F.arrs.length>=48) trunc++; if(L.deps.length>4&&!(L.ndW>0)) wing++; else if(L.deps.length>4) wing+=0;
        const lg=L.deps.map(d=>d.lounge).sort((a,b)=>a.x0-b.x0); for(let i=1;i<lg.length;i++) if(lg[i].x0<lg[i-1].x1) ovl++;
        for(const f of [...F.deps,...(F.later||[])]){ if(!(f.N>0)||t<f.D.P-100*MIN||t>f.D.gate.open) continue; n++; if(!cnt.get(f)){ noPax++; if(ex.length<3) ex.push(f.fn); } }
        for(const q of TM.ppl){ if(q.dep!==1||!q.f) continue; const g=L.deps.find(d=>d.f===q.f)||(L.later||[]).find(d=>d.f===q.f); if(!g||g.cx0==null||q.K.some(k=>/enregistrement prioritaire|enregistrement VIP/.test(k.st))) continue; nck++; const K=q.K, tEnd=(K.find(k=>/sûreté|coupe-file/.test(k.st))||K[K.length-1]).t;
          for(let u=Math.max(K[0].t,t);u<Math.min(tEnd,t+30*MIN);u+=20000){ const z=tmAt(K,u); if(z&&z.y>1026&&z.y<1154&&z.x<612&&(z.x<g.cx0-6||z.x>g.cx1+6)){ cross++; break; } } }
        tk+=L.deps.filter(d=>d.wing).length; { let sal=0; for(const q of TM.ppl){ const z=tmAt(q.K,t); if(z&&z.x<-330&&z.x>-960&&z.y>450&&z.y<670) sal++; } minSal=Math.min(minSal,sal); } for(const a of L.arrs) if(!(a.belt.n>=1&&a.belt.n<=8)) belt++; for(const q of TM.ppl){ if(!q.K) continue; if(q.K.some(k=>/salon VIP|salon SkyPriority/.test(k.st))) prem++; if(q.K.some(k=>/enregistrement prioritaire SkyPriority|enregistrement VIP/.test(k.st))) pck++; } }
      S.time=T0; return {n,noPax,trunc,cross,nck,ovl,wing,tk,ex,prem,pck,minSal,belt}; });
    ok(big.n>50&&big.noPax===0&&big.trunc===0&&big.cross===0&&big.ovl===0&&big.wing===0&&big.tk>0&&big.prem>0&&big.pck>0&&big.minSal>0&&big.belt===0,'N’Djili agrandi : tous les vols de Kinshasa visibles avec leurs passagers, files d’enregistrement stables, pavillon VIP · SkyPriority utilisé',`${big.n} vols, ${big.noPax} sans passager ${big.ex.join(' ')} ; ${big.trunc} liste(s) tronquée(s) ; ${big.cross} passage(s) dans la file d’une autre compagnie sur ${big.nck} ; ${big.ovl} salle(s) superposée(s) ; aile d’embarquement : ${big.tk} salles ; salons VIP/SkyPriority : ${big.prem} passages ; enregistrement prioritaire : ${big.pck} ; au moins ${big.minSal} personne(s) dans les salons à toute heure ; ${big.belt} numéro(s) de tapis hors 1 à 8`);
    // fluidité : la mise à jour de l'aérogare est découpée en petits morceaux (pas de saccade), nombre de personnes raisonnable
    const perf=await p.evaluate(()=>{ TM.code='FIH'; TM.cache={}; TM.built=0; TM.th=null; tmBuild(); let mx=0,tot=0,n=0; for(let k=0;k<2;k++){ const it=tmBuildGen(tmFlights('FIH')); while(true){ const a=performance.now(), d=it.next().done, dt=performance.now()-a; if(k===1){ mx=Math.max(mx,dt); tot+=dt; n++; } if(d) break; } } return {mx:Math.round(mx),tot:Math.round(tot),n,ppl:TM.ppl.length}; });
    ok(perf.mx<50&&perf.ppl<4000,'Fluidité de l’aérogare (Kinshasa) : mise à jour en petits morceaux, nombre de personnes raisonnable',`plus long morceau ${perf.mx} ms (${perf.n} morceaux, ${perf.tot} ms en tout) ; ${perf.ppl} personnes`);
    // ouverture de l'aérogare : recherche des vols rapide, mémoire des retards bornée, ouverture progressive (le jeu ne se fige pas)
    const opn=await p.evaluate(async()=>{ const T0=S.time; S.time=T0+40*DAY; let mx=0; for(const c of ['ADD','FIH','CDG']){ TM.code=c; TM.cache={}; const a=performance.now(); tmFlights(c); const b=performance.now(); TM.cache={}; tmFlights(c); mx=Math.max(mx,performance.now()-b); }
      const nDl=Object.keys(S.rivDl||{}).length; await new Promise(r=>setTimeout(r,1500));   /* l'horloge vient d'avancer de 40 jours : la carte recalcule une fois ses vols, on la laisse finir */ const FR=[], _d=window.tmDraw; window.tmDraw=function(){ const a=performance.now(), l=TM.loading; const v=_d.apply(this,arguments); FR.push(Math.round(performance.now()-a)+(l?'L':'')); return v; }; TM.code=null; const ta=performance.now(); tmOpen('FIH'); const tOpen=Math.round(performance.now()-ta); const t0=performance.now(); let gap=0, last=performance.now(); while(TM.loading!==0&&performance.now()-t0<8000){ await new Promise(r=>setTimeout(r,16)); const n=performance.now(); gap=Math.max(gap,n-last); last=n; } const ok2=!TM.loading&&TM.L&&TM.ppl&&TM.ppl.length>50; window.tmDraw=_d; tmClose(); S.time=T0; return {mx:Math.round(mx),nDl,gap:Math.round(gap),ok2,ms:Math.round(performance.now()-t0),tOpen,fr:FR.slice(0,24).join(',')}; });
    ok(opn.mx<300&&opn.nDl<=8600&&opn.ok2&&opn.gap<250,'Ouverture de l’aérogare : rapide et sans figer le jeu',`recherche des vols ${opn.mx} ms ; ${opn.nDl} retards mémorisés ; ouverte en ${opn.ms} ms, plus long blocage ${opn.gap} ms ; prête : ${opn.ok2} ; tmOpen ${opn.tOpen} ms ; images ${opn.fr}`);
    // accidents et pannes : fréquences réalistes (pas un crash tous les trois mois)
    const acc=await p.evaluate(()=>{ const ac=S.fleet[0], m=modelOf(ac), leg={from:'FIH',to:'BZV',dep:S.time,pax:100}; const c0=ac.condition, h0=ac.hours; ac.condition=90; const pa=accidentRisk(ac,leg,m); ac.condition=c0;
      const L=S.ai.list.filter(e=>e.status!=='dead'), ar=L.reduce((t,e)=>t+aiRisk(e),0)*52; return {pa,perAn:Math.round(ar*10)/10,lv:S.lvFreq||'rare'}; });
    ok(acc.pa<6e-5&&acc.perAn<12&&acc.lv==='rare','Accidents et pannes : fréquences réalistes',`risque d’accident par vol ${acc.pa.toExponential(1)} (1 sur ${Math.round(1/acc.pa)}) ; accidents des autres compagnies ≈ ${acc.perAn} par an ; événements en vol : ${acc.lv}`);
    // remise à neuf de toute la flotte en un seul bouton
    const rn=await p.evaluate(()=>{ for(let k=0;k<6;k++){ try{ addAircraft('A20N',{hub:'FIH'}); }catch(e){} } const L=S.fleet.filter(a=>a.status==='idle').slice(0,6); L.forEach((a,i)=>{ a.condition=40+i*5; a.sinceA=900; a.sinceC=3500; a.sinceD=5000; }); if(L[0]) L[0].readyAt=S.time+30*HOUR;
      const btn=/data-act="fleetRenew"/.test(pFleet()); const q=fleetRenewQuote(), c0=S.cash; S.cash=Math.max(S.cash,q.cost+1e6); const c1=S.cash; const r=fleetRenewDo();
      const allNew=L.every(a=>a.condition===100&&!maintOverdue(a)&&a.sinceA===0), freed=!L[0]||L[0].readyAt<=S.time, paid=Math.abs((c1-S.cash)-q.cost)<1, again=fleetRenewQuote().n; return {btn,n:q.n,cost:q.cost,allNew,freed,paid,again,ok:typeof r==='object'}; });
    ok(rn.btn&&rn.ok&&rn.allNew&&rn.freed&&rn.paid&&rn.n>=6,'Flotte : un seul bouton remet tous les avions à neuf (visites, état, pannes)',JSON.stringify(rn));
    // agrandir son aéroport : pistes supplémentaires (plusieurs), terminaux, construits tout de suite et visibles sur la carte
    const px=await p.evaluate(()=>{ S.cash+=3e9; const m=myApBuild('s','Ville pistes','Aéroport pistes',-6.1,23.6); const c=m.code, n0=runwaysOf(c).length; const e1=startProject(c,'rwx'), e2=startProject(c,'rwx'), e3=startProject(c,'xp1');
      const n1=runwaysOf(c).length; applyUpgrades(); applyUpgrades(); const n2=runwaysOf(c).length, rwN=AP(c).rwN; const list=xpTabHtml().includes(c); let drawn=0; try{ map.setView([m.lat,m.lon],12,{animate:false}); drawRunways(true); L_runways.eachLayer(()=>drawn++); }catch(e){}
      return {n0,n1,n2,rwN,xp:AP(c).xp,errs:[e1,e2,e3].filter(Boolean).join('|'),list,drawn}; });
    ok(px.n0===2&&px.n1===6&&px.n2===6&&px.rwN===2&&px.xp===1&&!px.errs&&px.list&&px.drawn>0,'Mon aéroport : pistes supplémentaires et terminaux construits tout de suite, visibles sur la carte',JSON.stringify(px));
    // le président (Félix Antoine Tshisekedi) apparaît pendant le mouvement présidentiel : avion → tapis rouge → pavillon → cortège
    const pr=await p.evaluate(()=>{ const T0=S.time; let res={trouve:false}; for(let t=T0;t<T0+40*DAY&&!res.trouve;t+=30*MIN){ const P=tmPresWin(t); if(!P) continue; const w=P.w; res.trouve=true; res.dep=P.dep;
        S.time=P.dep?w.s-9*MIN:w.s+23*MIN; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); tmPres(tmNow()); const q=tmPresPath(tmNow()); res.vu=!!q&&!q.inside; res.st=q&&q.st;
        S.time=P.dep?w.s-20*MIN:w.s+35*MIN; const q2=tmPresPath(tmNow()); res.salon=!!q2&&q2.inside; S.time=w.s+6*HOUR; res.parti=!tmPresPath(tmNow()); }
      S.time=T0; return res; });
    ok(pr.trouve&&pr.vu&&pr.salon&&pr.parti,'Le président (Félix Antoine Tshisekedi ou un chef d’État en visite) apparaît pendant le mouvement présidentiel (tapis rouge, pavillon, cortège)',JSON.stringify(pr));
    // 👑 personnalités (vip.js) : vraies personnes, vrais vols, jamais à deux endroits à la fois, mêmes personnes partout
    const vf=await p.evaluate(()=>{ const st=VIP_STATE.map(a=>a[0]+':'+a[2]).join('|'), txt=st+'|'+VIP_LIST.map(P=>vipName(P)+' '+P.role).join('|'); const ids=new Set(VIP_LIST.map(P=>P.id));
      let badR=0; for(const k in VIP_ROSTER){ const R=VIP_ROSTER[k]; if(!VIP_BY_ID[k]) badR++; const nm=new Set(); for(const q of R.p){ if(typeof q[0]!=='string'||!(q[1]>=1980&&q[1]<=2009)||!q[2]||nm.has(q[0])) badR++; nm.add(q[0]); } if(R.coach&&!(R.coach[1]>=1940&&R.coach[1]<=1995)) badR++; }
      const who=[0,1,2,3,4,5,6,7,8,9].map(k=>vipStateWho(Date.UTC(2026,0,5)+k*86400000*3.7)), w2030=VIP_STATE.filter(a=>a[5]&&vipYmd(a[5])<Date.UTC(2030,0,1)).length;
      return {gh:/GH:John Dramani Mahama/.test(st),sn:/SN:Bassirou Diomaye Faye/.test(st),cio:/Kirsty Coventry présidente du Comité international olympique/.test(txt),ua:/Mahmoud Ali Youssouf/.test(txt),
        faux:(txt.match(/Akufo-Addo|Macky Sall|Moussa Faki|Thomas Bach|Li Wei|Erik Lund|Rania Nasser|AS Manema/g)||[]).join(','),pres:VIP_LIST.filter(P=>P.type==='pres').length,dupId:VIP_LIST.length-ids.size,badR,n:VIP_LIST.length,
        cdmCD:(vipCompMode(VIP_BY_ID['t-cd'],Math.floor(Date.UTC(2026,5,20)/VIP_DAY))||{}).k==='cdm',canCD:(vipCompMode(VIP_BY_ID['t-cd'],Math.floor(Date.UTC(2026,0,8)/VIP_DAY))||{}).k==='can',tsh:who.filter(w=>w.home).length,visit:who.filter(w=>!w.home).length,valid:w2030}; });
    ok(vf.cdmCD&&vf.canCD&&vf.gh&&vf.sn&&vf.cio&&vf.ua&&!vf.faux&&vf.pres===0&&vf.dupId===0&&vf.badR===0&&vf.n>=100&&vf.tsh>0&&vf.visit>0,'Personnalités : vraies personnes à jour (Léopards à la CAN 2025 et à la Coupe du monde 2026, Ghana = Mahama, Sénégal = Faye, CIO = Coventry, UA = Youssouf), aucun nom inventé, effectifs avec vraie année de naissance, chefs d’État uniquement dans leur avion',JSON.stringify(vf));
    const vq=await p.evaluate(()=>{ const T0=S.time, d0=Math.floor(T0/VIP_DAY), o={groups:0,dup:0,dupEx:'',manN:0,manBad:0,manEx:'',legBad:0,ms:0,conn:0,can:0,fih:0,fake:0}; const G=new Set(), occ=new Map(); const t=performance.now();
      for(let d=d0;d<d0+30;d++){ for(const X of vipDayMap(d).values()){ const T=X.T; if(X.f!==T.legs[0].f) continue; G.add(T.P.id); if(T.legs.length>2) o.conn++; if(/CAN 2025/.test(T.why)) o.can++; if(T.to==='FIH'||T.from==='FIH') o.fih++;
          for(const w of vipPeople(T,'go')){ if(!w.real){ if(!w.anon&&w.role!=='staff'&&w.role!=='entourage') o.fake++; continue; } const nm=(w.first+' '+w.last).trim(), L=occ.get(nm)||[]; L.push([T.go.P,T.back.arr,T.P.id]); occ.set(nm,L); } } }
      o.ms=Math.round(performance.now()-t); o.groups=G.size;
      for(const [nm,L] of occ){ L.sort((a,b)=>a[0]-b[0]); for(let i=1;i<L.length;i++) for(let j=0;j<i;j++) if(L[i][0]<L[j][1]&&L[i][2]!==L[j][2]){ o.dup++; o.dupEx=o.dupEx||nm+' '+L[j][2]+'/'+L[i][2]; } }
      for(let d=d0;d<d0+4;d++) for(const [id,X] of vipDayMap(d)){ const f=X.f, F=rivFlight(f.R,f.r,f.i,f.dir,f.cyc); if(!F||F.ops===false){ o.manBad++; o.manEx=o.manEx||id+' vol absent'; continue; } const m=F.man; o.manN++;
        const want=vipPeople(X.T,X.kind).slice(0,Math.max(0,m.rows.length-6)).map(w=>(w.first+' '+w.last).trim()), got=m.rows.filter(r=>r.pers===X.T.P.id).map(r=>r.name);
        if(!m.vip||m.vip.id!==X.T.P.id||want.join('|')!==got.join('|')||F.from!==f.from||F.to!==f.to||Math.abs(F.P-f.P)>6*3600000){ o.manBad++; o.manEx=o.manEx||id+' '+X.T.P.id+' '+want.length+'/'+got.length+' vip:'+(m.vip&&m.vip.id)+' P:'+(F.P-f.P)+' '+F.from+F.to+'/'+f.from+f.to+' '+(want.find((w,k)=>w!==got[k])||'')+'≠'+(got.find((w,k)=>w!==want[k])||''); }
        if(vipPeople(X.T,'back').filter(w=>w.real).map(w=>w.first+w.last).join()!==vipPeople(X.T,'go').filter(w=>w.real).map(w=>w.first+w.last).join()) o.legBad++; }
      return o; });
    ok(vq.groups>=60&&vq.dup===0&&vq.fake===0&&vq.manN>20&&vq.manBad===0&&vq.legBad===0&&vq.conn>0&&vq.can>0&&vq.fih>10&&vq.ms<4000,'Personnalités : un vrai vol régulier à l’aller et au retour (correspondances comprises), jamais deux voyages à la fois pour une même personne, mêmes passagers dans la fiche du vol (carte, 3D)',JSON.stringify(vq));
    const vw=await p.evaluate(()=>{ const d0=Math.floor(S.time/VIP_DAY), ap=new Set(), cont=new Set(); let fo=0, foF=0; for(let d=d0;d<d0+30;d++) for(const [,v] of vipDayMap(d)){ const T=v.T, P=T.P; for(const x of T.legs) for(const c of [x.f.from,x.f.to]){ ap.add(c); const a=AP(c); if(a&&typeof COUNTRIES!=='undefined'&&COUNTRIES[a.cc]) cont.add(COUNTRIES[a.cc][1]); }
        if(P.nat!=='CD'&&P.home!=='FIH'&&v.f===T.go){ fo++; if(T.to==='FIH') foF++; } } return {ap:ap.size,cont:[...cont].join(','),nc:cont.size,fo,foF,pct:fo?Math.round(foF/fo*100):0,asia:['HND','SIN','SYD','DEL','PVG','GRU','MEX'].filter(c=>ap.has(c)).length}; });
    ok(vw.ap>=50&&vw.nc>=5&&vw.asia>=5&&vw.pct<=25,'Personnalités dans le monde entier (pas seulement Kinshasa) : Amériques, Europe, Afrique, Asie, Océanie',`${vw.ap} aéroports en 30 jours, régions : ${vw.cont} ; ${vw.pct} % des voyages d’étrangers vont à Kinshasa (${vw.foF}/${vw.fo})`);
    const vt=await p.evaluate(()=>{ const T0=S.time, d0=Math.floor(T0/VIP_DAY), o={n:0,ok:0,ex:[]}; const cand=[];
      for(let d=d0+1;d<d0+6&&cand.length<8;d++) for(const X of vipDayMap(d).values()){ if(cand.length>=8) break; if(cand.some(c=>c.f.from===X.f.from)) continue; cand.push(X); }
      for(const X of cand) for(const side of ['out','in']){ const f=X.f, code=side==='out'?f.from:f.to; S.time=side==='out'?f.P-50*MIN:f.arr+12*MIN; TM.code=code; TM.th=null; TM.cache={}; TM.built=0; try{ tmBuild(); }catch(e){ o.ex.push('E '+e.message); continue; }
        o.n++; const inL=(TM.persList||[]).some(x=>x.P.id===X.T.P.id&&x.kind===side), n=(TM.ppl||[]).filter(q=>q.row&&q.row.pers===X.T.P.id).length; if(inL&&n>0) o.ok++; else { let dl='?'; try{ const F=[...(TM.F.deps||[]),...(TM.F.arrs||[]),...(TM.F.cancel||[]),...(TM.F.later||[])].find(z=>z.fn===f.fn); dl=F?(tmDelay(F)+'min'+(F.cx?' annulé':'')):'absent'; }catch(e){} o.ex.push(code+' '+side+' '+X.T.P.id+' '+f.fn+' liste='+inL+' gens='+n+' retard='+dl+' t='+new Date(S.time).toISOString().slice(5,16)); } }
      S.time=T0; TM.code=null; return o; });
    ok(vt.n>=10&&vt.ok===vt.n,'Personnalités : présentes dans l’aérogare de départ et d’arrivée, sur leur vol, même dans un aéroport très chargé',`${vt.ok}/${vt.n} ${vt.ex.slice(0,4).join(' ; ')}`);
    const vs=await p.evaluate(()=>{ const T0=S.time, o={n:0,bad:0,ex:'',ap:0,fih:0,busy:0,draw:0,drawN:0}; const aps=['JNB','CDG','ADD','NBO','IAD','DOH','ABJ','CAI','LOS','DSS'];
      for(const a of vipStateHeads()){ let last=null; const cyc=10+vipH('svc|'+a[0])%6; for(let t=T0;t<T0+60*DAY;t+=cyc*DAY) for(const V of vipStateVisitsAround(a,t)){ if(last&&V.j<=last.j) continue; o.n++; if(!(V.dep<V.arr&&V.arr+15*HOUR<=V.back&&V.back<V.ret)||V.to==='FIH'||V.to===V.home||(last&&last.ret+4*HOUR>V.dep)){ o.bad++; o.ex=o.ex||a[2]+' '+V.to; } last=V; } }
      for(const c of aps) if(vipStateAt(c,T0,T0+30*DAY).length) o.ap++;
      for(let t=T0;t<T0+30*DAY;t+=30*MIN){ const P=tmPresWin(t); if(!P||P.who.home) continue; o.fih++; if(vipStateBusy(P.who.cc,P.w.s)) o.busy++; }
      const cv=document.createElement('canvas').getContext('2d');
      for(const c of ['JNB','IAD','ADD']){ const ev=vipStateAt(c,T0,T0+40*DAY).find(e=>e.kind==='in'); if(!ev) continue; o.drawN++; S.time=ev.t+11*MIN; TM.code=c; TM.th=null; TM.cache={}; TM.built=0; TM._stC=null; TM._stK=null; tmBuild(); tmStDraw(cv,TM.L,tmNow(),1); if(TM._stP&&TM._stP.W.cc===ev.V.cc) o.draw++; }
      S.time=T0; TM.code=null; return o; });
    ok(vs.n>100&&vs.bad===0&&vs.ap>=8&&vs.busy===0&&vs.drawN>=2&&vs.draw===vs.drawN,'Chefs d’État : visites officielles dans les aérogares du monde (avion présidentiel, tapis rouge, cortège), jamais deux à la fois, jamais à N’Djili s’ils sont déjà ailleurs',JSON.stringify(vs));
    // mouvement présidentiel : FARDC et police, zone bouclée, tout le monde s'écarte
    const sec=await p.evaluate(async()=>{ const T0=S.time; let w=null; for(let t=T0;t<T0+40*DAY&&!w;t+=30*MIN){ const P=tmPresWin(t); if(P&&!P.dep) w=P.w; } if(!w) return {w:false};
      TM.code=null; tmOpen('FIH'); await new Promise(r=>setTimeout(r,2500)); S.time=w.s+23*MIN; TM.scKey=null; await new Promise(r=>setTimeout(r,700)); const C=TM._cord; let inside=0;
      if(C) for(const z of TM.pts||[]){ const p2=z[2]; if(p2&&!p2.staff&&z[0]>C.x0&&z[0]<C.x1&&z[1]>C.y0&&z[1]<C.y1) inside++; } const pres=!!TM._presP; tmClose(); S.time=T0; return {w:true,cordon:!!C,inside,pres}; });
    ok(sec.w&&sec.cordon&&sec.inside===0&&sec.pres,'Mouvement présidentiel : FARDC et police, zone bouclée, tout le monde s’écarte',JSON.stringify(sec));
    // pistes construites : les avions s'en servent (carte, 3D, aérogare)
    const ru=await p.evaluate(()=>{ S.cash+=5e9; const c='FBM'; const e=[startProject(c,'rwx'),startProject(c,'rwx')].filter(Boolean).join('|'); const used=new Set(); let n=0;
      for(const [R,r] of rivRoutesAt(c).slice(0,80)){ const K=rivalSched(r); if(!K) continue; for(let i=0;i<K.nP;i++) for(const dir of ['AB','BA']){ const to=dir==='AB'?r.b:r.a, from=dir==='AB'?r.a:r.b; if(to!==c) continue; for(let cyc0=0;cyc0<4;cyc0++){ const cyc=Math.floor((S.time-K.anchors[i])/K.P)+cyc0; const pth=legPath({from,to,dist:K.d,ownerCode:r.c||'',seed:cyc*16+i*2+(dir==='AB'?0:1)},K.m); if(pth.arr&&pth.arr.xp) used.add('a'+(pth.arr.xk||1)); n++; } for(let cyc0=0;cyc0<4;cyc0++){ const cyc=Math.floor((S.time-K.anchors[i])/K.P)+cyc0; const pd=legPath({from:to,to:from,dist:K.d,ownerCode:r.c||'',seed:cyc*16+i*2+(dir==='AB'?1:0)},K.m); if(pd.dep) used.add('d'+(pd.dep.xp?(pd.dep.xk||1):0)); } } }
      TM.code=c; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const sD=new Set(TM.L.deps.map(d=>d.rwy)); return {e,nx:xpNx(c),carte:[...used].sort().join(' '),n,aerogareDep:sD.size,bandesDep:(TM.L.rwyDs||[]).length,bandesArr:(TM.L.rwyAs||[]).length}; });
    ok(!ru.e&&ru.nx===2&&ru.carte==='a1 d0 d2'&&ru.aerogareDep===2&&ru.bandesDep===2&&ru.bandesArr===1,'Pistes construites : 3 pistes = 2 pour les décollages, 1 pour les atterrissages, toutes utilisées (carte, 3D, aérogare)',JSON.stringify(ru));
    // le monde bouge sans vous : des compagnies desservent les aéroports vides, les États agrandissent leurs aéroports (jamais les vôtres)
    const wd=await p.evaluate(()=>{ aiIndexes(); const emptyN=()=>AIRPORT_CODES.filter(c=>{ const a=AP(c); if(!a||a.cls<2||a.traffic<0.03) return false; return !(AP_ROUTES[c]||[]).some(b=>carriersOn(c,b).length); }).length;
      const mine=[...(S.myAp||[]).map(m=>m.code),...Object.keys(S.ownedAp||{}),...(S.hubs||[])], before=JSON.stringify(mine.map(c=>S.upgrades[c]||[]));
      const e0=emptyN(); let cov=0; for(let k=0;k<4;k++) cov+=worldCoverEmpty(6); const e1=emptyN(); let ups=0, last=null; for(let k=0;k<30&&ups<3;k++){ const r=worldGovBuilds(); if(r){ ups++; last=r; } }
      const after=JSON.stringify(mine.map(c=>S.upgrades[c]||[])); return {e0,e1,cov,ups,last,miensIntacts:before===after}; });
    ok(wd.cov>=12&&wd.e1<wd.e0&&wd.ups>=1&&wd.miensIntacts,'Le monde bouge : des compagnies desservent les aéroports sans ligne, les États agrandissent leurs aéroports',JSON.stringify(wd));
    // 4 pistes : 2 pour les décollages, 2 pour les atterrissages ; toutes servent ; les avions ne se collent pas (voie de circulation, pistes, alignement)
    const c4=await p.evaluate(()=>{ const T0=S.time; S.cash+=9e9; const code='FBM'; while(xpNx(code)<3){ if(startProject(code,'rwx')) break; }
      const box=(q,f)=>{ const sc=tmPSc(f), dx=-Math.sin(q.a||0), dy=Math.cos(q.a||0); return [q.x,q.y,Math.abs(dy)*54*sc+Math.abs(dx)*52*sc,Math.abs(dx)*54*sc+Math.abs(dy)*52*sc,f.reg||f.fn]; };
      let hit=0, n=0; const usedD=new Set(), usedA=new Set(); let nD=0,nA=0;
      for(let t=T0;t<T0+2*HOUR;t+=10*MIN){ S.time=t; TM.code=code; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const L=TM.L; nD=L.rwyDs.length; nA=L.rwyAs.length; for(const d of L.deps) usedD.add(d.rwy); for(const a of L.arrs) usedA.add(a.rwy);
        for(let t2=t;t2<t+10*MIN;t2+=30000){ const P=[]; for(const d of [...L.deps,...(L.taxi||[])]){ const q=tmDepPlane(d,t2); if(q&&!q.at&&!(q.air>0.3)) P.push(box(q,d.f)); } for(const a of L.arrs){ const q=tmArrPlane(a,t2); if(q&&!q.at&&!(q.air>0.3)) P.push(box(q,a.f)); }
          for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++){ n++; const A=P[i],B=P[j]; if(A[4]!==B[4]&&Math.abs(A[0]-B[0])<(A[2]+B[2])*0.8&&Math.abs(A[1]-B[1])<(A[3]+B[3])*0.8) hit++; } } }
      S.time=T0; return {nx:xpNx(code),nD,nA,usedD:usedD.size,usedA:usedA.size,paires:n,colles:hit}; });
    ok(c4.nx===3&&c4.nD===2&&c4.nA===2&&c4.usedD===2&&c4.usedA===2&&c4.colles<=2,'4 pistes : 2 pour les décollages, 2 pour les atterrissages, toutes utilisées, avions qui ne se collent pas',JSON.stringify(c4));
    // version ordinateur (desktop.js) : s'active sur ordinateur (souris, écran large), jamais sur téléphone
    const dk=await (async()=>{ const phoneDsk=await p.evaluate(()=>document.body.classList.contains('dsk'));
      const c2=await b.newContext({viewport:{width:1400,height:900},serviceWorkers:'block'}), p2=await c2.newPage(), e2=[]; p2.on('pageerror',e=>e2.push(e.stack||e.message)); p2.on('dialog',d=>d.accept());
      await c2.route('**/*',r=>r.request().url().startsWith('http://localhost')?r.continue():r.abort()); await p2.goto(`http://localhost:${PORT}/avion/index.html`); await p2.waitForTimeout(1500);
      await p2.evaluate(()=>{ UI.ng=null; newGameModal(); UI.ng.hub='FIH'; }); await p2.click('[data-act="ngGo"]'); await p2.waitForTimeout(2500);
      const r=await p2.evaluate(()=>{ const b2=document.body, on=b2.classList.contains('dsk'), tog=!!document.getElementById('dsk-ptog'), grip=!!document.getElementById('dsk-grip'), imm=!!document.getElementById('dsk-btn-imm'); document.getElementById('dsk-ptog').click(); const col=b2.classList.contains('dsk-pcol'); document.getElementById('dsk-ptog').click(); return {on,tog,grip,imm,col,back:!b2.classList.contains('dsk-pcol')}; });
      const tmr=await p2.evaluate(async()=>{ TM.code=null; tmOpen('FIH'); await new Promise(r=>setTimeout(r,3000)); const btn=!!document.getElementById('dsk-tm-ppl')&&!!document.getElementById('dsk-tm-hd')&&!!document.getElementById('dsk-tm-fs')&&!!document.getElementById('dsk-tm-fit'), s0=TM.cam&&TM.cam.s, cv=document.getElementById('tmCv'), rc=cv.getBoundingClientRect(); cv.dispatchEvent(new MouseEvent('dblclick',{clientX:rc.left+rc.width/2,clientY:rc.top+rc.height/2,bubbles:true,cancelable:true})); await new Promise(r=>setTimeout(r,900)); const s1=TM.cam&&TM.cam.s; tmClose(); cv.dispatchEvent(new WheelEvent('wheel',{deltaY:-300})); await new Promise(r=>setTimeout(r,150)); return {tmBoutons:btn,zoom:s1>s0*1.2}; }); Object.assign(r,tmr);
      await c2.close(); return {phoneDsk,...r,errs:e2.slice(0,3)}; })();
    ok(!dk.phoneDsk&&dk.on&&dk.tog&&dk.grip&&dk.imm&&dk.col&&dk.back&&dk.tmBoutons&&dk.zoom&&!dk.errs.length,'Version ordinateur : panneau réglable, ambiance, mode immersif, aérogare (boutons 👥, HD, ⛶ plein écran, 🏢 cadrer, double-clic pour zoomer), jamais sur téléphone',JSON.stringify(dk));
    // aucun avion dans le bâtiment de l'aérogare (départs, roulage, raquettes d'attente, arrivées)
    const ib=await p.evaluate(()=>{ const T0=S.time, o={}; let n=0; for(const code of ['FIH','ADD','CDG']){ let bad=0; for(let t=T0;t<T0+2*HOUR;t+=20*MIN){ S.time=t; TM.code=code; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const L=TM.L; let topY=1e9; for(const q of L.poi) topY=Math.min(topY,q.y0);
        for(let t2=t;t2<t+20*MIN;t2+=30000){ for(const d of [...L.deps,...(L.taxi||[])]){ const q=tmDepPlane(d,t2); if(q){ n++; if(q.y>topY+20) bad++; } } for(const a of L.arrs){ const q=tmArrPlane(a,t2); if(q){ n++; if(q.y>topY+20) bad++; } } } } o[code]=bad; } S.time=T0; return {n,...o}; });
    ok(ib.FIH===0&&ib.ADD===0&&ib.CDG===0,'Aucun avion ne traverse le bâtiment de l’aérogare',JSON.stringify(ib));
    // avions congolais : livrée RDC (nez bleu ciel, bande jaune et rouge, étoile) par défaut à Kinshasa, en 3D, dans l'atelier et dans l'aérogare
    const lv=await p.evaluate(()=>{ const o={}; o.def=defaultLivery().style; try{ o.m3d=!!modelInfo(getModel('A20N'),{...LV_RDC}); }catch(e){ o.err=e.message; } o.preset=LV_PRESETS.some(x=>/RDC/.test(x[0])); o.svg=liverySvg({...LV_RDC}).includes('#ce1021');
      TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const own=TM.L.deps.find(d=>!d.f.riv); o.own=own?tmRdc(own.f):true; return o; });
    ok(lv.def==='rdc'&&lv.m3d&&lv.preset&&lv.svg&&lv.own&&!lv.err,'Avions congolais : livrée RDC (nez bleu, bande jaune et rouge, étoile) en 3D, atelier et aérogare',JSON.stringify(lv));
    // A380 : cotes réelles (72,7 m x 79,8 m), aile à cassure, 4 réacteurs à 15 m et 25,5 m, clôtures d'extrémité, 22 roues (détaillé et léger)
    const a3=await p.evaluate(()=>{ const m=getModel('A388'), B=AC3D.build(m,{...LV_RDC},false), Bl=AC3D.build(m,{...LV_RDC},true); const ext=list=>{ let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9]; for(const g of list) for(let i=0;i<g.pos.length;i++){ mn[i%3]=Math.min(mn[i%3],g.pos[i]); mx[i%3]=Math.max(mx[i%3],g.pos[i]); } return {mn,mx}; };
      const e=ext([...B.P.white,...B.P.grey]), tires=B.anim.filter(a=>a.kind==='gear').reduce((n,a)=>n+(a.P.tire||[]).length,0), fans=B.anim.filter(a=>a.kind==='fan').map(a=>Math.abs(a.T[0])).sort((x,y)=>x-y);
      return {len:+(e.mx[2]-e.mn[2]).toFixed(1), span:+(e.mx[0]-e.mn[0]).toFixed(1), tires, tiresLite:Bl.P.tire.length, fans:fans.map(x=>+x.toFixed(1)), fences:B.P.tail.length>=5, v:B.v}; });
    ok(a3.v==='a380'&&Math.abs(a3.len-72.7)<1.5&&Math.abs(a3.span-79.8)<1.5&&a3.tires===22&&a3.tiresLite===22&&a3.fans.length===4&&Math.abs(a3.fans[0]-15)<0.6&&Math.abs(a3.fans[3]-25.5)<0.6&&a3.fences,'A380 en 3D : 72,7 m × 79,8 m, 4 réacteurs à 15 m et 25,5 m, clôtures d’extrémité, 22 roues',JSON.stringify(a3));
    // 3D sans plantage : avions en GLB binaire dans un Blob (pas d'énorme texte base64 en mémoire), texture intégrée ;
    // relance après perte de la carte graphique : chaque module lâche l'ancienne scène (lumières, véhicules, effets recréés) ; la vue n'est pas détruite à la fermeture
    const g3=await p.evaluate(async()=>{ const o={}; try{ const r=AC3D.uri(getModel('A388'),{...LV_RDC},false); o.blob=/^blob:/.test(r.uri); const buf=new Uint8Array(await (await fetch(r.uri)).arrayBuffer()), dv=new DataView(buf.buffer);
        o.glb=dv.getUint32(0,true)===0x46546C67&&dv.getUint32(4,true)===2&&dv.getUint32(8,true)===buf.length; const jl=dv.getUint32(12,true), js=JSON.parse(new TextDecoder().decode(buf.subarray(20,20+jl)));
        o.noB64=!JSON.stringify(js).includes('base64'); o.img=!js.images||js.images.every(i=>i.bufferView!=null); o.kb=Math.round(buf.length/1024);
        const r2=AC3D.uri(getModel('A388'),{...LV_RDC},false); o.cached=r2.uri===r.uri; }catch(e){ o.err=e.message; }
      const sv={l:FX.lights,v:AP3D.veh,c:FX2.ctr}; FX.lights={}; AP3D.veh={}; FX2.ctr={}; FX2.ctrV={}; CL.viewer={}; RD.viewer={};
      try{ forget3D(); }catch(e){ o.ferr=e.message; } o.forgot=FX.lights===null&&AP3D.veh===null&&FX2.ctr===null&&FX2.ctrV===null&&CL.viewer===null&&RD.viewer===null&&G3labels.length===0;
      const src=String(initGlobe), cl=String(close3D); o.lost=/webglcontextlost/.test(src)&&/unhook3D\(g\.viewer\)/.test(src)&&/forget3D\(\)/.test(src); o.keep=!/destroy\(/.test(cl);
      FX.lights=sv.l; AP3D.veh=sv.v; FX2.ctr=sv.c; return o; });
    ok(g3.blob&&g3.glb&&g3.noB64&&g3.img&&g3.cached&&g3.forgot&&g3.lost&&g3.keep&&!g3.err&&!g3.ferr,'3D sans plantage : avions en GLB binaire (Blob), relance propre après perte de la carte graphique, vue gardée à la fermeture',JSON.stringify(g3));
    // scénario d'ouverture : s'affiche au lancement, se dessine, « Passer » ouvre le jeu, « Ne plus montrer » le désactive
    const it=await (async()=>{ const c3=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'}); await c3.addInitScript(()=>{ window.SE_FORCE_INTRO=true; }); const p3=await c3.newPage(), e3=[]; p3.on('pageerror',e=>e3.push(e.message));
      await c3.route('**/*',r=>r.request().url().startsWith('http://localhost')?r.continue():r.abort()); await p3.goto(`http://localhost:${PORT}/avion/index.html`); await p3.waitForSelector('#seIntro canvas'); await p3.waitForTimeout(160);
      const a=await p3.evaluate(()=>{ const ov=document.getElementById('seIntro'), cv=ov&&ov.querySelector('canvas'); let px=0; if(cv){ const d=cv.getContext('2d').getImageData(cv.width>>1,cv.height>>2,1,1).data; px=d[0]+d[1]+d[2]; } return {ov:!!ov,cache:document.documentElement.classList.contains('se-intro'),px}; });
      await p3.click('#seIntro .sk',{force:true});
      a.logo=await p3.evaluate(()=>Promise.all(['img/logo-hakvision.png','img/og-image.png','icons/hv-180.png','icons/hv-192.png','icons/hv-512.png','icons/hv-512-maskable.png',...[...document.querySelectorAll('link[rel=apple-touch-icon],link[rel=icon]')].map(l=>l.getAttribute('href')),(document.querySelector('meta[property="og:image"]')||{content:'x'}).content.replace(/^https?:\/\/[^/]+(\/Pr-sident-)?\/avion\//,'')].map(u=>new Promise(r=>{ const im=new Image(); im.onload=()=>r(im.naturalWidth>=180); im.onerror=()=>r(false); im.src=u+'?t='+Date.now(); }))).then(v=>v.every(Boolean)));
      await p3.waitForTimeout(900); const b2=await p3.evaluate(()=>({ov:!!document.getElementById('seIntro'),vis:getComputedStyle(document.getElementById('main')).visibility}));
      await p3.reload(); await p3.waitForTimeout(1500); const rec=await p3.evaluate(()=>!!document.getElementById('seIntro'));   /* rechargement juste après (mise à jour) : pas de nouveau film */
      const rv=await p3.evaluate(()=>{ const btn=typeof ACTIONS!=='undefined'&&typeof ACTIONS.introPlay==='function'; ACTIONS.introPlay(); const on=!!document.getElementById('seIntro'); window.seIntroFinish(); return {btn,on}; }); await p3.waitForTimeout(900);
      await p3.evaluate(()=>localStorage.setItem('se-intro-off','1')); await p3.reload(); await p3.waitForTimeout(1500); const c2=await p3.evaluate(()=>!!document.getElementById('seIntro')); await c3.close();
      return {affiche:a.ov&&a.cache,dessin:a.px>0,logo:a.logo,passer:!b2.ov&&b2.vis==='visible',pasEnBoucle:!rec,revoir:rv.btn&&rv.on,desactivable:!c2,errs:e3.slice(0,3)}; })();
    ok(it.affiche&&it.dessin&&it.logo&&it.passer&&it.pasEnBoucle&&it.revoir&&it.desactivable&&!it.errs.length,'Scénario d’ouverture avec le logo Hakvision Empire (logo, icônes et image de partage chargés) : au lancement et au retour dans le jeu, pas en boucle, « Revoir l’intro », « Passer », « Ne plus montrer »',JSON.stringify(it));
    // mises à jour : numéro de version identique partout (balise se-ver, GAME_VER, ?v=), et un téléphone resté ouvert se met bien à jour (nouvel essai, page neuve)
    const up=await (async()=>{ const R=path.join(__dirname,'..'), html=fs.readFileSync(path.join(R,'index.html'),'utf8'), pwa=fs.readFileSync(path.join(R,'pwa.js'),'utf8'), sw=fs.readFileSync(path.join(R,'sw.js'),'utf8');
      const meta=(html.match(/name="se-ver" content="(\d+)"/)||[])[1], gv=(pwa.match(/GAME_VER='(\d+)'/)||[])[1], vs=[...new Set([...html.matchAll(/\?v=(\d+)/g)].map(m=>m[1]))], cache=(sw.match(/CACHE='([^']+)'/)||[])[1];
      let mainV='', mainC=''; try{ const mp=execFileSync('git',['show','origin/main:avion/pwa.js'],{cwd:R,encoding:'utf8',stdio:['ignore','pipe','ignore']}); mainV=(mp.match(/GAME_VER='(\d+)'/)||[])[1]||''; mainC=(execFileSync('git',['show','origin/main:avion/sw.js'],{cwd:R,encoding:'utf8',stdio:['ignore','pipe','ignore']}).match(/CACHE='([^']+)'/)||[])[1]||''; }catch(e){}
      const c5=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'}); const p5=await c5.newPage(); await c5.route('**/*',r=>r.request().url().startsWith('http://localhost')?r.continue():r.abort());
      await p5.goto(`http://localhost:${PORT}/avion/index.html`); await p5.waitForTimeout(1500);
      const fake=`<meta name="se-ver" content="99999999">`, arm=()=>p5.evaluate(f=>{ const of=window.fetch; window.fetch=(u,o)=>String(u).startsWith('index.html?cb')?Promise.resolve(new Response(f)):of(u,o); },fake);
      await arm(); await Promise.all([p5.waitForNavigation({timeout:15000}).catch(()=>null),p5.evaluate(()=>checkUpdate(false))]); await p5.waitForTimeout(1200);
      const s1=await p5.evaluate(()=>({q:location.search,k:sessionStorage.getItem('se-upd')||''}));
      await arm(); const nav2=await Promise.race([p5.waitForNavigation({timeout:2500}).then(()=>1).catch(()=>0),p5.evaluate(()=>checkUpdate(false)).then(()=>new Promise(r=>setTimeout(()=>r(0),2400)))]);   /* tout de suite après : pas de boucle */
      await p5.evaluate(()=>sessionStorage.setItem('se-upd','99999999|'+(Date.now()-4*60000))); await arm(); const nav3=await Promise.all([p5.waitForNavigation({timeout:15000}).then(()=>1).catch(()=>0),p5.evaluate(()=>checkUpdate(false)).catch(()=>0)]).then(v=>v[0]);   /* 4 min plus tard : nouvel essai */
      await c5.close(); return {meta,gv,vs:vs.join(','),cache,mainV,mainC,clean:!/u=/.test(s1.q),tried:s1.k.startsWith('99999999|'),noLoop:!nav2,retry:!!nav3}; })();
    ok(up.meta===up.gv&&up.vs===up.gv&&(!up.mainV||up.mainV===up.gv||(+up.gv>+up.mainV&&up.cache!==up.mainC))&&up.clean&&up.tried&&up.noLoop&&up.retry,'Mises à jour : même numéro de version partout (nouveau numéro et nouveau cache à chaque version), un téléphone resté ouvert réessaie et recharge la page neuve',JSON.stringify(up));
    // intro courte et légère : le jeu s'ouvre tout seul en moins de 9 s ; sur un grand écran d'ordinateur, film dessiné en ~1,6 million de pixels au plus
    const ir=await (async()=>{ const c4=await b.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:2,serviceWorkers:'block'}); await c4.addInitScript(()=>{ window.SE_FORCE_INTRO=true; }); const p4=await c4.newPage();
      await c4.route('**/*',r=>r.request().url().startsWith('http://localhost')?r.continue():r.abort()); await p4.goto(`http://localhost:${PORT}/avion/index.html`); await p4.waitForSelector('#seIntro canvas'); const t0=Date.now();
      const px=await p4.evaluate(()=>{ const c=document.querySelector('#seIntro canvas'); return c.width*c.height; }); let dur=99; for(let k=0;k<120;k++){ await p4.waitForTimeout(100); if(!(await p4.evaluate(()=>!!document.getElementById('seIntro')))){ dur=(Date.now()-t0)/1000; break; } }
      await c4.close(); return {px,dur:+dur.toFixed(1)}; })();
    ok(ir.dur>0&&ir.dur<=2&&ir.px<=1.7e6,'Intro rapide : premier lancement en moins de 2 s, le jeu s’ouvre tout seul ensuite, image légère même sur grand écran',`ouverture du jeu après ${ir.dur} s, ${(ir.px/1e6).toFixed(2)} million(s) de pixels par image`);
    // intro quand on REPREND le jeu (iPhone : appli restée ouverte, retour après plus de 20 min) et « Revoir l'intro » :
    // le rattrapage de l'absence et la mise à jour attendent la fin du film ; un téléphone qui cale ne fait plus sauter de scènes
    const rp=await (async()=>{ const c6=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'}); const p6=await c6.newPage(); const e6=[]; p6.on('pageerror',e=>e6.push(e.message)); p6.on('dialog',d=>d.accept());
      await c6.route('**/*',r=>r.request().url().startsWith('http://localhost')?r.continue():r.abort()); await p6.goto(`http://localhost:${PORT}/avion/index.html`); await p6.waitForTimeout(1500);
      await p6.evaluate(()=>{ UI.ng=null; newGameModal(); UI.ng.hub='FIH'; }); await p6.click('[data-act="ngGo"]'); await p6.waitForTimeout(2500);
      await p6.evaluate(()=>{ try{ ACTIONS.guideSkip&&ACTIONS.guideSkip(); closeModal(); }catch(e){} S.speed='standard'; S.paused=false; window.__hid=false; window.__off=0; const _n=Date.now; Date.now=()=>_n()+window.__off; Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__hid});
        window.__cb=0; const of=window.fetch; window.fetch=(u,o)=>{ if(String(u).startsWith('index.html?cb')) window.__cb++; return of(u,o); }; });
      await p6.waitForTimeout(1500);
      const r=await p6.evaluate(async()=>{ window.SE_FORCE_INTRO=true; const o={}; const t0=S.time;
        window.seIntroPlay(); window.__hid=true; document.dispatchEvent(new Event('visibilitychange')); window.__off+=25*60000; window.__hid=false; document.dispatchEvent(new Event('visibilitychange'));
        o.film=!!document.getElementById('seIntro'); await new Promise(r=>setTimeout(r,1200)); checkUpdate(false); await new Promise(r=>setTimeout(r,300)); o.majPendantFilm=window.__cb;
        const a=seIntroT(), w=performance.now(); while(performance.now()-w<1500){} await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); o.saut=+(seIntroT()-a).toFixed(2);   /* le téléphone cale 1,5 s */
        let k=0; while(seIntroOn()&&k<300){ await new Promise(r=>setTimeout(r,50)); k++; } o.finAuto=k<300; o.jeuPendantFilm=+((S.time-t0)/HOUR).toFixed(2);
        k=0; while((S.time-t0)<20*HOUR&&k<200){ await new Promise(r=>setTimeout(r,100)); k++; } o.rattrapeApres=+((S.time-t0)/HOUR).toFixed(1); await new Promise(r=>setTimeout(r,1500)); o.majApres=window.__cb;
        try{ closeModal(); }catch(e){} document.querySelectorAll('#catchup').forEach(x=>x.remove());
        seIntroPlay(); o.revoir=!!document.getElementById('seIntro'); k=0; while(document.getElementById('seIntro')&&k<150){ await new Promise(r=>setTimeout(r,100)); k++; } o.revoirFin=k<150; o.vis=getComputedStyle(document.querySelector('#topbar')||document.body).visibility; return o; });
      r.errs=e6.slice(0,3); await c6.close(); return r; })();
    ok(rp.film&&rp.majPendantFilm===0&&rp.saut<=0.3&&rp.finAuto&&rp.jeuPendantFilm<1&&rp.rattrapeApres>=20&&rp.majApres>=1&&rp.revoir&&rp.revoirFin&&rp.vis==='visible'&&!rp.errs.length,'Intro lancée pendant la reprise du jeu : rattrapage et mise à jour après le film, pas de scène sautée si le téléphone cale, « Revoir l’intro » se termine seul',JSON.stringify(rp));
    // 3D sur iPhone (mode Minimal) : les quartiers autour de N'Djili (Masina) sont denses comme en vrai, en maisons simples
    const q3=await (async()=>{ const c7=await b.newContext({...devices['iPhone 13'],serviceWorkers:'block'}); const p7=await c7.newPage(); const e7=[]; p7.on('pageerror',e=>e7.push(e.message)); p7.on('dialog',d=>d.accept());
      await c7.route('**/*',r=>r.request().url().startsWith('http://localhost')?r.continue():r.abort()); await p7.goto(`http://localhost:${PORT}/avion/index.html`); await p7.waitForTimeout(1500);
      await p7.evaluate(()=>{ UI.ng=null; newGameModal(); UI.ng.hub='FIH'; }); await p7.click('[data-act="ngGo"]'); await p7.waitForTimeout(2500);
      await p7.evaluate(()=>{ try{ ACTIONS.guideSkip&&ACTIONS.guideSkip(); closeModal(); }catch(e){} open3D(); }); await p7.waitForTimeout(6000);
      const mmOv=pg=>pg.evaluate(()=>{ const m=document.getElementById('minimap'), h=document.getElementById('globeHud'); if(!m||!h) return -1; const a=m.getBoundingClientRect(); let n=0; for(const x of h.querySelectorAll('button')){ const q=x.getBoundingClientRect(); if(q.width&&q.right>a.left&&q.left<a.right&&q.bottom>a.top&&q.top<a.bottom) n++; } return n; }); const mmPhone=await mmOv(p7);
      await p7.evaluate(()=>G.viewer.camera.setView({destination:Cesium.Cartesian3.fromDegrees(15.40,-4.39,600),orientation:{heading:Cesium.Math.toRadians(60),pitch:Cesium.Math.toRadians(-18),roll:0}}));
      let r={}; for(let k=0;k<14;k++){ await p7.waitForTimeout(5000); r=await p7.evaluate(()=>{ const v=[...(G.osmFill||new Map()).values()]; return {maisons:v.reduce((t,s)=>t+(s.cnt||0),0),cases:v.length,mode:GQ.mode}; }); if(r.maisons>=1500) break; }
      r.panne503=await p7.evaluate(async()=>{ const had=!!document.getElementById('crashbox'); Promise.reject(new Cesium.RequestErrorEvent(503)); Promise.reject(new Cesium.RequestErrorEvent(502,'Bad Gateway')); await new Promise(r=>setTimeout(r,600)); const b=document.getElementById('crashbox'); return had?'cadre déjà là':b?'cadre rouge : '+b.textContent.slice(0,80):'ok'; });   /* panne d'un serveur (503) : pas de cadre « Erreur dans le jeu » */
      r.vraies=await p7.evaluate(async()=>{ const ix=await kinbIndex(); if(!ix) return 'pas d’index'; const F=0.0075, la=-4.392, lo=15.394, c={s:Math.floor(la/F)*F,w:Math.floor(lo/F)*F}; c.n=c.s+F; c.e=c.w+F;
        const L=await kinReal(c,5000); if(!L||L.length<1500) return 'trop peu : '+(L&&L.length); const m=0.0004; const out=L.filter(el=>{ const g=el.geometry[0]; return g.lat<c.s-m||g.lat>c.n+m||g.lon<c.w-m||g.lon>c.e+m; }).length;
        const ok5=L.every(el=>{ const g=el.geometry, z=g[g.length-1]; return g.length>=4&&Math.abs(g[0].lat-z.lat)<1e-9&&Math.abs(g[0].lon-z.lon)<1e-9; });   /* contour fermé (rectangles Overture ou vrais contours OpenCities) */ const cr=[...document.querySelectorAll('.cesium-credit-textContainer, .cesium-widget-credits, .cesium-credit-lightbox')].some(x=>/Overture/.test(x.textContent))||(G.viewer.creditDisplay._staticCredits||[]).some(x=>/Overture/.test(x.html||''));
        return ix.n>1200000&&out===0&&ok5&&cr?'ok':JSON.stringify({n:ix.n,out,ok5,cr}); });   /* vraies maisons de Kinshasa (Overture) : à leur place, dans leur case, crédits affichés */
      r.etiq=await p7.evaluate(()=>{ const V=G.viewer, t=V.clock.currentTime, L=V.entities.values.filter(e=>e.label); const txt=e=>String(e.label.text.getValue?e.label.text.getValue(t):e.label.text), dd=e=>{ const d=e.label.distanceDisplayCondition; return d&&(d.getValue?d.getValue(t):d); };
        const ap=L.find(e=>/^✈ FIH/.test(txt(e))), ae=L.find(e=>/Aérogare de N/.test(txt(e))), vn=L.find(e=>/^Vols nationaux/.test(txt(e))); if(!ap||!ae||!vn) return 'manque '+[!ap&&'nom FIH',!ae&&'aérogare',!vn&&'vols nationaux'].filter(Boolean).join(',');
        const h=e=>Cesium.Cartographic.fromCartesian(e.position.getValue(t)).height; if(dd(ap).near<2000) return 'nom FIH visible sur les pistes'; const hubL=L.filter(e=>txt(e)==='Kinshasa'&&e.point); if(hubL.some(e=>dd(e).near<10000)) return 'nom de ville du hub écrit sur les pistes'; if(h(ae)-h(vn)<15) return 'étiquettes aérogare / jetée trop proches'; return 'ok'; });   /* étiquettes 3D lisibles : plus de textes superposés sur l'aéroport */
      r.ndj=await p7.evaluate(()=>['termV-850','tower','hangar-110','hangar-240'].filter(k=>AP3D.models.has(k)).length);   /* N'Djili : aérogare en vagues, tour ronde et hangars construits */
      // aérogare : le bandeau des annonces reste compact et laisse passer les doigts
      await p7.evaluate(()=>{ try{ close3D&&close3D(); }catch(e){} }); await p7.evaluate(async()=>{ TM.code=null; tmOpen('FIH'); await new Promise(r=>setTimeout(r,2500)); });
      const an=await p7.evaluate(()=>{ const b=document.getElementById('tmAnn'); b.innerHTML='<div class="a1">📢 Dernier appel pour le vol ET846 à destination de Mbuji-Mayi. Présentez-vous immédiatement porte E19.</div><div class="a2">🇬🇧 Final call for flight ET846 to Mbuji-Mayi, gate E19.</div>'; b.hidden=false; const h=b.getBoundingClientRect().height, pe=getComputedStyle(b).pointerEvents; b.hidden=true; return {h:Math.round(h),pe}; });
      r.bandeau=an; r.mmPhone=mmPhone; r.errs=e7.slice(0,3); await c7.close();
      // ordinateur : la barre de boutons de la 3D fait plusieurs rangées et ne doit plus recouvrir la mini-carte « Où suis-je ? »
      const c8=await b.newContext({viewport:{width:1200,height:720},serviceWorkers:'block'}); const p8=await c8.newPage(); p8.on('pageerror',e=>r.errs.push(e.message)); p8.on('dialog',d=>d.accept()); await c8.route('**/*',q=>q.request().url().startsWith('http://localhost')?q.continue():q.abort());
      await p8.goto(`http://localhost:${PORT}/avion/index.html`); await p8.waitForTimeout(1500); await p8.evaluate(()=>{ UI.ng=null; newGameModal(); UI.ng.hub='FIH'; }); await p8.click('[data-act="ngGo"]'); await p8.waitForTimeout(2500);
      await p8.evaluate(()=>{ try{ ACTIONS.guideSkip&&ACTIONS.guideSkip(); closeModal(); }catch(e){} open3D(); }); await p8.waitForTimeout(7000); r.mmPC=await mmOv(p8); await c8.close(); return r; })();
    ok(q3.maisons>=1500&&q3.mode==='l'&&q3.bandeau.h<=62&&q3.bandeau.pe==='none'&&q3.mmPhone===0&&q3.mmPC===0&&q3.ndj===4&&q3.etiq==='ok'&&q3.vraies==='ok'&&q3.panne503==='ok'&&!q3.errs.length,'3D iPhone : une panne de serveur (503) n’affiche plus « Erreur dans le jeu » ; vraies maisons de Kinshasa (1,27 million, Overture), N’Djili avec son aérogare en vagues, sa tour et ses hangars, étiquettes sans chevauchement ; quartiers de Masina denses (maisons simples, une seule forme par case) ; mini-carte jamais cachée par les boutons (iPhone et ordinateur) ; aérogare : bandeau des annonces compact qui ne cache plus les avions',JSON.stringify(q3));
    ok(!errs.length,'Aucune erreur JavaScript dans le jeu',errs.slice(0,3).join(' | '));

    // 8 bis. construire un aéroport dans son pays (et pas à l'étranger), y ouvrir une ligne, racheter un aéroport, photo dans l'aérogare
    const ma=await p.evaluate(async()=>{ const o={}; let msg=''; const T=window.toast; window.toast=m=>{ msg=String(m); }; myApPicked(48.85,2.35); o.refusEtranger=/pas dans votre pays/.test(msg); window.toast=T; try{ closeModal(); }catch(e){}
      const m=myApBuild('m','Ville test','Aéroport test',-5.2,21.4); o.lance=typeof m==='object'; o.immediat=!!AP(m.code)&&m.ok&&m.done<=S.time; o.ouvert=!!AP(m.code)&&AIRPORT_CODES.includes(m.code)&&runwaysOf(m.code).length>0; { let red=0, rw=0; try{ myApMap(); _myApLayer.eachLayer(l=>{ if(l instanceof L.CircleMarker&&l.options.fillColor==='#dc2626') red++; else if(l instanceof L.Polyline) rw++; }); }catch(e){} o.pointRouge=red>0; o.piste=rw>0; }
      const ac=addAircraft('A20N',{hub:'FIH'}); for(let j=0;j<3;j++) S.pilots.push(makePilot(['A320'])); S.staff.pnc=(S.staff.pnc||0)+60; const rt=openLine(['FIH',m.code]); ac.readyAt=0; o.vol=dispatchRoute(ac,rt,1,S.time)||'ok';
      TM.code=null; tmOpen(m.code); await new Promise(r=>setTimeout(r,1500)); o.aerogare=(TM.ppl||[]).length; tmClose();
      const c0=S.cash; o.rachat=myApBuy('LAD')===true&&S.cash<c0;
      const cv=document.createElement('canvas'); cv.width=40; cv.height=50; cv.getContext('2d').fillRect(0,0,40,50); localStorage.setItem('se-appic-FIH',cv.toDataURL('image/jpeg')); TM.picImg=null; TM.code=null; tmOpen('FIH'); await new Promise(r=>setTimeout(r,2000)); o.photo=!!(TM.picImg&&TM.picImg.ok); tmClose(); localStorage.removeItem('se-appic-FIH'); o.code=m.code; return o; });
    ok(ma.refusEtranger&&ma.lance&&ma.immediat&&ma.pointRouge&&ma.piste&&ma.ouvert&&ma.vol==='ok'&&ma.aerogare>0&&ma.rachat&&ma.photo,'Mes aéroports : construire tout de suite (refusé à l’étranger), point rouge et piste sur la carte, voler, racheter, photo',JSON.stringify(ma));

    // 9. sauvegarde puis rechargement (comme quand on ferme et rouvre le jeu) : tout doit continuer sans erreur
    await p.evaluate(()=>{ for(const R of S.rivals||[]) for(const r of R.routes||[]){ const K=rivalSched(r); if(K) for(let i=0;i<K.nP;i++) for(let t=S.time;t<S.time+DAY;t+=20*MIN) rivalPos(r,i,t); } save(); });
    const e0=errs.length; await p.reload(); await p.waitForTimeout(4000);
    const rl=await p.evaluate(async()=>{ const o={}; o.loaded=!!(typeof S!=='undefined'&&S&&S.fleet&&S.fleet.length); o.myAp=(S.myAp||[]).every(m=>!!AP(m.code))&&(S.myAp||[]).length>0; let n=0;
      for(const R of S.rivals||[]) for(const r of R.routes||[]){ const K=rivalSched(r); if(!K) continue; for(let i=0;i<K.nP;i++) for(let t=S.time;t<S.time+DAY;t+=15*MIN){ rivalPos(r,i,t); n++; } }
      o.n=n; try{ closeModal(); }catch(e){} TM.code=null; tmOpen('FIH'); await new Promise(r=>setTimeout(r,2500)); o.vis=(TM.pts||[]).length; tmClose(); return o; });
    ok(rl.loaded&&rl.myAp&&rl.vis>50&&errs.length===e0,'Après sauvegarde et rechargement : carte, 3D et aérogare sans erreur',`${rl.n} positions calculées, ${rl.vis} passagers visibles${errs.length>e0?' · '+errs.slice(e0,e0+2).join(' | '):''}`);

    // 10. heure de pointe à votre hub : beaucoup de gros porteurs de votre compagnie → assez de comptoirs, pas d'attente interminable à l'enregistrement
    const pk=await p.evaluate(()=>{ let t=S.time; while(new Date(t+HOUR).getUTCDay()!==5) t+=DAY; t+=(((20.5-ahLocalHour('FIH',t))+24)%24)*HOUR; const T0=S.time; S.time=t-3*HOUR;
      const D=['BZV','LAD','NBO','ADD','JNB','FBM','GOM','FKI','MJM','KGA','CDG','BRU','DLA','LOS','ACC','ABJ','DKR','CMN','DXB','IST']; S.staff.pnc=(S.staff.pnc||0)+900;
      for(let k=0;k<20;k++){ try{ const ac=addAircraft(k%2?'B77W':'A388',{hub:'FIH'}); for(let j=0;j<4;j++) S.pilots.push(makePilot([modelOf(ac).fam])); let rt=S.routes.find(x=>x.stops.join()==='FIH,'+D[k]); if(!rt) rt=openLine(['FIH',D[k]]); if(!rt||!rt.stops) continue; ac.readyAt=0; dispatchRoute(ac,rt,1,t-60*MIN+k*6*MIN); }catch(e){} }
      S.time=t; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); let mx=0, own=0, missed=0, n=0;
      for(const g of TM.L.ckGroups){ const list=[].concat(...g.fl.map(x=>x._ckL||[])); for(const o of list) mx=Math.max(mx,o.start-o.arr); if(g.A.own) own=list.length; }
      let late=0; for(const g of [...TM.L.deps,...TM.L.later]) for(const x of g.sched){ n++; if(x.late){ late++; continue; } if((x.ckArr!=null?x.ckArr:x.ckStart)>g.f.D.ci.close+MIN) missed++; }   /* déjà dans la file à la fermeture : enregistré quand même (comme en vrai) */ S.time=T0; return {mx:Math.round(mx/MIN),own,missed,n,late}; });
    ok(pk.own>400&&pk.mx<=45&&pk.missed===0,'Heure de pointe à votre hub : assez de comptoirs d’enregistrement',`${pk.own} passagers de votre compagnie, attente maximale ${pk.mx} min, ${pk.missed} vol(s) manqué(s) à cause de la file sur ${pk.n}`);
    ok(pk.late>0&&pk.late<pk.n*0.22,'Certains passagers ratent leur vol (arrivés trop tard : embouteillages, pluie, imprévus)',`${pk.late} passager(s) arrivé(s) trop tard sur ${pk.n} (${(pk.late/pk.n*100).toFixed(1)} %)`);
    // 11. N'Djili sur plusieurs jours : les avions qui passent la nuit gardent leur poste, jamais deux avions au même poste (même après 1, 2, 3… jours de jeu)
    const md=await p.evaluate(()=>{ window._ovInfo=(o,arr,T0)=>{ try{ const f=o.f, code='FIH'; if(!f.rr) return {fn:f.fn,own:1,x:Math.round(arr?o.door.x:o.stand.x)}; const t=arr?f.D.arr:f.D.P-MIN, rk=rgOwner(f.rr)+f.rr.a+f.rr.b, x=rgBlockX(code,t), en=[];
        for(let xx=x;xx>=x-2;xx--){ const Lb=rivGateBlock(code,xx,true).get(rk+'|'+f.ri); if(Lb) for(const v of Lb) if(Math.abs(v.s-t)<20*HOUR) en.push([xx-x,Math.round((v.s-T0)/MIN),Math.round((v.e-T0)/MIN),v.k]); }
        return {fn:f.fn,arr,t:Math.round((t-T0)/MIN),k:rivGateK(code,f.rr,f.ri,t),x:Math.round(arr?o.door.x:o.stand.x),en}; }catch(e){ return {err:e.message}; } }; let ov=0, pairs=0, days=0, ex=[]; const T00=S.time;
      for(let it=0;it<8;it++){ S.time=T00+(it+1)*(10*HOUR+37*MIN); const T0=S.time; TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const L=TM.L;
        for(let t=T0;t<T0+3*HOUR;t+=15*MIN){ const P=[]; for(const d of L.deps){ const q=tmDepPlane(d,t); if(q&&q.at) P.push([d.stand.x,d.stand.y,d.f.reg,d.f.fn,d,0]); } for(const a of L.arrs){ const q=tmArrPlane(a,t); if(q&&q.at) P.push([a.door.x,a.sy,a.f.reg,a.f.fn,a,1]); }
          for(let i=0;i<P.length;i++) for(let j=i+1;j<P.length;j++){ pairs++; if(Math.abs(P[i][0]-P[j][0])<60&&P[i][1]===P[j][1]&&P[i][2]!==P[j][2]){ ov++; if(ex.length<2) ex.push(JSON.stringify({it,dt:Math.round((t-T0)/MIN),A:_ovInfo(P[i][4],P[i][5],T0),B:_ovInfo(P[j][4],P[j][5],T0)})); } } } }
      days=((S.time-T00)/DAY).toFixed(1); S.time=T00; return {ov,pairs,days,ex,carry:!!(S.rgCarry&&S.rgCarry.FIH)}; });
    ok(md.ov===0&&md.pairs>1000&&md.carry,'N’Djili sur plusieurs jours : jamais deux avions au même poste, les avions de la nuit gardent leur place',`${md.ov} chevauchement(s) sur ${md.pairs} sur ${md.days} jours ${md.ex.join(' ')}`);
    // 12. N'Djili : personne ne reste planté dans un passage (no-show assis en salle d'attente) ; aucun avion, ailes comprises, ne déborde sur le bâtiment (aussi avec l'aéroport agrandi)
    const nb=await p.evaluate(()=>{ const T00=S.time, A=AP('FIH'), xp0=A.xp, gx0=A.gatesX, o={ns:0,nsBad:0,jam:0,srcN:0,src:0,ex:'',exP:''};
      const scan=(it)=>{ S.time=T00+it*(5*HOUR+11*MIN); TM.code='FIH'; TM.th=null; TM.cache={}; TM.built=0; tmBuild(); const L=TM.L;
        for(const q of TM.ppl){ const K=q.K, last=K[K.length-1]; if(/ne s’est pas présenté/.test(last.st)){ o.ns++; if(!last.sit||(Math.abs(last.x)<40&&Math.abs(last.y-401)<20)){ o.nsBad++; if(!o.ex) o.ex=JSON.stringify(last); } } }
        for(let t=S.time;t<S.time+3*HOUR;t+=4*MIN){ for(const q of TM.ppl){ const a=tmAt(q.K,t); if(!a||a.sit||a.q||a.walk) continue; if(Math.abs(a.x)<40&&Math.abs(a.y-401)<20) o.jam++; }
          const chk=(pl,f)=>{ if(!pl) return; o.srcN++; if(tmPlaneLow(Math.min(pl.y,-42),pl.a,tmPSc(f))>-6){ o.src++; if(!o.exP) o.exP=f.fn+' '+Math.round(pl.x)+','+Math.round(pl.y)+' a='+(pl.a||0).toFixed(2); } };
          for(const d of L.deps) chk(tmDepPlane(d,t),d.f); for(const a of L.arrs) chk(tmArrPlane(a,t),a.f); for(const d of L.taxi||[]) chk(tmDepPlane(d,t),d.f); } };
      try{ for(let it=0;it<3;it++) scan(it); A.xp=4; A.gatesX=XP_STEPS.slice(0,4).reduce((t,x)=>t+x.gates,0); xpRefresh('FIH'); scan(3); }finally{ A.xp=xp0; A.gatesX=gx0; xpRefresh('FIH'); }
      const g=document.createElement('canvas').getContext('2d'); let ty=null; const tr=g.translate.bind(g); g.translate=(x,y)=>{ if(ty==null) ty=y; return tr(x,y); }; o.syn=-99; for(let a=0;a<6.28;a+=0.2) for(const sc of [0.5,0.66,1]){ ty=null; g.setTransform(1,0,0,1,0,0); window.tmPlane(g,0,-20,'#fff',a,sc); o.syn=Math.max(o.syn,tmPlaneLow(ty,a,sc)); }   /* toutes les orientations (avion en biais à la jonction des deux ailes, capture iPhone) */
      S.time=T00; TM.built=0; return o; });
    ok(nb.nsBad===0&&nb.ns>5&&nb.jam===0,'N’Djili : les passagers absents à l’embarquement attendent assis, plus personne planté à l’entrée de l’aile d’embarquement ou au guichet',`${nb.ns} absent(s), ${nb.nsBad} debout dans un passage, ${nb.jam} personne(s) immobile(s) à l’entrée de l’aile ${nb.ex}`);
    ok(nb.src===0&&nb.srcN>500&&nb.syn<=-5.99,'Aucun avion (bouts d’aile compris) ne déborde sur le bâtiment, même avec N’Djili agrandi',`${nb.src} position(s) dans le bâtiment sur ${nb.srcN}, avion de travers contre la façade ramené à y=${(nb.syn||0).toFixed(1)} ${nb.exP}`);
  }catch(e){ ok(false,'Le test lui-même a planté',e.message); }
  finally{ try{ b&&await b.close(); }catch(e){} srv.close(); console.log(fails?`\n❌ ${fails} contrôle(s) en échec : NE PAS mettre en ligne.`:'\n✅ Tous les contrôles sont bons.'); process.exit(fails?1:0); }
})();

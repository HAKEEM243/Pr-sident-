/* =========================================================
   Hakvision Empire — 🎬 scénario d'ouverture
   Un petit film d'environ 6 secondes avant le jeu (il s'ouvre ensuite tout seul) :
   l'aube sur la ville → l'avion de la compagnie décolle
   → au-dessus des nuages → les lignes partent de
   votre hub vers le monde → titre « Hakvision Empire » et « Jouer ».
   « Passer » à tout moment ; « Ne plus montrer » à la fin.
   Tout est dessiné par le jeu (aucune image externe).
   ========================================================= */
(function(){
  'use strict';
  var OFF='se-intro-off';
  function off(){ try{ return localStorage.getItem(OFF)==='1'; }catch(e){ return false; } }
  // jeux automatisés (contrôles avant mise en ligne) : pas de film, sauf si on le demande
  function canAuto(){ return !off()&&!(navigator.webdriver&&!window.SE_FORCE_INTRO); }
  function seenRecently(){ try{ return Date.now()-(+sessionStorage.getItem('se-intro-at')||0)<20*60000; }catch(e){ return false; } }   // pas de film à chaque mise à jour automatique
  var root=document.documentElement; if(canAuto()&&!seenRecently()) root.classList.add('se-intro');
  var st=document.createElement('style');
  st.textContent='html.se-intro body>*:not(#seIntro){visibility:hidden}'+
    '#seIntro{position:fixed;inset:0;z-index:2147483000;background:#020617;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}'+
    '#seIntro canvas{position:absolute;inset:0;width:100%;height:100%}'+
    '#seIntro .sk{position:absolute;right:calc(14px + env(safe-area-inset-right));top:calc(14px + env(safe-area-inset-top));z-index:3;background:rgba(15,23,42,.55);color:#e2e8f0;border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:8px 14px;font:600 14px system-ui;cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}'+
    '#seIntro .end{position:absolute;left:0;right:0;bottom:calc(9% + env(safe-area-inset-bottom));z-index:3;display:flex;flex-direction:column;align-items:center;gap:12px;opacity:0;transition:opacity .8s;pointer-events:none}'+
    '#seIntro .end.on{opacity:1;pointer-events:auto}'+
    '#seIntro .go{background:linear-gradient(180deg,#fde047,#eab308);color:#111827;border:0;border-radius:16px;padding:15px 44px;font:800 20px system-ui;letter-spacing:.5px;box-shadow:0 10px 30px rgba(234,179,8,.45);cursor:pointer;animation:sePulse 1.6s ease-in-out infinite}'+
    '#seIntro .no{background:none;border:0;color:#94a3b8;font:500 13px system-ui;text-decoration:underline;cursor:pointer}'+
    '@keyframes sePulse{50%{transform:scale(1.06);box-shadow:0 14px 40px rgba(234,179,8,.65)}}';
  document.head.appendChild(st);

  // SC accélère tout le film d'un coup (repères de temps internes inchangés) : 17,5 s → 6 s, puis le jeu s'ouvre tout seul
  var D=17.5, SC=2.9, p3d=null, t0=0, lastF=0, clk=0, warm=0, raf=0, done=false, cv, g, W=0, H=0, DPR=1, ov, endBox;
  var LOGO=new Image(); LOGO.src='img/logo-hakvision.png';   // le logo du jeu (ouverture et titre final)
  function logoOk(){ return LOGO.complete&&LOGO.naturalWidth>0; }
  function drawLogo(cx,cy,size,alpha,shine){ if(!logoOk()||alpha<=0) return; g.save(); g.globalAlpha=alpha; var gl=g.createRadialGradient(cx,cy,size*0.1,cx,cy,size*0.75); gl.addColorStop(0,'rgba(250,204,21,.35)'); gl.addColorStop(1,'rgba(250,204,21,0)'); g.fillStyle=gl; g.fillRect(cx-size,cy-size,size*2,size*2);   // halo doré
    g.shadowColor='rgba(0,0,0,.55)'; g.shadowBlur=size*0.06; g.shadowOffsetY=size*0.02; g.drawImage(LOGO,cx-size/2,cy-size/2,size,size); g.shadowColor='transparent';
    if(shine!=null&&shine>=0&&shine<=1){ g.globalCompositeOperation='source-atop'; var sx=cx-size*0.7+shine*size*1.4, sg2=g.createLinearGradient(sx-size*0.12,0,sx+size*0.12,0); sg2.addColorStop(0,'rgba(255,255,255,0)'); sg2.addColorStop(0.5,'rgba(255,255,255,.55)'); sg2.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=sg2; g.fillRect(cx-size/2,cy-size/2,size,size); }   // reflet qui passe
    g.restore(); }
  var stars=[], lights=[], clouds=[], seeded=false;
  function rnd(i){ var x=Math.sin(i*127.1+311.7)*43758.5453; return x-Math.floor(x); }
  function clamp(v,a,b){ return v<a?a:v>b?b:v; }
  function ease(x){ x=clamp(x,0,1); return x*x*(3-2*x); }
  function seg(t,a,b){ return clamp((t-a)/(b-a),0,1); }
  function lerp(a,b,k){ return a+(b-a)*k; }
  function mix(c1,c2,k){ var a=parseInt(c1.slice(1),16), b=parseInt(c2.slice(1),16); var r=Math.round(lerp(a>>16,b>>16,k)), gg=Math.round(lerp((a>>8)&255,(b>>8)&255,k)), bb=Math.round(lerp(a&255,b&255,k)); return 'rgb('+r+','+gg+','+bb+')'; }

  function resize(){ // film dessiné à la résolution de l'écran : sur un téléphone, 1,5× suffit largement
    // et divise par ~1,8 le nombre de pixels à peindre à chaque image (cause principale des saccades).
    var touch=/iphone|ipad|android|mobile/i.test(navigator.userAgent)||(window.matchMedia&&matchMedia('(pointer:coarse)').matches);
    W=window.innerWidth; H=window.innerHeight; DPR=Math.min(touch?1.5:1.25,window.devicePixelRatio||1); if(W*H*DPR*DPR>1.6e6) DPR=Math.max(0.75,Math.sqrt(1.6e6/(W*H)));   /* grand écran d'ordinateur : au plus ~1,6 million de pixels par image (le film reste fluide) */ cv.width=Math.round(W*DPR); cv.height=Math.round(H*DPR); g.setTransform(DPR,0,0,DPR,0,0);
    if(!seeded){ seeded=true; for(var i=0;i<140;i++) stars.push([rnd(i),rnd(i+500)*0.62,0.4+rnd(i+900)*1.3]); for(i=0;i<170;i++) lights.push([rnd(i+50),rnd(i+77),rnd(i+99)]); for(i=0;i<16;i++) clouds.push([rnd(i+300),0.35+rnd(i+333)*0.55,0.6+rnd(i+366)*1.2]); } }

  // avion vu de côté, livrée Hakvision : fuselage blanc, nez bleu nuit, bande or, emblème H sur la dérive
  function plane(x,y,s,tilt){ g.save(); g.translate(x,y); g.rotate(tilt||0); g.scale(s,s);
    g.fillStyle='rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(4,30,120,9,0,0,6.283); g.fill();
    // aile arrière (côté opposé)
    g.fillStyle='#cbd5e1'; g.beginPath(); g.moveTo(-10,4); g.lineTo(-60,-22); g.lineTo(-48,-22); g.lineTo(18,2); g.closePath(); g.fill();
    // dérive : blanche, cercle bleu et étoile jaune
    g.fillStyle='#f8fafc'; g.strokeStyle='#cbd5e1'; g.lineWidth=1; g.beginPath(); g.moveTo(-96,-6); g.lineTo(-122,-58); g.lineTo(-104,-58); g.lineTo(-70,-8); g.closePath(); g.fill(); g.stroke();
    g.fillStyle='#1e3a8a'; g.beginPath(); g.arc(-104,-38,9,0,6.283); g.fill();
    g.fillStyle='#f5c542'; g.font='900 11px system-ui'; g.textAlign='center'; g.fillText('H',-104,-34); g.textAlign='left';   // emblème Hakvision
    // fuselage
    g.save(); g.beginPath(); g.moveTo(-118,-6); g.quadraticCurveTo(-112,-15,-90,-15); g.lineTo(84,-15); g.quadraticCurveTo(118,-14,128,2); g.quadraticCurveTo(118,15,84,15); g.lineTo(-86,15); g.quadraticCurveTo(-108,13,-118,-6); g.closePath();
    var fz=g.createLinearGradient(0,-15,0,15); fz.addColorStop(0,'#ffffff'); fz.addColorStop(0.55,'#f1f5f9'); fz.addColorStop(1,'#cbd5e1'); g.fillStyle=fz; g.fill(); g.clip();
    // avant bleu ciel, avec la bande diagonale jaune-rouge-jaune
    g.fillStyle='#1e3a8a'; g.beginPath(); g.moveTo(30,-16); g.lineTo(140,-16); g.lineTo(140,16); g.lineTo(12,16); g.closePath(); g.fill();
    g.fillStyle='#f5c542'; g.beginPath(); g.moveTo(21,-16); g.lineTo(30,-16); g.lineTo(12,16); g.lineTo(3,16); g.closePath(); g.fill();
    g.fillStyle='#fef3c7'; g.beginPath(); g.moveTo(11,-16); g.lineTo(21,-16); g.lineTo(3,16); g.lineTo(-7,16); g.closePath(); g.fill();
    g.fillStyle='#f5c542'; g.beginPath(); g.moveTo(5,-16); g.lineTo(11,-16); g.lineTo(-7,16); g.lineTo(-13,16); g.closePath(); g.fill();
    // hublots et cockpit
    g.fillStyle='#0f172a'; for(var i=0;i<22;i++){ var wx=-84+i*7.6; g.beginPath(); if(g.roundRect) g.roundRect(wx,-7,3.6,4.6,1.6); else g.rect(wx,-7,3.6,4.6); g.fill(); }
    g.beginPath(); g.moveTo(104,-9); g.lineTo(117,-8); g.lineTo(121,-3); g.lineTo(106,-4); g.closePath(); g.fill();
    var sh=g.createLinearGradient(0,-15,0,0); sh.addColorStop(0,'rgba(255,255,255,.55)'); sh.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=sh; g.fillRect(-130,-15,270,13);
    g.restore();
    g.strokeStyle='rgba(15,23,42,.25)'; g.lineWidth=0.8; g.beginPath(); g.moveTo(-118,-6); g.quadraticCurveTo(-112,-15,-90,-15); g.lineTo(84,-15); g.quadraticCurveTo(118,-14,128,2); g.quadraticCurveTo(118,15,84,15); g.lineTo(-86,15); g.quadraticCurveTo(-108,13,-118,-6); g.stroke();
    // empennage horizontal
    g.fillStyle='#e2e8f0'; g.beginPath(); g.moveTo(-96,-2); g.lineTo(-128,-12); g.lineTo(-120,-12); g.lineTo(-84,-1); g.closePath(); g.fill();
    // aile et réacteur
    g.fillStyle='#e2e8f0'; g.strokeStyle='#94a3b8'; g.beginPath(); g.moveTo(-6,6); g.lineTo(-58,40); g.lineTo(-44,41); g.lineTo(30,8); g.closePath(); g.fill(); g.stroke();
    var eg=g.createLinearGradient(0,10,0,30); eg.addColorStop(0,'#1e40af'); eg.addColorStop(1,'#1e3a8a'); g.fillStyle=eg; g.beginPath(); if(g.roundRect) g.roundRect(-8,14,40,15,7); else g.rect(-8,14,40,15); g.fill();
    g.fillStyle='#0f172a'; g.beginPath(); g.ellipse(32,21.5,3,7,0,0,6.283); g.fill();
    g.restore(); }

  function ts0(){ return Math.round(clamp(Math.min(W,H)*0.13,40,96)); }   // hauteur du titre
  function caption(txt,k,y,size){ if(k<=0) return; g.save(); g.globalAlpha=k; g.textAlign='center'; g.font='700 '+size+'px system-ui,-apple-system,sans-serif'; g.fillStyle='rgba(2,6,23,.55)'; g.fillText(txt,W/2+1.5,y+2); g.fillStyle='#f8fafc'; g.fillText(txt,W/2,y); g.restore(); }
  function wrapCap(txt,k,y,size){ var words=txt.split(' '), lines=[''], max=W*0.86; g.font='700 '+size+'px system-ui'; for(var i=0;i<words.length;i++){ var tt=(lines[lines.length-1]+' '+words[i]).trim(); if(g.measureText(tt).width>max&&lines[lines.length-1]) lines.push(words[i]); else lines[lines.length-1]=tt; } for(i=0;i<lines.length;i++) caption(lines[i],k,y+i*size*1.25,size); }

  function frame(now){ if(done) return; raf=requestAnimationFrame(frame);
    // horloge du film : chaque image avance d'au plus 1/20 s, même si le téléphone a calé (reprise du jeu, rattrapage, 3D) :
    // le film ralentit un instant au lieu de sauter des scènes entières ; il ne démarre qu'après 2 images régulières
    if(!t0){ t0=now; lastF=now; return; } var dF=now-lastF; lastF=now; if(warm<2){ if(dF<80) warm++; else warm=0; if(warm<2) return; } clk+=Math.min(dF,50); var t=clk/1000*SC;
    try{ if(typeof G!=='undefined'&&G&&G.viewer&&!G.viewer.isDestroyed()&&G.viewer.useDefaultRenderLoop){ G.viewer.useDefaultRenderLoop=false; p3d=G.viewer; } }catch(e){}   /* la 3D cachée derrière le film ne calcule plus d'images pendant l'intro */
    var u=Math.min(W,H), horizon=H*0.66;
    // ciel : nuit → aube dorée → plein jour
    var dawn=ease(seg(t,1.5,6.5)), day=ease(seg(t,6.5,10.5));
    var top=day>0?mix('#1e3a8a','#2563eb',day):mix('#020617','#1e3a8a',dawn), midc=day>0?mix('#f97316','#7dd3fc',day):mix('#0f172a','#f97316',dawn), low=day>0?mix('#fde68a','#e0f2fe',day):mix('#1e293b','#fde68a',dawn);
    var sky=g.createLinearGradient(0,0,0,H); sky.addColorStop(0,top); sky.addColorStop(0.6,midc); sky.addColorStop(0.8,low); g.fillStyle=sky; g.fillRect(0,0,W,H);
    // étoiles (s'effacent avec l'aube)
    var sa=1-dawn; if(sa>0){ g.fillStyle='#fff'; for(var i=0;i<stars.length;i++){ var s=stars[i]; g.globalAlpha=sa*(0.5+0.5*Math.sin(t*2+i)); g.fillRect(s[0]*W,s[1]*H,s[2],s[2]); } g.globalAlpha=1; }
    // soleil
    var sunY=lerp(horizon+u*0.08,horizon-u*0.36,ease(seg(t,1.8,11))); var sg=g.createRadialGradient(W*0.72,sunY,0,W*0.72,sunY,u*0.45); sg.addColorStop(0,'rgba(255,237,160,'+(0.95*dawn)+')'); sg.addColorStop(0.12,'rgba(253,186,116,'+(0.7*dawn)+')'); sg.addColorStop(1,'rgba(253,186,116,0)'); g.fillStyle=sg; g.fillRect(0,0,W,H);
    // scènes 1-2 : Kinshasa, le fleuve, la piste de N'Djili
    var groundK=1-ease(seg(t,8.2,9.6));
    if(groundK>0){ g.save(); g.globalAlpha=groundK; var lift=(1-groundK)*H*0.5; g.translate(0,lift);
      g.fillStyle=mix('#020617','#14532d',dawn*0.7); g.beginPath(); g.moveTo(0,horizon); for(var x=0;x<=W;x+=W/24) g.lineTo(x,horizon-6-Math.sin(x*0.013)*8-rnd(x)*10); g.lineTo(W,H); g.lineTo(0,H); g.fill();   // collines
      g.fillStyle=mix('#0b1325','#0e7490',dawn*0.8); g.beginPath(); g.moveTo(0,horizon+H*0.05); g.bezierCurveTo(W*0.3,horizon+H*0.02,W*0.6,horizon+H*0.1,W,horizon+H*0.06); g.lineTo(W,horizon+H*0.12); g.bezierCurveTo(W*0.6,horizon+H*0.16,W*0.3,horizon+H*0.08,0,horizon+H*0.11); g.fill();   // le fleuve Congo
      for(i=0;i<lights.length;i++){ var l=lights[i]; var lx=l[0]*W, ly=horizon-2-l[1]*H*0.07; g.fillStyle='rgba(253,224,71,'+((1-day)*(0.35+0.65*Math.abs(Math.sin(t*1.7+i))))+')'; g.fillRect(lx,ly,1.6,1.6); }   // lumières de la ville
      for(i=0;i<9;i++){ var bx=W*(0.05+i*0.11), bh=H*(0.03+rnd(i+700)*0.06); g.fillStyle=mix('#020617','#334155',dawn*0.6); g.fillRect(bx,horizon-bh,W*0.05,bh); }   // immeubles de Gombe
      var ry=H*0.86; g.fillStyle=mix('#111827','#374151',dawn); g.fillRect(0,ry-H*0.03,W,H*0.06); g.fillStyle='rgba(248,250,252,.85)'; for(x=((-t*260)%60+60)%60-60;x<W;x+=60) g.fillRect(x,ry-1,30,2);   // piste
      g.fillStyle='rgba(250,204,21,.9)'; for(x=8;x<W;x+=40) g.fillRect(x,ry-H*0.03,3,3);
      g.restore(); }
    // nuages (scène 3)
    var ck=ease(seg(t,7.5,9.5))*(1-ease(seg(t,12.6,13.6)));
    if(ck>0){ for(i=0;i<clouds.length;i++){ var c=clouds[i], cx=((c[0]*W*1.4-t*90*c[2])%(W*1.4)+W*1.4)%(W*1.4)-W*0.2, cy=c[1]*H; g.globalAlpha=ck*0.85; g.fillStyle='#ffffff'; g.beginPath(); g.ellipse(cx,cy,u*0.16*c[2],u*0.045*c[2],0,0,6.283); g.ellipse(cx+u*0.08*c[2],cy-u*0.025*c[2],u*0.09*c[2],u*0.05*c[2],0,0,6.283); g.fill(); } g.globalAlpha=1; }
    // l'avion : roule, décolle, monte, puis s'éloigne
    var px, py, ps=u/520, pt=0;
    if(t<3.4){ px=-W*0.3; py=H*0.86-30*ps; }
    else if(t<6.2){ var k1=ease(seg(t,3.4,6.2)); px=lerp(-W*0.3,W*0.42,k1); py=H*0.86-30*ps; }
    else if(t<9.4){ var k2=seg(t,6.2,9.4); px=lerp(W*0.42,W*0.55,k2); py=lerp(H*0.86-30*ps,H*0.45,ease(k2)); pt=-0.22*Math.sin(Math.PI*Math.min(1,k2*1.4))-0.06; }
    else if(t<13){ var k3=seg(t,9.4,13); px=lerp(W*0.55,W*0.5,k3)+Math.sin(t*1.3)*6; py=H*0.45+Math.sin(t*1.1)*8; pt=-0.04+Math.sin(t*0.9)*0.02; }
    else { var k4=ease(seg(t,13,14.6)); px=lerp(W*0.5,W*1.4,k4); py=lerp(H*0.45,H*0.1,k4); pt=-0.25*k4; ps*=1-0.5*k4; }
    var mapK=ease(seg(t,12.8,13.8));
    // scène 4 : les lignes partent de Kinshasa vers le monde
    if(mapK>0){ g.save(); g.globalAlpha=mapK*0.92; g.fillStyle='#020617'; g.fillRect(0,0,W,H); g.globalAlpha=mapK;
      var cx0=W/2, cy0=H*0.44, R=u*0.36; var gl=g.createRadialGradient(cx0-R*0.3,cy0-R*0.3,R*0.1,cx0,cy0,R); gl.addColorStop(0,'#1e40af'); gl.addColorStop(1,'#0b1229'); g.fillStyle=gl; g.beginPath(); g.arc(cx0,cy0,R,0,6.283); g.fill(); g.strokeStyle='rgba(125,211,252,.35)'; g.lineWidth=1.2; g.stroke();
      g.strokeStyle='rgba(148,163,184,.13)'; for(i=1;i<6;i++){ g.beginPath(); g.ellipse(cx0,cy0,R*i/6,R,0,0,6.283); g.stroke(); g.beginPath(); g.ellipse(cx0,cy0,R,R*i/6,0,0,6.283); g.stroke(); }
      var kin=[cx0+R*0.08,cy0+R*0.22], dest=[['Paris',-0.12,-0.62],['New York',-0.78,-0.4],['Dubaï',0.5,-0.32],['Addis-Abeba',0.38,-0.05],['Lagos',-0.2,0.0],['Johannesburg',0.22,0.62]];
      for(i=0;i<dest.length;i++){ var d=dest[i], dx=cx0+R*d[1], dy=cy0+R*d[2], kk=ease(seg(t,13.4+i*0.22,14.4+i*0.22)); if(kk<=0) continue; var mx=(kin[0]+dx)/2, my=(kin[1]+dy)/2-R*0.25;
        g.strokeStyle='rgba(250,204,21,.9)'; g.lineWidth=2; g.setLineDash([6,5]); g.lineDashOffset=-t*30; g.beginPath(); for(var q=0;q<=20*kk;q++){ var w=q/20, ax=(1-w)*(1-w)*kin[0]+2*(1-w)*w*mx+w*w*dx, ay=(1-w)*(1-w)*kin[1]+2*(1-w)*w*my+w*w*dy; if(q===0) g.moveTo(ax,ay); else g.lineTo(ax,ay); } g.stroke(); g.setLineDash([]);
        if(kk>=1){ g.fillStyle='#fde047'; g.beginPath(); g.arc(dx,dy,3.5,0,6.283); g.fill(); g.font='600 '+Math.round(u*0.03)+'px system-ui'; g.fillStyle='#e2e8f0'; g.textAlign='center'; g.fillText(d[0],dx,dy-8); } }
      g.fillStyle='#ef4444'; g.beginPath(); g.arc(kin[0],kin[1],5+Math.sin(t*5)*1.5,0,6.283); g.fill(); g.font='800 '+Math.round(u*0.034)+'px system-ui'; g.fillStyle='#fff'; g.textAlign='center'; g.fillText('Votre hub',kin[0],kin[1]+20);
      g.restore(); }
    if(mapK<1) plane(px,py,ps,pt);
    // textes
    var fs=Math.round(clamp(u*0.055,18,34));
    { var la=ease(seg(t,0,0.45))*(1-ease(seg(t,1.25,1.75))); if(la>0){ g.fillStyle='rgba(2,6,23,'+(0.75*la)+')'; g.fillRect(0,0,W,H); drawLogo(W/2,H*0.45,Math.min(W*0.72,H*0.42)*(0.92+0.08*ease(seg(t,0,1.2))),la,seg(t,0.35,1.3)); } }   // ouverture : le logo
    caption('5 h 42 · l’aube se lève',ease(seg(t,1.6,2.2))*(1-ease(seg(t,3.0,3.5))),H*0.2,fs);
    wrapCap('Un rêve est né sur une piste…',ease(seg(t,3.6,4.4))*(1-ease(seg(t,6.4,7))),H*0.2,fs);
    wrapCap('Bâtir la plus grande compagnie aérienne du monde.',ease(seg(t,7.6,8.4))*(1-ease(seg(t,11.8,12.6))),H*0.18,fs);
    wrapCap('Ouvrez des lignes. Affrontez les géants. Écrivez l’histoire.',ease(seg(t,13.6,14.3))*(1-ease(seg(t,15.6,16.1))),H*0.86,Math.round(fs*0.8));
    // titre
    var tk=ease(seg(t,15.6,16.6)); if(tk>0&&logoOk()){ g.save(); g.fillStyle='rgba(2,6,23,'+(0.55*tk)+')'; g.fillRect(0,0,W,H); var LS=Math.min(W*0.8,H*0.46), bounce=1+0.06*Math.sin(Math.min(1,seg(t,15.6,16.4))*Math.PI); drawLogo(W/2,H*0.36,LS*(0.85+0.15*tk)*bounce,tk,((t-16.2)%3.2)/1.2);
      g.globalAlpha=tk; g.textAlign='center'; g.font='600 '+Math.round(clamp(u*0.045,16,26))+'px system-ui'; g.fillStyle='#e0f2fe'; g.fillText('Le ciel vous attend ✈️',W/2,H*0.36+LS*0.55); g.restore(); if(!endBox.classList.contains('on')) endBox.classList.add('on'); }
    else if(tk>0){ g.save(); g.fillStyle='rgba(2,6,23,'+(0.3*tk)+')'; g.fillRect(0,0,W,H); var TY=Math.max(H*0.16,ts0()+20); g.globalAlpha=tk; g.textAlign='center'; var ts=Math.round(clamp(u*0.13,40,96));
      g.font='900 '+ts+'px system-ui,-apple-system,sans-serif'; var tw0=g.measureText('HAKVISION EMPIRE').width; if(tw0>W*0.92){ ts=Math.floor(ts*W*0.92/tw0); } var tg=g.createLinearGradient(0,TY-ts,0,TY); tg.addColorStop(0,'#fef08a'); tg.addColorStop(0.5,'#facc15'); tg.addColorStop(1,'#ca8a04'); g.font='900 '+ts+'px system-ui,-apple-system,sans-serif'; g.fillStyle='rgba(0,0,0,.5)'; g.fillText('HAKVISION EMPIRE',W/2+3,TY+4); g.fillStyle=tg; g.fillText('HAKVISION EMPIRE',W/2,TY);
      g.font='600 '+Math.round(Math.max(16,ts*0.32))+'px system-ui'; g.fillStyle='#e0f2fe'; g.fillText('Le ciel vous attend ✈️',W/2,TY+ts*0.55);
      g.restore(); if(!endBox.classList.contains('on')) endBox.classList.add('on'); }
    if(t>D+4) finish();   // le titre reste ~1,5 s, puis le jeu s'ouvre tout seul
  }
  function finish(){ if(done) return; done=true; cancelAnimationFrame(raf); try{ sessionStorage.setItem('se-intro-at',String(Date.now())); }catch(e){} var o2=ov; ov=null; if(o2){ o2.style.transition='opacity .6s'; o2.style.opacity='0'; setTimeout(function(){ if(o2.parentNode) o2.parentNode.removeChild(o2); },650); } root.classList.remove('se-intro'); try{ if(p3d&&!p3d.isDestroyed()&&!(typeof TM!=='undefined'&&TM.open)) p3d.useDefaultRenderLoop=true; }catch(e){} p3d=null; window.removeEventListener('resize',resize); try{ window.dispatchEvent(new Event('resize')); }catch(e){} try{ window.dispatchEvent(new Event('se-intro-end')); }catch(e){} }   /* le jeu reprend ce qu'il avait mis en attente (rattrapage, mise à jour) */
  window.seIntroFinish=finish;
  function start(){ if(!document.body){ return setTimeout(start,30); } if(ov) return;
    done=false; t0=0; lastF=0; clk=0; warm=0; root.classList.add('se-intro');
    ov=document.createElement('div'); ov.id='seIntro'; ov.innerHTML='<canvas></canvas><button class="sk" type="button">Passer ⏭</button><div class="end"><button class="go" type="button">▶ Jouer</button><button class="no" type="button">Ne plus montrer cette intro</button></div>';
    document.body.appendChild(ov); cv=ov.querySelector('canvas'); g=cv.getContext('2d'); endBox=ov.querySelector('.end');
    ov.querySelector('.sk').onclick=finish; ov.querySelector('.go').onclick=finish; ov.querySelector('.no').onclick=function(){ try{ localStorage.setItem(OFF,'1'); }catch(e){} finish(); };
    resize(); window.addEventListener('resize',resize); raf=requestAnimationFrame(frame); }
  window.seIntroPlay=function(){ start(); };
  window.seIntroOn=function(){ return !!ov&&!done; };
  window.seIntroT=function(){ return clk/1000*SC; };   // temps du film (contrôles)   // film à l'écran : le jeu diffère ses gros calculs (rattrapage, mise à jour, dessin caché)   // bouton « Revoir l'intro »
  // ouverture du jeu : au chargement, et quand on revient dans le jeu après 20 min (sur iPhone l'application reste ouverte en arrière-plan)
  var hidAt=0; document.addEventListener('visibilitychange',function(){ if(document.hidden){ hidAt=Date.now(); return; } if(hidAt&&Date.now()-hidAt>20*60000&&canAuto()&&!ov) start(); hidAt=0; });
  if(canAuto()&&!seenRecently()){ if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start(); }
})();

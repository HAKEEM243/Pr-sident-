/* ============================================================
   AVIONS 3D DÉTAILLÉS (glTF généré à la volée, à l'échelle réelle)
   Chaque famille a sa silhouette : A320/737, gros-porteurs biréacteurs,
   747 (bosse), A380 (deux ponts), MD-11 (3 moteurs), CRJ/717 (moteurs
   arrière, empennage en T), ATR/Dash 8 (aile haute, hélices),
   Caravan (monomoteur), Concorde (aile delta).
   Repère glTF : +Z vers l'avant, +Y vers le haut, X le long des ailes.
   ============================================================ */
const AC3D=(function(){
  const norm=v=>{ const l=Math.hypot(v[0],v[1],v[2])||1; return [v[0]/l,v[1]/l,v[2]/l]; };
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const lerp=(a,b,t)=>a+(b-a)*t;
  // surface « lissée » à partir de sections ; normale = du centre de la section vers le point
  function loft(sections, o={}){
    const n=sections[0].length, pos=[], nor=[], idx=[];
    sections.forEach((ring,s)=>{
      const c=o.centers? o.centers[s] : ring.reduce((a,p)=>[a[0]+p[0]/n,a[1]+p[1]/n,a[2]+p[2]/n],[0,0,0]);
      for(const p of ring){ pos.push(...p); let d=sub(p,c); if(Math.hypot(...d)<1e-6) d=o.axis||[0,0,1]; nor.push(...norm(d)); }
    });
    const seg=o.open? n-1 : n;
    for(let s=0;s<sections.length-1;s++) for(let i=0;i<seg;i++){ const a=s*n+i, b=s*n+(i+1)%n, c=(s+1)*n+(i+1)%n, d=(s+1)*n+i; idx.push(a,b,c,a,c,d); }
    const cap=(ring,dir)=>{ const b=pos.length/3, c=ring.reduce((a,p)=>[a[0]+p[0]/n,a[1]+p[1]/n,a[2]+p[2]/n],[0,0,0]); pos.push(...c); nor.push(...dir); ring.forEach(p=>{ pos.push(...p); nor.push(...dir); }); for(let i=0;i<n;i++) idx.push(b,b+1+i,b+1+(i+1)%n); };
    if(o.capStart) cap(sections[0], o.capStart);
    if(o.capEnd) cap(sections[sections.length-1], o.capEnd);
    return {pos,nor,idx};
  }
  const merge=(...parts)=>{ const r={pos:[],nor:[],idx:[]}; for(const p of parts){ if(!p) continue; const b=r.pos.length/3; r.pos.push(...p.pos); r.nor.push(...p.nor); r.idx.push(...p.idx.map(i=>i+b)); } return r; };
  const mirrorX=p=>({pos:p.pos.map((v,i)=>i%3===0?-v:v), nor:p.nor.map((v,i)=>i%3===0?-v:v), idx:p.idx.map((v,i,a)=>i%3===0?v:a[i%3===1?i+1:i-1])});
  // profil d'aile (NACA symétrique) : u de 0 (bord d'attaque) à 1 (bord de fuite)
  const AF_U=[1,.82,.6,.38,.2,.08,.02,0,.02,.08,.2,.38,.6,.82];
  const AF_S=[ 1, 1, 1, 1, 1, 1, 1, 0,-1,-1,-1,-1,-1,-1];
  const naca=u=>5*(0.2969*Math.sqrt(u)-0.126*u-0.3516*u*u+0.2843*u*u*u-0.1036*u*u*u*u);
  // section horizontale (aile, plan horizontal) à l'envergure x
  const wingSec=(x,y,zLE,c,t)=>AF_U.map((u,i)=>[x, y+AF_S[i]*naca(u)*t*c, zLE-u*c]);
  // section verticale (dérive) à la hauteur y
  const finSec=(y,zLE,c,t,x0=0)=>AF_U.map((u,i)=>[x0+AF_S[i]*naca(u)*t*c, y, zLE-u*c]);
  // tube le long de Z (fuselage, nacelles) : profil [t, rayon, décalage vertical, facteur haut]
  function tube(z0,z1,prof,R,o={}){
    const n=o.n||20, x0=o.x||0, y0=o.y||0, secs=[], cs=[];
    for(const [t,rf,yo,top] of prof){ const z=lerp(z0,z1,t), r=R*rf, yc=y0+(yo||0)*R, ring=[];
      for(let k=0;k<n;k++){ const a=k/n*Math.PI*2, s=Math.sin(a); ring.push([x0+Math.cos(a)*r*(o.wide||1), yc+s*r*(s>0?(top||1):1)*(o.tall||1), z]); }
      secs.push(ring); cs.push([x0,yc,z]); }
    return loft(secs,{centers:cs,capStart:o.capStart,capEnd:o.capEnd});
  }
  // bande sur le fuselage (fenêtres, liseré, verrière) entre deux angles et deux z
  function strip(fz, z0,z1,a0,a1,R,scale=1.012,steps=10){
    const secs=[], cs=[];
    for(let i=0;i<=steps;i++){ const z=lerp(z0,z1,i/steps), f=fz(z), ring=[];
      for(let k=0;k<=4;k++){ const a=lerp(a0,a1,k/4), s=Math.sin(a); ring.push([Math.cos(a)*f.r*scale*(f.wide||1), f.yc+s*f.r*scale*(s>0?f.top:1)*(f.tall||1), z]); }
      secs.push(ring); cs.push([0,f.yc,z]); }
    return loft(secs,{centers:cs,open:true});
  }
  const box=(x0,x1,y0,y1,z0,z1)=>{ const secs=[[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0]],[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]]];
    return loft(secs,{capStart:[0,0,-1],capEnd:[0,0,1]}); };
  // roue : cylindre selon X
  function wheel(x,y,z,r,w){ const n=12, secs=[]; for(const dx of [-w/2,w/2]){ const ring=[]; for(let k=0;k<n;k++){ const a=k/n*Math.PI*2; ring.push([x+dx, y+Math.sin(a)*r, z+Math.cos(a)*r]); } secs.push(ring); }
    return loft(secs,{centers:[[x-w/2,y,z],[x+w/2,y,z]],capStart:[-1,0,0],capEnd:[1,0,0]}); }
  function disc(x,y,z,r){ const n=18, ring=[]; for(let k=0;k<n;k++){ const a=k/n*Math.PI*2; ring.push([x+Math.cos(a)*r, y+Math.sin(a)*r, z]); }
    return loft([ring.map(p=>[p[0],p[1],p[2]-0.02]),ring],{capStart:[0,0,1],capEnd:[0,0,1]}); }

  /* ---------- variantes par modèle ---------- */
  function variantOf(m){
    const id=m.id||'';
    if(id==='CONC') return 'conc';
    if(id==='A388') return 'a380';
    if(/^B74/.test(id)) return '747';
    if(id==='MD11') return 'md11';
    if(/^CRJ/.test(id)||['B712','E145','MD83','F100','J328','B722','TU54'].includes(id)) return 'rear';
    if(id==='DC10') return 'md11';
    if(id==='IL96') return 'quadwb';
    if(id==='PC12') return 'single';
    if(id==='C208') return 'single';
    if(id==='DHC6') return 'otter';
    if(['AT46','AT76','AT7F','DH8C','Q400','SF34'].includes(id)||m.fam==='TURBO') return 'prop';
    if(['A343','A346','A345'].includes(id)) return 'quadwb';
    const s=Math.max(m.seats,m.cargo*3);
    if(s>=240||/^(A30|A31|A33|A35|B77|B78|B76|A34)/.test(id)) return 'wb';
    return 'nb';
  }
  // couleur d'une livrée : extrémité de dérive, liseré, moteurs
  function build(m, livery, lite){   // lite : version légère (avions lointains, téléphones) — moins de mémoire graphique
    const sp=(typeof acSpec==='function'?acSpec(m):{span:35,len:38}), v=variantOf(m), L=sp.len, span=sp.span, cargo=typeof isCargo==='function'&&isCargo(m);
    const R = v==='a380'?3.55 : v==='747'?3.25 : v==='wb'||v==='quadwb'||v==='md11'?2.95 : v==='conc'?1.45 : v==='prop'?1.35 : v==='single'?0.85 : v==='otter'?0.95 : v==='rear'?1.35 : 1.98;
    const z0=-L/2, z1=L/2;
    // profil du fuselage (t=0 nez → t=1 queue)
    const top747=t=>v==='747'? (t>0.06&&t<0.36? 1.32 : t>=0.36&&t<0.46? lerp(1.32,1,(t-0.36)/0.1) : t<=0.06? lerp(1,1.32,t/0.06):1) : v==='a380'? 1.18 : 1;
    const conc=v==='conc';
    const prof=(conc?[[0,.03,-.1],[.03,.35,-.06],[.1,.8,0],[.2,1,0],[.75,1,0],[.9,.8,.1],[1,.25,.25]]:
      [[0,.03,-.2],[.006,.3,-.18],[.016,.5,-.15],[.03,.68,-.1],[.05,.82,-.06],[.08,.93,-.025],[.11,.985,-.005],[.14,1,0],[.66,1,0],[.76,.88,.12],[.86,.62,.3],[.94,.36,.46],[1,.08,.55]])
      .map(([t,r,y])=>[1-t,r,y,top747(t)]);  // tube() va de z0 (queue) à z1 (nez)
    prof.sort((a,b)=>a[0]-b[0]);
    const fz=z=>{ const t=1-(z-z0)/L; let i=0; const P=prof.map(p=>[1-p[0],p[1],p[2],p[3]]).sort((a,b)=>a[0]-b[0]);
      while(i<P.length-2&&P[i+1][0]<t) i++; const a=P[i], b=P[i+1], u=Math.max(0,Math.min(1,(t-a[0])/((b[0]-a[0])||1)));
      return {r:R*lerp(a[1],b[1],u), yc:R*lerp(a[2],b[2],u), top:lerp(a[3],b[3],u), tall:v==='a380'?1.08:1}; };
    const body=tube(z0,z1,prof,R,{n:lite?20:30,tall:v==='a380'?1.08:1});
    const P={white:[body], line:[], spin:[], grey:[], tail:[], dark:[], glass:[], stripe:[], eng:[], fan:[], prop:[], gear:[], tire:[], rdcY:[], rdcR:[]};
    // pièces mobiles (nœuds glTF animés) : volets, aérofreins, inverseurs de poussée, hublots éclairés
    const anim=[], revs=[], wins=[];
    const relT=(g,T)=>({pos:g.pos.map((v,i)=>v-T[i%3]), nor:g.nor, idx:g.idx});
    const pair=(name,kind,g,T,axis,extra={})=>{ const gr=relT(g,T);
      anim.push({name:name+'R',kind,T,axis,sg:1,P:{grey:[gr]},...extra});
      anim.push({name:name+'L',kind,T:[-T[0],T[1],T[2]],axis:[-axis[0],axis[1],axis[2]],sg:-1,P:{grey:[mirrorX(gr)]},...extra}); };
    // verrière, fenêtres, liseré
    if(conc||lite) P.glass.push(strip(fz, z1-L*0.085, z1-L*0.045, 0.35, Math.PI-0.35, R, 1.01, conc?6:3));
    else { const H=Math.PI/2, cz=z1-L*(v==='single'||v==='otter'?0.16:v==='prop'||v==='rear'?0.075:0.058), u=Math.max(0.36,R*0.19);   // u : longueur d'une vitre (m)
      const pane=(za,zb,a0,a1)=>{ const g=strip(fz,za,zb,a0,a1,R,1.014,3); P.glass.push(g,mirrorX(g)); };
      pane(cz-u*0.55, cz+u*0.45, H-0.4, H-0.05);           // pare-brise
      pane(cz-u*1.6, cz-u*0.72, H-0.8, H-0.46);            // fenêtre latérale avant
      pane(cz-u*2.5, cz-u*1.78, H-0.95, H-0.7); }           // fenêtre latérale arrière
    if(!cargo&&!conc){
      if(lite){ const w=strip(fz,z0+L*0.18,z1-L*0.13,-0.02,0.1,R,1.006,6); P.dark.push(w,mirrorX(w)); const l=strip(fz,z0+L*0.18+0.3,z1-L*0.13-0.3,-0.005,0.085,R,1.0095,6); wins.push(l,mirrorX(l));
        if(v==='a380'){ const u=strip(fz,z0+L*0.2,z1-L*0.16,0.6,0.75,R,1.006,6); P.dark.push(u,mirrorX(u)); } }
      else {
      // portes : contour sombre + panneau, des deux côtés
      const dW=R>2.5?1.07:R>1.5?0.82:0.7, dA0=-0.62, dA1=Math.min(0.42,0.3+1.6/R*0.1), doors=[];
      const door=z=>{ doors.push(z); const o=strip(fz,z-dW/2-0.06,z+dW/2+0.06,dA0-0.035,dA1+0.035,R,1.012,2), pn=strip(fz,z-dW/2,z+dW/2,dA0,dA1,R,1.018,2), dw=strip(fz,z-0.12,z+0.12,dA1-0.2,dA1-0.08,R,1.022,1);
        P.line.push(o,mirrorX(o)); P.white.push(pn,mirrorX(pn)); P.dark.push(dw,mirrorX(dw)); };
      const zwr=(v==='prop'||v==='single'||v==='otter')? z1-L*0.4 : z1-L*0.36;
      if(!(v==='single'||v==='otter')){ door(z1-L*(v==='prop'||v==='rear'?0.13:0.105)); door(z0+L*(v==='rear'?0.24:0.2));
        if(v==='wb'||v==='quadwb'||v==='747'||v==='a380'||v==='md11'){ door(z1-L*0.29); door(zwr-L*0.2); }
        else if(v==='nb'&&L>36) { const ow=strip(fz,zwr-L*0.09-0.3,zwr-L*0.09+0.3,-0.25,0.2,R,1.012,2); P.line.push(ow,mirrorX(ow)); } }
      // hublots : un par un (pas réel ≈ 0,5 m)
      const W=(za,zb,a0,a1)=>{ const pitch=R>2.5?0.53:R>1.5?0.53:0.6, ww=pitch*0.46, n=Math.floor((zb-za)/pitch);
        for(let i=0;i<=n;i++){ const z=za+i*pitch; if(doors.some(d=>Math.abs(z-d)<dW/2+0.35)) continue;
          const w=strip(fz,z-ww/2,z+ww/2,a0,a1,R,1.006,1); P.dark.push(w,mirrorX(w)); const l=strip(fz,z-ww*0.38,z+ww*0.38,a0+0.012,a1-0.012,R,1.0095,1); wins.push(l,mirrorX(l)); } };
      W(z0+L*0.18, z1-L*0.13, -0.03, 0.12);
      if(v==='a380') W(z0+L*0.2, z1-L*0.16, 0.6, 0.75);
      if(v==='747') W(z1-L*0.34, z1-L*0.12, 0.84, 0.96);
      }
    }
    const sty=(livery&&livery.style)||'classique';
    // bande en arc (ventre) : plusieurs subdivisions angulaires
    const arc=(za,zb,a0,a1,sc)=>{ const secs=[], cs=[]; for(let i=0;i<=14;i++){ const z=lerp(za,zb,i/14), f=fz(z), ring=[]; for(let k=0;k<=12;k++){ const a=lerp(a0,a1,k/12), s2=Math.sin(a); ring.push([Math.cos(a)*f.r*sc*(f.wide||1), f.yc+s2*f.r*sc*(s2>0?f.top:1)*(f.tall||1), z]); } secs.push(ring); cs.push([0,f.yc,z]); } return loft(secs,{centers:cs,open:true}); };
    if(!conc&&(sty==='classique'||sty==='double')) P.stripe.push(strip(fz, z0+L*0.12, z1-L*0.06, -0.32, -0.2, R, 1.008, 14), mirrorX(strip(fz, z0+L*0.12, z1-L*0.06, -0.32, -0.2, R, 1.008, 14)));
    if(!conc&&sty==='double') P.stripe.push(strip(fz, z0+L*0.14, z1-L*0.08, -0.12, -0.07, R, 1.008, 14), mirrorX(strip(fz, z0+L*0.14, z1-L*0.08, -0.12, -0.07, R, 1.008, 14)));
    if(!conc&&sty==='ventre') P.stripe.push(arc(z0+L*0.1, z1-L*0.04, -Math.PI+0.28, -0.28, 1.008));
    if(!conc&&sty==='queue') P.stripe.push(arc(z0+L*0.03, z0+L*0.3, -0.2, Math.PI+0.2, 1.01));
    if(!conc&&sty==='rdc'){ const A0=-Math.PI-0.02, A1=Math.PI+0.02; P.stripe.push(arc(z1-L*0.44, z1-L*0.005, A0, A1, 1.008)); P.rdcY.push(arc(z1-L*0.465, z1-L*0.44, A0, A1, 1.009), arc(z1-L*0.505, z1-L*0.49, A0, A1, 1.009)); P.rdcR.push(arc(z1-L*0.49, z1-L*0.465, A0, A1, 1.0095)); }   /* livrée RDC : avant bleu ciel, bande jaune-rouge-jaune */
    // ailes
    const high=v==='prop'||v==='single'||v==='otter';
    const wingYr = high? R*0.86 : -R*0.55;
    const half=span/2, xr=R*0.75;
    if(conc){
      const zr=z1-L*0.18, secs=[wingSec(xr,-R*0.3,zr,L*0.62,0.035), wingSec(half*0.55,-R*0.32,zr-L*0.38,L*0.27,0.03), wingSec(half,-R*0.34,z0+L*0.16,L*0.07,0.03)];
      const w=loft(secs,{capEnd:[1,0,0]}); P.grey.push(w,mirrorX(w));
    } else {
      const sweep = high? 0.02 : v==='rear'?0.42 : v==='nb'?0.47 : 0.56;   // tan de la flèche
      const a380=v==='a380';
      const dihed = high? -0.01 : a380? 0.096 : 0.09;
      let cr = high? L*0.11 : v==='rear'?L*0.15 : v==='nb'? L*0.17 : L*0.155, ct=cr*(high?0.6:0.27);
      let zr = high? z1-L*0.4 : z1-L*0.36;
      let kink=half*0.35, zk=zr-(kink-xr)*sweep, ck=lerp(cr,ct,0.25)*(high?1:0.82), zt=zr-(half-xr)*sweep-cr*0.05, tR=0.14, tK=0.12, tT=0.1;
      if(a380){ const sc=half/39.875, k0=xr/(17*sc); kink=17*sc; zr=(9-10*k0)*sc; cr=(19-8.4*k0)*sc; zk=-1*sc; ck=10.6*sc; zt=-9.2*sc; ct=2.75*sc; tR=0.145; tK=0.118; tT=0.088; }   /* A380 : forme en plan réelle (cassure à 17 m) */
      const secs=[wingSec(xr,wingYr,zr,cr,tR), wingSec(kink,wingYr+(kink-xr)*dihed,zk,ck,tK), wingSec(half,wingYr+(half-xr)*dihed,zt,ct,tT)];
      const w=loft(secs,{capEnd:[1,0,0]}); P.grey.push(w,mirrorX(w));
      // géométrie de l'aile à l'envergure x (bord d'attaque, corde, hauteur, épaisseur relative)
      const wAt=x=>{ const y=wingYr+(x-xr)*dihed; if(x<=kink){ const k=(x-xr)/(kink-xr); return {zl:lerp(zr,zk,k),c:lerp(cr,ck,k),y,t:lerp(tR,tK,k)}; } const k=(x-kink)/(half-kink); return {zl:lerp(zk,zt,k),c:lerp(ck,ct,k),y,t:lerp(tK,tT,k)}; };
      // volets Fowler : rangés dans l'aile, ils sortent vers l'arrière et s'abaissent
      const flapSeg=(name,xa,xb)=>{ const sec=x=>{ const a=wAt(x), fc=a.c*0.28, zh=a.zl-a.c*0.7; return AF_U.map((u,i)=>[x, a.y+AF_S[i]*naca(u)*a.t*0.8*fc, zh-u*fc]); };
        const ha=wAt(xa), hb=wAt(xb), T=[xa,ha.y,ha.zl-ha.c*0.7], Tb=[xb,hb.y,hb.zl-hb.c*0.7], cm=(ha.c+hb.c)/2;
        pair(name,'flap',loft([sec(xa),sec(xb)],{capStart:[-1,0,0],capEnd:[1,0,0]}),T,norm(sub(Tb,T)),{fw:[0,-0.035*cm,-0.2*cm]}); };
      const fx0=high?R*1.05:xr+0.25, fx1=half*(high?0.7:0.72);
      flapSeg('flapI',fx0,Math.max(fx0+0.5,kink)); flapSeg('flapO',Math.max(fx0+0.5,kink),fx1);
      // becs de bord d'attaque : ils avancent et s'abaissent avec les volets (jets)
      if(!lite&&!high&&v!=='rear'){ const slatSeg=(name,xa,xb)=>{ const U=[0,0.025,0.06,0.1,0.14];
          const sec=x=>{ const a=wAt(x), top=U.map(u=>[x, a.y+naca(Math.max(u,0.004))*a.t*a.c+0.012, a.zl-u*a.c+0.015]), bot=U.slice().reverse().map(u=>[x, a.y-naca(Math.max(u,0.004))*a.t*a.c*0.55-0.006, a.zl-u*a.c+0.015]); return [...top,...bot]; };
          const H=x=>{ const a=wAt(x); return [x,a.y,a.zl-0.14*a.c]; }, T=H(xa), cm=(wAt(xa).c+wAt(xb).c)/2;
          pair(name,'slat',loft([sec(xa),sec(xb)],{capStart:[-1,0,0],capEnd:[1,0,0]}),T,norm(sub(H(xb),T)),{fw:[0,-0.035*cm,0.075*cm]}); };
        slatSeg('slatI',xr+0.6,half*0.3); slatSeg('slatO',half*0.37,half*0.93); }
      // carénage ventral (sous l'emplanture) et carénages des rails de volets
      if(!lite&&!high&&v!=='rear'){ const fb=tube(zr-cr*1.25,zr+cr*0.35,[[0,.25,0],[.18,.8,0],[.5,1,0],[.82,.85,0],[1,.3,0]],R*0.6,{y:wingYr-R*0.05,wide:1.75,tall:0.62,n:18}); P.white.push(fb); }
      if(!lite&&!high) for(const fx of [0.2,0.4,0.6]){ const x=half*fx, a=wAt(x), ft=tube(a.zl-a.c*1.18,a.zl-a.c*0.45,[[0,.15,0],[.25,.9,0],[.7,1,0],[1,.4,0]],Math.max(0.16,a.c*0.05),{x,y:a.y-a.t*a.c*0.35-Math.max(0.16,a.c*0.05)*0.9,tall:1.4,n:10}); P.grey.push(ft,mirrorX(ft)); }
      // aérofreins / spoilers sur l'extrados (sortent au toucher)
      if(!high){ const splSeg=(name,xa,xb)=>{ const U=[0.56,0.6,0.64,0.68,0.72];
          const sec=x=>{ const a=wAt(x), top=U.map(u=>[x, a.y+naca(u)*a.t*a.c+0.035, a.zl-u*a.c]), bot=U.slice().reverse().map(u=>[x, a.y+naca(u)*a.t*a.c+0.004, a.zl-u*a.c]); return [...top,...bot]; };
          const H=x=>{ const a=wAt(x); return [x, a.y+naca(0.56)*a.t*a.c+0.02, a.zl-0.56*a.c]; }, T=H(xa);
          pair(name,'spl',loft([sec(xa),sec(xb)],{capStart:[-1,0,0],capEnd:[1,0,0]}),T,norm(sub(H(xb),T))); };
        const sx0=xr+0.5, sx1=half*0.66; if(kink>sx0+0.5){ splSeg('splI',sx0,kink); splSeg('splO',kink,sx1); } else splSeg('splO',sx0,sx1); }
      // ailettes (winglets / sharklets)
      if(a380){ const yt=wingYr+(half-xr)*dihed, up=loft([finSec(yt,zt+ct*0.1,ct*1.05,0.09,half), finSec(yt+2.55,zt-ct*0.1,ct*0.62,0.08,half)],{capEnd:[0,1,0]}), dn=loft([finSec(yt-1.4,zt-ct*0.05,ct*0.55,0.08,half), finSec(yt,zt+ct*0.1,ct*1.05,0.09,half)],{capStart:[0,-1,0]}); P.tail.push(up,mirrorX(up),dn,mirrorX(dn)); }   /* clôtures d'extrémité, signature de l'A380 */
      else if(!high&&v!=='rear'){ const yt=wingYr+(half-xr)*dihed; const wl=loft([finSec(yt,zt,ct*.9,.08,half),
        finSec(yt+span*.009,zt-ct*.07,ct*.78,.075,half+span*.006),
        finSec(yt+span*.027,zt-ct*.27,ct*.57,.06,half+span*.009),
        finSec(yt+span*.047,zt-ct*.55,ct*.31,.038,half+span*.012)],{capEnd:[0,1,0]}); P.tail.push(wl,mirrorX(wl)); }
      // moteurs sous l'aile
      const nac=(x,y,z,len,r)=>{ const t=tube(z-len,z,[[0,.55,0],[.12,.82,0],[.55,1,0],[.9,1,0],[1,.94,0]],r,{x,y,n:16}); const f=lite?disc(x,y,z-0.05,r*0.82):merge(disc(x,y,z-0.18,r*0.84), tube(z-len-r*0.75,z-len+0.15,[[0,.12,0],[.6,.42,0],[1,.55,0]],r,{x,y,n:12})); if(!lite) P.spin.push(tube(z-0.2,z+0.05-r*0.05,[[0,.32,0],[.6,.22,0],[1,.03,0]],r,{x,y,n:12}),tube(z-0.04,z+0.02,[[0,.97,0],[1,.97,0]],r,{x,y,n:16})); const py=box(x-r*0.12,x+r*0.12,y+r*0.7,wingYr+(Math.abs(x)-xr)*dihed,z-len*0.75,z-len*0.15); return [t,f,py]; };
      const engG=fx=>{ const x=half*fx, z=a380? wAt(x).zl+4.55 : zr-(x-xr)*sweep+L*0.05, r= a380? 1.6 : v==='nb'?R*0.52 : v==='rear'?R*0.5 : R*0.62, len=a380? 7.3 : L*(v==='nb'?0.11:0.1); return {x,z,r,len,y:wingYr+(x-xr)*dihed-r*1.05}; };
      const engAt=(fx)=>{ const {x,z,r,len,y}=engG(fx); const [t,f,py]=nac(x,y,z,len,r);
        // Lèvre métallique arrondie et anneau de peinture au bord de la nacelle.
        const rim=tube(z-r*.105,z+r*.015,[[0,.96,0],[.74,.955,0],[1,.916,0],[.96,.855,0]],r,{x,y,n:lite?16:28});
        P.spin.push(rim,mirrorX(rim));
        if(!lite){
          const band=tube(z-len*.29,z-len*.237,[[0,1.008,0],[1,1.008,0]],r,{x,y,n:16});
          P.tail.push(band,mirrorX(band));
        }
 P.eng.push(t,mirrorX(t)); P.fan.push(f,mirrorX(f)); P.grey.push(py,mirrorX(py));
        const rv=tube(z-len*0.62,z-len*0.4,[[0,1.05,0],[1,1.05,0]],r,{x,y,n:16}); revs.push(rv,mirrorX(rv)); };
      // soufflante : aubes et cône avec sa virgule blanche, dans un nœud qui tourne
      const fanNode=(x,y,z,r,sd,i)=>{ const T=[x,y,z-0.15], nb=22, pos=[], nor=[], idx=[];
        for(let k=0;k<nb;k++){ const a=k/nb*Math.PI*2, w=0.085, r0=r*0.26, r1=r*0.83, b0=pos.length/3;
          for(const [rr,da,dz] of [[r0,-w*1.6,0.05],[r0,w*1.6,-0.03],[r1,w+0.12,-0.05],[r1,-w+0.12,0.04]]){ pos.push(Math.cos(a+da)*rr,Math.sin(a+da)*rr,dz); nor.push(0.25*Math.cos(a+1.57),0.25*Math.sin(a+1.57),0.96); }
          idx.push(b0,b0+1,b0+2,b0,b0+2,b0+3); }
        const cone=tube(-0.06,0.2-r*0.05,[[0,.3,0],[.6,.2,0],[1,.02,0]],r,{n:12});
        const zt=0.2-r*0.05, zb=-0.02, rb=r*0.29*1.04, sw={pos:[0,0,zt+0.004, rb*Math.cos(-0.5),rb*Math.sin(-0.5),zb, rb*Math.cos(0.15),rb*Math.sin(0.15),zb],nor:[0,0.5,0.86,0,0.5,0.86,0,0.5,0.86],idx:[0,1,2]};
        anim.push({name:'fan'+i,kind:'fan',T,axis:[0,0,1],sg:sd,P:{blade:[{pos,nor,idx},cone]}}); };
      let fanI=0; const _engAt=engAt, engFan=fx=>{ _engAt(fx); if(lite) return; const {x,z,r,y}=engG(fx); fanNode(x,y,z,r,1,fanI++); fanNode(-x,y,z,r,-1,fanI++); };
      if(v==='nb'||v==='wb'||v==='md11') engFan(v==='nb'?0.33:0.31);
      if(a380){ engFan(15/39.875); engFan(25.5/39.875); }
      else if(v==='747'||v==='quadwb'){ engFan(0.27); engFan(0.53); }
      if(v==='md11'){ const r=R*0.5, t=tube(z0+L*0.06,z0+L*0.19,[[0,.8,0],[.2,1,0],[1,.9,0]],r,{y:R*1.25,n:16}); P.eng.push(t); P.fan.push(disc(0,R*1.25,z0+L*0.19,r*0.8)); revs.push(tube(z0+L*0.09,z0+L*0.12,[[0,1.05,0],[1,1.05,0]],r,{y:R*1.25,n:16})); }
      if(v==='rear'){ const r=R*0.48, len=L*0.13; for(const s of [1,-1]){ const x=s*(R+r*1.15), z=z0+L*0.33; P.eng.push(tube(z-len,z,[[0,.6,0],[.15,.95,0],[.6,1,0],[1,.9,0]],r,{x,y:R*0.35,n:14})); revs.push(tube(z-len*0.62,z-len*0.4,[[0,1.04,0],[1,1.04,0]],r,{x,y:R*0.35,n:14})); P.fan.push(disc(x,R*0.35,z-0.05,r*0.8)); P.grey.push(box(Math.min(x,s*R*0.6),Math.max(x,s*R*0.6),R*0.25,R*0.45,z-len*0.7,z-len*0.25)); } }
      if(high){ // hélices
        const pr=v==='single'?R*1.15:span*0.075, nx=[];
        if(v==='single') nx.push(0); else { nx.push(half*0.28, -half*0.28); }
        for(const x of nx){ const zf=v==='single'? z1+0.1 : zr+cr*0.45, y=v==='single'?0:wingYr-R*0.2, rn=v==='single'?R*0.5:R*0.36;
          if(v!=='single'){ P.eng.push(tube(zf-L*0.2,zf,[[0,.7,0],[.3,1,0],[.85,1,0],[1,.55,0]],rn,{x,y,n:14})); }
          if(lite){ P.prop.push(disc(x,y,zf+0.35,pr)); }
          else { const T=[x,y,zf+0.35], nbl=v==='single'?3:v==='otter'?3:6, pos=[], nor=[], idx=[];
            for(let k=0;k<nbl;k++){ const a=k/nbl*Math.PI*2, c=Math.cos(a), sn=Math.sin(a), w0=pr*0.05, w1=pr*0.11, w2=pr*0.045, b0=pos.length/3;
              for(const [rr,w,dz] of [[pr*0.1,w0,0.04],[pr*0.55,w1,0.0],[pr*0.98,w2,-0.05]]) for(const sg of [-1,1]){ pos.push(c*rr-sn*w*sg, sn*rr+c*w*sg, dz*sg); nor.push(0,0,1); }
              idx.push(b0,b0+1,b0+3,b0,b0+3,b0+2,b0+2,b0+3,b0+5,b0+2,b0+5,b0+4); }
            anim.push({name:'prop'+x,kind:'fan',slow:1,T,axis:[0,0,1],sg:x<0?-1:1,P:{pblade:[{pos,nor,idx}]}});
            anim.push({name:'pdisc'+x,kind:'pdisc',T,P:{prop:[relT(disc(x,y,zf+0.35,pr),T)]}}); }
          P.dark.push(tube(zf,zf+0.8,[[0,.5,0],[1,.05,0]],rn,{x,y,n:12})); }
      }
    }
    // antennes (deux sur le dos, une sous le ventre) et sortie du groupe auxiliaire dans le cône de queue
    if(!lite&&!conc&&v!=='single'&&v!=='otter'){ P.white.push(box(-0.03,0.03,R*0.98,R*1.2,z1-L*0.3,z1-L*0.3+0.45), box(-0.03,0.03,R*0.98,R*1.16,z1-L*0.52,z1-L*0.52+0.4), box(-0.03,0.03,-R*1.17,-R*0.98,z1-L*0.34,z1-L*0.34+0.4));
      P.dark.push(disc(0,R*0.55,z0-0.01,R*0.1)); }
    // empennage
    const tTail = v==='rear'||v==='prop'&&m.id!=='SF34';
    const finH = conc? L*0.16 : L*(high?0.17:v==='a380'?0.15:0.16), finC=L*(conc?0.2:0.15), finSweep=conc?0.9:0.75;
    const zf0=z0+L*0.16, yf0=R*0.55;
    const fin=loft([finSec(yf0,zf0+finC,finC,0.11), finSec(yf0+finH,zf0+finC-finH*finSweep*0.65,finC*0.42,0.1)],{capEnd:[0,1,0]});
    P.tail.push(fin);
    if(!conc){
      const hy = tTail? yf0+finH*0.96 : R*0.15, hz = tTail? zf0+finC-finH*finSweep*0.6 : z0+L*0.13, hc=v==='a380'?6.8:L*0.075, hs=v==='a380'?15.2:span*(high?0.3:0.21);
      const hs1=loft([wingSec(tTail?0:R*0.4,hy,hz,hc,0.1), wingSec(hs,hy+hs*0.05,hz-hs*0.55,hc*(v==='a380'?0.32:0.4),0.09)],{capEnd:[1,0,0]});
      P.grey.push(hs1,mirrorX(hs1));
    }
    // train d'atterrissage (nœud séparé : rentré en vol)
    const gH = R*(high?0.85:1.05);
    const legs=[]; let art=false;
    // cylindre vertical (jambe de train)
    const vcyl=(x,y0,y1,z,r,n=10)=>{ const ring=y=>{ const o=[]; for(let k=0;k<n;k++){ const t=k/n*Math.PI*2; o.push([x+Math.cos(t)*r,y,z+Math.sin(t)*r]); } return o; }; return loft([ring(y0),ring(y1)],{centers:[[x,y0,z],[x,y1,z]]}); };
    if(!lite&&!conc&&v!=='otter'&&v!=='single'){ art=true;
      // train principal : jambe, amortisseur chromé, essieu, roues avec jantes, trappe ; il se replie vers le fuselage
      const big=v==='a380', wr=big?0.7:gH*0.32, yw=-R-gH-(big?gH*0.32-0.7:0), bogie=v!=='nb'&&!high;   /* A380 : vrais pneus (1,4 m), même point de contact au sol */
      for(const sd of [1,-1]){ const x=sd*(high?R*1.1:span*0.12), z=high?z1-L*0.45:z1-L*0.43, top=high?-R*0.3:wingYr, T=[x,top,z], G_=[], Ti=[], Hu=[], Sp=[], Wh=[];
        G_.push(vcyl(x,yw+wr*0.9,top,z,0.17), box(x-0.5,x+0.5,yw-0.07,yw+0.07,z-0.07,z+0.07), box(x-0.05,x+0.05,yw+wr*0.9,top-(top-yw)*0.25,z-0.55,z-0.45), box(x-0.04,x+0.04,yw+wr*1.0,yw+wr*1.12,z-0.5,z+0.02));
        Sp.push(vcyl(x,yw,yw+wr*0.95,z,0.1));
        const zs=bogie?[z+0.8,z-0.8]:[z]; if(bogie) G_.push(box(x-0.1,x+0.1,yw-0.1,yw+0.1,z-0.95,z+0.95));
        for(const zz of zs) for(const o of [-1,1]){ Ti.push(wheel(x+o*0.33,yw,zz,wr,0.38)); Hu.push(wheel(x+o*0.535,yw,zz,wr*0.56,0.03), wheel(x+o*0.125,yw,zz,wr*0.5,0.03)); }
        Wh.push(box(x+sd*0.3,x+sd*0.34,yw+wr*1.5,top-0.05,z-0.6,z+0.6));
        anim.push({name:'gear'+(sd>0?'R':'L'),kind:'gear',T,axis:[0,0,1],sg:sd,ang:1.5,P:{gear:[...G_,...Hu,...Sp,...Wh].map(g=>relT(g,T)),tire:Ti.map(g=>relT(g,T))}}); }
      // A380 : deux trains de fuselage à 6 roues, derrière les trains d'aile (22 roues en tout)
      if(big) for(const sd of [1,-1]){ const x=sd*R*0.95, z=z1-L*0.43-3.4, top=-R*0.8, T=[x,top,z], G_=[vcyl(x,yw+wr*0.9,top,z,0.2), box(x-0.12,x+0.12,yw-0.1,yw+0.1,z-1.95,z+1.95)], Ti=[], Hu=[];
        for(const zz of [z-1.6,z,z+1.6]){ G_.push(box(x-0.45,x+0.45,yw-0.06,yw+0.06,zz-0.06,zz+0.06)); for(const o of [-1,1]){ Ti.push(wheel(x+o*0.33,yw,zz,wr,0.36)); Hu.push(wheel(x+o*0.525,yw,zz,wr*0.56,0.03)); } }
        anim.push({name:'gearB'+(sd>0?'R':'L'),kind:'gear',T,axis:[1,0,0],sg:1,ang:1.5,P:{gear:[...G_,...Hu].map(g=>relT(g,T)),tire:Ti.map(g=>relT(g,T))}}); }
      // train avant : il se replie vers l'avant, deux trappes
      { const nz=z1-L*0.12, top=-R*0.6, wr2=gH*0.25, yw2=-R-gH+(gH*0.32-gH*0.25), T=[0,top,nz];
        const G_=[vcyl(0,yw2+wr2*0.9,top,nz,0.12), box(-0.3,0.3,yw2-0.05,yw2+0.05,nz-0.05,nz+0.05), box(-0.035,0.035,yw2+wr2,top-(top-yw2)*0.3,nz+0.3,nz+0.38)], Sp=[vcyl(0,yw2,yw2+wr2*0.95,nz,0.075)];
        const Ti=[wheel(-0.2,yw2,nz,wr2,0.22),wheel(0.2,yw2,nz,wr2,0.22)], Hu=[wheel(-0.325,yw2,nz,wr2*0.55,0.03),wheel(0.325,yw2,nz,wr2*0.55,0.03)];
        const Wh=[box(-0.36,-0.33,top-(top-yw2)*0.45,top,nz-0.7,nz+0.5), box(0.33,0.36,top-(top-yw2)*0.45,top,nz-0.7,nz+0.5)];
        anim.push({name:'gearN',kind:'gear',T,axis:[1,0,0],sg:1,ang:1.45,P:{gear:[...G_,...Hu,...Sp,...Wh].map(g=>relT(g,T)),tire:Ti.map(g=>relT(g,T))}}); }
    } else {
      if(!conc&&v!=='otter'&&v!=='single'){ for(const s of [1,-1]){ const x=s*(high?R*1.1:span*0.12), z=high?z1-L*0.45:z1-L*0.43;
        legs.push(box(x-0.12,x+0.12,-R-gH*0.9,high?-R*0.3:wingYr,z-0.15,z+0.15)); P.tire.push(wheel(x-0.25,-R-gH,z,gH*0.32,0.35),wheel(x+0.25,-R-gH,z,gH*0.32,0.35)); if(v!=='nb'&&!high) P.tire.push(wheel(x-0.25,-R-gH,z-1.6,gH*0.32,0.35),wheel(x+0.25,-R-gH,z-1.6,gH*0.32,0.35));
        if(v==='a380'){ const xb=s*R*0.95, zb=z-3.4, yb=-R-gH-gH*0.32+0.7; legs.push(box(xb-0.12,xb+0.12,yb,-R*0.8,zb-0.15,zb+0.15)); for(const zz of [zb-1.6,zb,zb+1.6]) P.tire.push(wheel(xb-0.33,yb,zz,0.7,0.36),wheel(xb+0.33,yb,zz,0.7,0.36)); } } }
      const nz=z1-L*0.12; legs.push(box(-0.1,0.1,-R-gH*0.9,-R*0.6,nz-0.12,nz+0.12)); P.tire.push(wheel(-0.18,-R-gH,nz,gH*0.25,0.25),wheel(0.18,-R-gH,nz,gH*0.25,0.25));
      if(v==='otter'||v==='single'){ for(const s of [1,-1]) { legs.push(box(s*R*0.4,s*R*1.6,-R-gH*0.9,-R*0.5,z1-L*0.42,z1-L*0.4)); P.tire.push(wheel(s*R*1.6,-R-gH,z1-L*0.41,gH*0.35,0.3)); } }
    }
    P.gear.push(...legs);
    if(revs.length) anim.push({name:'rev',kind:'rev',T:[0,0,0],P:{rev:revs}});
    if(wins.length) anim.push({name:'win',kind:'win',T:[0,0,0],P:{lit:wins}});
    // décor peint (texture) : nom de la compagnie au-dessus des hublots, logo sur la dérive
    let deco=null;
    if(!lite&&livery&&livery.title&&!conc&&v!=='single'&&v!=='otter'){
      const stripUV=(za,zb,a0,a1,sc,steps,side,uv)=>{ const pos=[],nor=[],uvs=[],idx=[];
        for(let i=0;i<=steps;i++){ const z=lerp(za,zb,i/steps), f=fz(z); for(let k=0;k<=4;k++){ const a=lerp(a0,a1,k/4), s2=Math.sin(a), c2=Math.cos(a);
            pos.push(side*c2*f.r*sc*(f.wide||1), f.yc+s2*f.r*sc*(s2>0?f.top:1)*(f.tall||1), z); nor.push(side*c2,s2,0);
            const uu=side>0?1-i/steps:i/steps; uvs.push(uv[0]+(uv[2]-uv[0])*uu, uv[1]+(uv[3]-uv[1])*(1-k/4)); } }
        for(let i=0;i<steps;i++) for(let k=0;k<4;k++){ const a=i*5+k, b=a+1, c=a+6, d=a+5; idx.push(a,b,c,a,c,d); }
        return {pos,nor,uv:uvs,idx}; };
      const a0=0.2, a1=0.62, Hm=R*(Math.sin(a1)-Math.sin(a0)), len=Math.min(8*Hm,L*0.42), zA=z1-L*(v==='prop'||v==='rear'?0.2:0.16), uvT=[0.5-len/Hm/16,0,0.5+len/Hm/16,0.25];
      const parts=[stripUV(zA-len,zA,a0,a1,1.011,12,1,uvT),stripUV(zA-len,zA,a0,a1,1.011,12,-1,uvT)];
      // logo : carré posé sur chaque face de la dérive (à mi-hauteur)
      const fy=0.45, yc=yf0+finH*fy, zLE=lerp(zf0+finC,zf0+finC-finH*finSweep*0.65,fy), c=lerp(finC,finC*0.42,fy), sz=Math.min(finH*0.55,c*0.6), zc=zLE-c*0.42, xo=0.058*c+0.02;
      for(const side of [1,-1]){ const P4=[[zc+sz/2,yc+sz/2],[zc-sz/2,yc+sz/2],[zc-sz/2,yc-sz/2],[zc+sz/2,yc-sz/2]], pos=[],nor=[],uvs=[];
        P4.forEach(([z,y])=>{ pos.push(side*xo,y,z); nor.push(side,0,0); const u=side>0?(zc+sz/2-z)/sz:(z-(zc-sz/2))/sz, w=(yc+sz/2-y)/sz; uvs.push(u*0.375, 0.25+w*0.75); });
        parts.push({pos,nor,uv:uvs,idx:[0,1,2,0,2,3]}); }
      deco={parts};
    }
    return {P, R, gH, L, span, v, anim, deco, art};
  }

  /* ---------- assemblage glTF ---------- */
  const _cache={};
  /* modèle binaire (.glb) dans un Blob : adresse courte « blob:… ». Avant : une adresse « data: » de plusieurs centaines de Ko,
     que Cesium recopiait dans chacune de ses clés de cache (≈ 100 Mo de texte en 3D) — ce qui faisait fermer la page sur iPhone. */
  function glbUrl(gltf,bin){ const js=new TextEncoder().encode(JSON.stringify(gltf)), jl=(js.length+3)&~3, bl=(bin.length+3)&~3, out=new Uint8Array(28+jl+bl), dv=new DataView(out.buffer);
    dv.setUint32(0,0x46546C67,true); dv.setUint32(4,2,true); dv.setUint32(8,out.length,true);
    dv.setUint32(12,jl,true); dv.setUint32(16,0x4E4F534A,true); out.set(js,20); for(let i=20+js.length;i<20+jl;i++) out[i]=0x20;
    dv.setUint32(20+jl,bl,true); dv.setUint32(24+jl,0x004E4942,true); out.set(bin,28+jl);
    try{ return URL.createObjectURL(new Blob([out],{type:'model/gltf-binary'})); }
    catch(e){ let b=''; for(let i=0;i<out.length;i+=0x8000) b+=String.fromCharCode.apply(null,out.subarray(i,i+0x8000)); return 'data:model/gltf-binary;base64,'+btoa(b); } }
  function hexc(c){ if(!c) return [0.9,0.9,0.92,1]; if(c.startsWith('hsl')){ const m=c.match(/[\d.]+/g).map(Number); const h=m[0]/360,s=m[1]/100,l=m[2]/100; const q=l<.5?l*(1+s):l+s-l*s, p=2*l-q; const f=t=>{ t=(t+1)%1; return t<1/6?p+(q-p)*6*t:t<.5?q:t<2/3?p+(q-p)*(2/3-t)*6:p; }; return [f(h+1/3),f(h),f(h-1/3),1]; }
    const n=parseInt(c.replace('#',''),16); return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255,1]; }
  // texture du décor : nom de la compagnie (haut) et logo (bas, à gauche) — dessinés une fois par compagnie
  const _decoTex={};
  function decoTexture(lv){
    const key=(lv.title||'')+'|'+(lv.tail||''); if(_decoTex[key]) return _decoTex[key];
    const cv=document.createElement('canvas'); cv.width=1024; cv.height=512; const g=cv.getContext('2d'), col=lv.titleColor||lv.tail||'#1e3a8a', name=String(lv.title).toUpperCase();
    g.fillStyle=col; g.textAlign='center'; g.textBaseline='middle'; let fs=96; g.font=`italic 900 ${fs}px "Arial Black", Arial, sans-serif`;
    while(g.measureText(name).width>980&&fs>30){ fs-=4; g.font=`italic 900 ${fs}px "Arial Black", Arial, sans-serif`; }
    g.fillText(name,512,66);
    // logo : anneau blanc, initiales, et un trait d'aile
    const ini=name.replace(/[^A-Z0-9 ]/g,'').split(/\s+/).filter(w=>w&&!['AIR','AIRLINES','AIRWAYS','LINES','THE','DE','DU','LA','LE'].includes(w)).map(w=>w[0]).join('').slice(0,2)||name.slice(0,2);
    g.save(); g.translate(192,320); g.strokeStyle='#ffffff'; g.lineWidth=16; g.beginPath(); g.arc(0,0,150,0,Math.PI*2); g.stroke();
    g.fillStyle='rgba(255,255,255,.95)'; g.beginPath(); g.moveTo(-150,40); g.quadraticCurveTo(0,-40,150,-70); g.quadraticCurveTo(10,0,-150,70); g.closePath(); g.fill();
    g.fillStyle='#ffffff'; g.font='900 120px "Arial Black", Arial, sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(ini,0,-62+130*0.15+40); g.restore();
    return _decoTex[key]=cv.toDataURL('image/png');
  }
  function decoNode(gltf,deco,lv,addView){
    const p=merge(...deco.parts), uv=[]; for(const d of deco.parts) uv.push(...d.uv);
    const Pz=new Float32Array(p.pos), N=new Float32Array(p.nor), T=new Float32Array(uv), I=new Uint16Array(p.idx), mn=[Infinity,Infinity,Infinity], mx=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<Pz.length;i++){ mn[i%3]=Math.min(mn[i%3],Pz[i]); mx[i%3]=Math.max(mx[i%3],Pz[i]); }
    const vp=addView(Pz,34962), vn=addView(N,34962), vt=addView(T,34962), vi=addView(I,34963);
    gltf.accessors.push({bufferView:vp,componentType:5126,count:Pz.length/3,type:'VEC3',min:mn,max:mx},{bufferView:vn,componentType:5126,count:N.length/3,type:'VEC3'},{bufferView:vt,componentType:5126,count:T.length/2,type:'VEC2'},{bufferView:vi,componentType:5123,count:I.length,type:'SCALAR'});
    const a=gltf.accessors.length; const du=decoTexture(lv), raw=atob(du.slice(du.indexOf(',')+1)), png=new Uint8Array(raw.length); for(let i=0;i<raw.length;i++) png[i]=raw.charCodeAt(i); gltf.images=[{bufferView:addView(png),mimeType:'image/png'}]; gltf.samplers=[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}]; gltf.textures=[{source:0,sampler:0}];
    gltf.materials.push({pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0.05,roughnessFactor:0.32},alphaMode:'MASK',alphaCutoff:0.45,doubleSided:true});
    gltf.meshes.push({primitives:[{attributes:{POSITION:a-4,NORMAL:a-3,TEXCOORD_0:a-2},indices:a-1,material:gltf.materials.length-1}]});
    gltf.nodes.push({mesh:gltf.meshes.length-1,name:'deco'}); gltf.scenes[0].nodes.push(gltf.nodes.length-1);
  }
  function uri(m, color, lite){
    const lv=(color&&typeof color==='object')? color : {tail:color, stripe:color};
    const key=(m.id||'X')+'|'+JSON.stringify(lv)+(lite?'|L':''); if(_cache[key]) return _cache[key];
    const B=build(m,lv,lite), lc=hexc(lv.tail||'#1e5ba8'), sc=hexc(lv.stripe||lv.tail||'#1e5ba8');
    const mats={white:lv.body?hexc(lv.body):[0.95,0.96,0.97,1], grey:[0.8,0.82,0.86,1], line:[0.42,0.45,0.5,1], spin:[0.77,0.81,0.86,1], tail:lc, stripe:sc, rdcY:[0.97,0.84,0.09,1], rdcR:[0.81,0.06,0.13,1], dark:[0.1,0.12,0.18,1], glass:[0.055,0.15,0.24,1], eng:lv.engine?hexc(lv.engine):[0.86,0.88,0.9,1], fan:[0.12,0.13,0.16,1], prop:[0.15,0.15,0.17,0.32], gear:[0.55,0.57,0.6,1], tire:[0.06,0.06,0.07,1], hub:[0.8,0.82,0.85,1], blade:[0.46,0.48,0.53,1], pblade:[0.13,0.13,0.15,1], rev:[0.16,0.17,0.19,1], lit:[0.32,0.27,0.17,1]};
    const gltf={asset:{version:'2.0',generator:'Hakvision Empire 3D'}, scene:0, scenes:[{nodes:[]}], nodes:[], meshes:[], materials:[], accessors:[], bufferViews:[], buffers:[]};
    const chunks=[]; let off=0; const matIx={};
    const addView=(arr,target)=>{ const bytes=new Uint8Array(arr.buffer); const pad=(4-bytes.length%4)%4; chunks.push(bytes); if(pad) chunks.push(new Uint8Array(pad));
      gltf.bufferViews.push({buffer:0,byteOffset:off,byteLength:bytes.length,target}); off+=bytes.length+pad; return gltf.bufferViews.length-1; };
    const material=k=>{ if(matIx[k]!==undefined) return matIx[k]; const c=mats[k];
      gltf.materials.push({pbrMetallicRoughness:{baseColorFactor:c,metallicFactor:k==='glass'?0.6:k==='spin'||k==='blade'||k==='hub'?0.6:k==='eng'?0.3:k==='grey'?0.15:0.06,roughnessFactor:k==='glass'?0.1:k==='white'||k==='tail'||k==='stripe'?0.3:k==='eng'?0.34:0.48},doubleSided:true, ...(k==='lit'?{emissiveFactor:[1,0.78,0.42]}:{}), ...(c[3]<1?{alphaMode:'BLEND'}:{})});
      return matIx[k]=gltf.materials.length-1; };
    // un maillage par nœud (corps, train, chaque pièce mobile)
    const mesh=parts=>{ const prims=[];
      for(const [k,list] of Object.entries(parts)){
        if(!list||!list.length) continue; const p=merge(...list); if(!p.idx.length) continue;
        const Pz=new Float32Array(p.pos), N=new Float32Array(p.nor), I=(p.pos.length/3>65000)? new Uint32Array(p.idx) : new Uint16Array(p.idx);
        const mn=[Infinity,Infinity,Infinity], mx=[-Infinity,-Infinity,-Infinity];
        for(let i=0;i<Pz.length;i++){ mn[i%3]=Math.min(mn[i%3],Pz[i]); mx[i%3]=Math.max(mx[i%3],Pz[i]); }
        const vp=addView(Pz,34962), vn=addView(N,34962), vi=addView(I,34963);
        gltf.accessors.push({bufferView:vp,componentType:5126,count:Pz.length/3,type:'VEC3',min:mn,max:mx},{bufferView:vn,componentType:5126,count:N.length/3,type:'VEC3'},{bufferView:vi,componentType:I instanceof Uint32Array?5125:5123,count:I.length,type:'SCALAR'});
        const a=gltf.accessors.length; prims.push({attributes:{POSITION:a-3,NORMAL:a-2},indices:a-1,material:material(k)});
      }
      if(!prims.length) return -1; gltf.meshes.push({primitives:prims}); return gltf.meshes.length-1; };
    // hide = pièce masquée au repos (inverseurs, hublots éclairés) : un avion garé ou sans animation reste correct
    const node=(name,parts,T,hide)=>{ const m=mesh(parts); if(m<0) return; gltf.nodes.push({mesh:m,name,...(T&&(T[0]||T[1]||T[2])?{translation:T}:{}),...(hide?{scale:[0.001,0.001,0.001]}:{})}); gltf.scene=0; gltf.scenes[0].nodes.push(gltf.nodes.length-1); };
    const body={}, gearP={gear:B.P.gear, tire:B.P.tire}; for(const [k,l] of Object.entries(B.P)) if(k!=='gear'&&k!=='tire') body[k]=l;
    node('body',body); node('gear',gearP);
    for(const an of B.anim) node(an.name,an.P,an.T,an.kind==='rev'||an.kind==='win'||an.kind==='pdisc');
    if(B.deco) try{ decoNode(gltf,B.deco,lv,addView); }catch(e){ console.warn('décor avion',e); }
    const all=new Uint8Array(off); let o=0; for(const c of chunks){ all.set(c,o); o+=c.length; }
    gltf.buffers.push({byteLength:off});
    return _cache[key]={uri:glbUrl(gltf,all), R:B.R, gH:B.gH, L:B.L, span:B.span, v:B.v,
      art:B.art, anim:B.anim.map(a=>({name:a.name,kind:a.kind,sg:a.sg,axis:a.axis,fw:a.fw,ang:a.ang,slow:a.slow}))};
  }
  /* ---------- configuration de vol : volets, train, aérofreins, inverseurs ---------- */
  // ph = phase (0 embarquement … 8 roulage), alt en m au-dessus de l'aéroport, spd en km/h
  function cfg(ph,alt,gnd,spd,hold,push,v){
    const jet=!(v==='prop'||v==='single'||v==='otter'), r={flap:0,gear:1,spl:0,rev:0,n1:ph===0?0:ph===1?(push?0.12:0.25):ph===2?1:ph===3?0.9:ph===4?0.8:ph===5?0.4:ph===6?0.55:ph===7?(gnd&&(spd===undefined||spd>75)?0.8:0.35):0.25};
    if(ph===1) r.flap=push?0:15;
    else if(ph===2){ r.flap=15; r.gear=alt>12?0:1; }
    else if(ph===3){ r.flap=alt<900?10:alt<1500?5:0; r.gear=0; }
    else if(ph===4){ r.gear=0; }
    else if(ph===5){ r.gear=0; r.flap=alt<2000?5:0; }
    else if(ph===6){ if(hold){ r.gear=0; r.flap=5; } else { r.flap=alt>700?15:alt>400?25:35; r.gear=alt<700?1:0; } }
    else if(ph===7){ r.flap=35; if(gnd){ r.spl=jet?50:0; r.rev=jet&&(spd===undefined||spd>75)?1:0; } }
    return r;
  }
  // mouvement réaliste (vitesses de sortie en temps réel)
  function step(an,tg,dt){
    const mv=(k,rate)=>{ const d=tg[k]-an[k], m=rate*dt; an[k]+=Math.abs(d)<=m?d:Math.sign(d)*m; };
    mv('flap',6); mv('spl',70); mv('gear',0.16); mv('rev',1.5); if(an.n1===undefined||isNaN(an.n1)) an.n1=tg.n1||0; mv('n1',0.1); return an;
  }
  // transformations des nœuds glTF pour Cesium (objets réutilisés d'une image à l'autre)
  function pose(mi,an,out){
    const C=Cesium; out=out||{}; const trs=k=>out[k]||(out[k]=new C.TranslationRotationScale());
    const g=an.gear, n1=an.n1||0, now=performance.now(), dtf=Math.min(0.1,(now-(an.ft||now))/1000); an.ft=now;
    an.fa=((an.fa||0)+dtf*(n1>0.02?(0.45+n1*2.6)*6.2832:0))%6.283185;     // angle des soufflantes / hélices (un tour au plus)
    if(!mi.art){ const tg=trs('gear'); if(g<0.04) C.Cartesian3.fromElements(0.001,0.001,0.001,tg.scale); else C.Cartesian3.fromElements(0.55+0.45*g,0.2+0.8*g,1,tg.scale); }
    for(const a of mi.anim||[]){ const t=trs(a.name);
      if(a.kind==='gear'){ if(!a.ax) a.ax=new C.Cartesian3(a.axis[0],a.axis[1],a.axis[2]); const e=g*g*(3-2*g), sc=g<0.03?0.001:1; C.Quaternion.fromAxisAngle(a.ax,-a.sg*(1-e)*(a.ang||1.5),t.rotation); C.Cartesian3.fromElements(sc,sc,sc,t.scale); continue; }
      if(a.kind==='fan'){ if(!a.ax) a.ax=new C.Cartesian3(0,0,1); C.Quaternion.fromAxisAngle(a.ax,a.sg*an.fa,t.rotation); if(a.slow){ const sc=n1>0.45?0.001:1; C.Cartesian3.fromElements(sc,sc,sc,t.scale); } continue; }
      if(a.kind==='pdisc'){ const sc=n1>0.45?1000:1; C.Cartesian3.fromElements(sc,sc,sc,t.scale); continue; }
      if(a.kind==='slat'){ if(!a.ax) a.ax=new C.Cartesian3(a.axis[0],a.axis[1],a.axis[2]); const k=Math.min(1,an.flap/15); C.Quaternion.fromAxisAngle(a.ax,a.sg*k*0.3,t.rotation); C.Cartesian3.fromElements(a.fw[0]*k,a.fw[1]*k,a.fw[2]*k,t.translation); continue; }
      if(a.kind==='flap'||a.kind==='spl'){ if(!a.ax) a.ax=new C.Cartesian3(a.axis[0],a.axis[1],a.axis[2]);
        if(a.kind==='flap'){ const k=an.flap/35; C.Quaternion.fromAxisAngle(a.ax,-a.sg*an.flap*Math.PI/180,t.rotation); C.Cartesian3.fromElements(a.fw[0]*k,a.fw[1]*k,a.fw[2]*k,t.translation); }
        else C.Quaternion.fromAxisAngle(a.ax,a.sg*an.spl*Math.PI/180,t.rotation); }
      else { const s=(a.kind==='rev'?an.rev>0.3:an.lit)?1000:1; C.Cartesian3.fromElements(s,s,s,t.scale); }   // masqué au repos (échelle 0,001 dans le glTF)
    }
    return out;
  }
  return {uri, variantOf, build, cfg, step, pose};
})();

'use strict';
// Chaussées de Kinshasa. La couche d'imagerie suit le relief du globe.
// Les distances utilisées par le dessin, les voitures et les piétons sont en mètres.
const KIN_VOIRIE={data:null,loading:null,layer:null,viewer:null,cars:[],walkers:[],active:false};
function kinRoute(line){
  const [type,one,lanes]=line,pts=[],cum=[];
  const raw=[];
  for(let i=3;i<line.length;i+=2) raw.push({lat:line[i]/1e5,lon:line[i+1]/1e5});
  const route=typeof xpRoadAvoid==='function'?xpRoadAvoid(raw):raw;
  for(const p of route){
    const prev=pts.at(-1),d=prev?Math.hypot((p.lat-prev.lat)*110600,(p.lon-prev.lon)*111000):0;
    if(prev&&d<.2) continue;
    pts.push(p);cum.push((cum.at(-1)||0)+d);
  }
  if(pts.length<2) return null;
  const lat=pts.map(p=>p.lat),lon=pts.map(p=>p.lon);
  const width=type===6?4.7:Math.max(4.5,lanes*(type<3?3.35:3.05));
  return {type,one,lanes,width,pts,cum,len:cum.at(-1),s:Math.min(...lat),n:Math.max(...lat),w:Math.min(...lon),e:Math.max(...lon)};
}
function kinRouteIndex(axes,local){
  const grid=new Map(),paths=[],junctions=new Set();
  function insert(line){
    const p=kinRoute(line); if(!p) return;
    if(p.len>44&&p.type<=5) paths.push(p);
    if(p.type<=4)for(const v of [p.pts[0],p.pts.at(-1)])junctions.add(v.lat+','+v.lon);
    for(let i=Math.floor(p.s*100);i<=Math.floor(p.n*100);i++)
      for(let j=Math.floor(p.w*100);j<=Math.floor(p.e*100);j++){
        const key=i*10000+j;
        if(!grid.has(key))grid.set(key,[]);
        grid.get(key).push(p);
      }
  }
  for(const line of axes)insert(line);
  for(const rows of Object.values(local))for(const [dirt,...coords] of rows)insert([dirt?6:5,0,2,...coords]);
  for(const p of paths){
    p.crossings=p.pts.map((v,i)=>junctions.has(v.lat+','+v.lon)?p.cum[i]:null).filter(d=>d!==null);
  }
  return {paths,query(s,w,n,e){
    const found=new Set();
    for(let i=Math.floor(s*100);i<=Math.floor(n*100);i++)
      for(let j=Math.floor(w*100);j<=Math.floor(e*100);j++)
        for(const p of grid.get(i*10000+j)||[])if(p.s<n&&p.n>s&&p.w<e&&p.e>w)found.add(p);
    return [...found];
  }};
}
function kinAsphalt(data){
  const C=Cesium,scheme=new C.WebMercatorTilingScheme(),size=512;
  const rectangle=C.Rectangle.fromDegrees(15.20,-4.50,15.52,-4.24);
  const blank=document.createElement('canvas');blank.width=blank.height=1;
  return {tilingScheme:scheme,rectangle,tileWidth:size,tileHeight:size,minimumLevel:0,maximumLevel:19,
    errorEvent:new C.Event(),hasAlphaChannel:true,credit:new C.Credit('© OpenStreetMap'),
    getTileCredits(){},pickFeatures(){},
    requestImage(x,y,z){
      if(z<11)return Promise.resolve(blank);
      const rect=scheme.tileXYToRectangle(x,y,z),deg=180/Math.PI;
      const w=rect.west*deg,n=rect.north*deg,e=rect.east*deg,s=rect.south*deg;
      const scale=size/((e-w)*111000),lines=data.query(s-.0002,w-.0002,n+.0002,e+.0002)
        .filter(p=>z>=14||p.type<=3).sort((a,b)=>b.type-a.type);
      if(!lines.length)return Promise.resolve(blank);
      const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
      const ctx=canvas.getContext('2d'),X=q=>(q.lon-w)*size/(e-w),Y=q=>(n-q.lat)*size/(n-s);
      ctx.lineJoin='round';ctx.lineCap='round';
      const projected=lines.map(p=>{
        const path=new Path2D();
        for(let i=0;i<p.pts.length;i++){
          const a=p.pts[i];
          if(i)path.lineTo(X(a),Y(a));else path.moveTo(X(a),Y(a));
        }
        return {p,path};
      });
      const stroke=(path,width,color)=>{
        ctx.lineWidth=Math.max(.35,width*scale);ctx.strokeStyle=color;ctx.stroke(path);
      };
      // D'abord les trottoirs de tous les tronçons pour dégager les intersections.
      for(const {path,p} of projected)if(p.type<6){
        const edge=p.width+(p.type<5?4.4:2.1);
        stroke(path,edge+.45,'#655e51');
        stroke(path,edge,p.type<5?'#b8ab94':'#a08e74');
        stroke(path,p.width+.5,'#e1d4bc');
      }
      for(const {path,p} of projected){
        stroke(path,p.width,p.type===6?'#ad8766':p.type===5?'#817a71':p.type<3?'#494b4e':'#575958');
        if(p.type<5&&z>=16)stroke(path,p.width-.9,'#555657');
      }
      if(z>=15)for(const {p} of projected){
        if(p.type>4)continue;
        const lane=p.width/p.lanes;
        for(let i=1;i<p.pts.length;i++){
          const a=p.pts[i-1],b=p.pts[i],dx=X(b)-X(a),dy=Y(b)-Y(a);
          const len=Math.hypot(dx,dy)/scale;
          if(len<.2)continue;
          ctx.save();ctx.translate(X(a),Y(a));ctx.rotate(Math.atan2(dy,dx));ctx.scale(scale,scale);
          ctx.lineCap='butt';
          const trim=p.type>=4?8:4;
          const start=Math.max(0,trim-p.cum[i-1]),end=Math.min(len,p.len-p.cum[i-1]-trim);
          const mark=(offset,width,color,dash=[])=>{
            if(end<=start)return;
            ctx.setLineDash(dash);ctx.lineDashOffset=p.cum[i-1];
            ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
            ctx.moveTo(start,offset);ctx.lineTo(end,offset);ctx.stroke();
          };
          for(let k=0;k<=p.lanes;k++){
            const edge=k===0||k===p.lanes,median=!p.one&&k*2===p.lanes;
            const y0=(k-p.lanes/2)*lane+(edge?(k===0 ? .29 : -.29):0);
            mark(y0,.15,median?'#e7c576':'#eee9d9',edge||median?[]:[3.2,5.4]);
          }
          // Traversées indicatives près des extrémités d'avenues.
          if(p.type<=3&&p.len>90&&len>24&&p.crossings.includes(p.cum[i-1])){
            ctx.fillStyle='#eee9da';
            for(let u=-p.width/2+.5;u<p.width/2-.45;u+=.94)ctx.fillRect(8,u,3.2,.46);
            ctx.fillRect(5,p.one?-p.width/2+.35:0,.4,p.one?p.width-.7:p.width/2-.35);
          }
          ctx.restore();
        }
      }
      return Promise.resolve(canvas);
    }};
}
// Emplacement sur une ligne brisée. Le cap moyen évite un saut d'orientation au virage.
function kinOnPath(p,d,offset=0){
  let j=1;while(j<p.cum.length-1&&p.cum[j]<d)j++;
  const a=p.pts[j-1],b=p.pts[j],len=p.cum[j]-p.cum[j-1];
  const f=Math.min(1,Math.max(0,(d-p.cum[j-1])/len));
  const dx=(b.lon-a.lon)*111000/len,dy=(b.lat-a.lat)*110600/len;
  return {lat:a.lat+(b.lat-a.lat)*f-offset*dx/110600,
    lon:a.lon+(b.lon-a.lon)*f+offset*dy/111000,hd:Math.atan2(dx,dy)};
}
function kinClosest(p,v){
  let best=Infinity,d=0;
  for(let i=1;i<p.pts.length;i++){
    const a=p.pts[i-1],b=p.pts[i],x=(v.lon-a.lon)*111000,y=(v.lat-a.lat)*110600;
    const dx=(b.lon-a.lon)*111000,dy=(b.lat-a.lat)*110600;
    const f=Math.max(0,Math.min(1,(dx*x+dy*y)/(dx*dx+dy*dy)));
    const dist=Math.hypot(x-dx*f,y-dy*f);
    if(dist<best){best=dist;d=p.cum[i-1]+f*(p.cum[i]-p.cum[i-1]);}
  }
  return {p,d,dist:best};
}
function kinPopulate(v,agl){
  const K=KIN_VOIRIE,C=Cesium;
  const radius=Math.min(1000,Math.max(190,agl*1.65)),pad=radius/110000;
  const roads=K.data.query(v.lat-pad,v.lon-pad,v.lat+pad,v.lon+pad)
    .filter(p=>p.len>44&&p.type<6).map(p=>kinClosest(p,v)).filter(r=>r.dist<radius)
    .sort((a,b)=>a.dist-b.dist);
  for(const walking of [false,true]){
    const pool=walking?K.walkers:K.cars;
    const count=walking?(agl>400?0:GQ.mini?4:GQ.mob?8:24):(agl>1600?0:GQ.mini?12:GQ.mob?30:92);
    const nearby=roads.filter(r=>!walking||r.p.type>=2&&r.p.type<=4&&r.dist<220);
    const avenues=nearby.filter(r=>r.p.type<=3&&r.dist<radius*.72);
    const models=walking?['marche-a','marche-b','marche-c']:['berline','taxi','bleue','minibus','berline','taxi'];
    for(let i=0;i<Math.max(count,pool.length);i++){
      let m=pool[i];
      if(i>=count||!nearby.length){if(m){m.p=null;m.e.show=false;}continue;}
      if(!m){
        const uri='kin/'+models[i%models.length]+'.glb';
        const e=G.viewer.entities.add({show:false,position:C.Cartesian3.ZERO,model:{uri,
          runAnimations:false,shadows:C.ShadowMode.ENABLED,
          distanceDisplayCondition:new C.DistanceDisplayCondition(0,walking?450:1800)}});
        m=pool[i]={e,walking,bus:uri.includes('minibus')};
        if(walking){
          // Le pas dépend de la distance même en simulation accélérée.
          const bones={};
          for(const [j,angle] of [18,-19,-18,19].entries()){
            const name=j?'Empty.00'+j:'Empty';
            bones[name]=new C.NodeTransformationProperty({
              rotation:new C.CallbackProperty((time,result)=>C.Quaternion.fromAxisAngle(C.Cartesian3.UNIT_X,
                C.Math.toRadians(angle)*(Math.sin((m.d||0)*4.6)-1),result),false)
            });
          }
          e.model.nodeTransformations=new C.PropertyBag(bones);
        }
      }
      if(m.p&&Math.hypot((m.lat-v.lat)*110600,(m.lon-v.lon)*111000)<radius*1.2)continue;
      m.p=null;m.e.show=false;
      for(let attempt=0;attempt<8;attempt++){
        const choices=(i%3||m.bus)&&avenues.length?avenues:nearby;
        const r=choices[Math.floor(Math.random()**2*choices.length)],p=r.p;
        if(m.bus&&p.type>3)continue;
        const d=Math.min(p.len-9,Math.max(9,r.d+(Math.random()-.5)*radius*1.7));
        const dir=(!walking&&p.one)||Math.random()<.5?1:-1;
        const lane=Math.floor(Math.random()*p.lanes);
        const offset=walking?(!p.one&&Math.random()<.5?-1:1)*(p.width/2+1.23):(lane+.5-p.lanes/2)*p.width/p.lanes;
        if(pool.some(o=>o.p===p&&Math.abs(o.offset-offset)<1&&Math.abs(o.d-d)<(walking?2:11)))continue;
        const q=kinOnPath(p,d,offset);
        Object.assign(m,{p,d,dir:p.one||walking?dir:offset>0?1:-1,offset,lat:q.lat,lon:q.lon,
          speed:walking?1.12+Math.random()*.38:[18,15,12,10,8,6][p.type],next:0});
        break;
      }
    }
  }
}
function kinAnimate(dt,now){
  const C=Cesium,K=KIN_VOIRIE;
  for(const pool of [K.cars,K.walkers])for(const m of pool){
    const p=m.p;if(!p)continue;
    if(!m.walking){
      let gap=Infinity;
      for(const o of pool)if(o!==m&&o.p===p&&o.offset===m.offset){
        const ahead=(o.d-m.d)*m.dir;
        if(ahead>0)gap=Math.min(gap,ahead);
      }
      const target=Math.min([18,15,12,10,8,6][p.type],Math.max(0,(gap-6)*.8));
      m.speed+=Math.max(-5*dt,Math.min(2*dt,target-m.speed));
      if(gap<6.2)m.speed=0;
    }
    m.d+=dt*m.dir*m.speed;
    if(m.d<=3||m.d>=p.len-3){m.e.show=false;m.p=null;continue;}
    const q=kinOnPath(p,m.d,m.offset);
    if(now>=m.next){
      m.next=now+320;
      const h=typeof groundAt==='function'?groundAt(q.lat,q.lon):0;
      m.gh=typeof terrElevSync==='function'?(terrElevSync(q.lat,q.lon)??h):h;
    }
    const pos=C.Cartesian3.fromDegrees(q.lon,q.lat,m.gh+.09);
    const a=kinOnPath(p,m.d-2),b=kinOnPath(p,m.d+2);
    const hd=Math.atan2((b.lon-a.lon)*111000,(b.lat-a.lat)*110600);
    m.e.position=pos;m.lat=q.lat;m.lon=q.lon;
    m.e.orientation=C.Transforms.headingPitchRollQuaternion(pos,new C.HeadingPitchRoll(hd-m.dir*Math.PI/2,0,0));
    m.e.show=true;
  }
}
function kinHide(){
  const K=KIN_VOIRIE;
  if(!K.active)return;
  if(K.ownShadows&&K.viewer&&!K.viewer.isDestroyed()){
    K.viewer.shadows=false;K.ownShadows=false;
  }
  K.active=false;
  for(const m of [...K.walkers,...K.cars]){m.e.show=false;m.p=null;}
  if(K.layer&&!K.layer.isDestroyed())K.layer.show=false;
}
function kinTraffic(v,agl){
  const K=KIN_VOIRIE,V=G.viewer;
  if(v.lat< -4.5||v.lat> -4.24||v.lon<15.2||v.lon>15.52||G.tiles||agl>9000){kinHide();return false;}
  if(!K.data){
    if(!K.loading&&Date.now()>(K.retry||0))K.loading=Promise.all(['avenues','streets'].map(name=>fetch('kin/'+name+'.json').then(r=>r.json())))
      .then(([a,b])=>{K.data=kinRouteIndex(a,b);}).catch(()=>{K.loading=null;K.retry=Date.now()+15000;});
    return false;
  }
  if(K.viewer!==V){
    K.viewer=V;K.layer=null;K.cars=[];K.walkers=[];
  }
  if(!K.layer||!V.imageryLayers.contains(K.layer))K.layer=V.imageryLayers.addImageryProvider(kinAsphalt(K.data));
  K.active=true;K.layer.show=true;
  if(!G.follow&&GQ.hq&&typeof fxShadows==='function'){
    const want=agl<1250&&!GQ.mob;
    if(want&&!V.shadows){fxShadows(true);K.ownShadows=true;}
    if(!want&&K.ownShadows){fxShadows(false);K.ownShadows=false;}
  }else if(G.follow) K.ownShadows=false;
  kinPopulate(v,agl);
  return true;
}

// Mâts et arbres d'alignement, attachés à la même case que les bâtiments.
function kinSidewalk(c,gb,trees){
  const data=KIN_VOIRIE.data;
  if(!data||GQ.mini)return null;
  const C=Cesium,instances=[],lights=new C.PointPrimitiveCollection();
  const vertexFormat=C.PerInstanceColorAppearance.VERTEX_FORMAT;
  for(const p of data.query(c.s,c.w,c.n,c.e)){
    if(p.type>3||p.len<60)continue;
    for(let d=18;d<p.len-10;d+=38){
      if(p.crossings.some(k=>Math.abs(k-d)<10))continue;
      for(const side of p.one?[1]:[1,-1]){
        const q=kinOnPath(p,d,side*(p.width/2+1.85));
        if(q.lat<c.s||q.lat>=c.n||q.lon<c.w||q.lon>=c.e)continue;
        if(p.type<3){
          const tree=kinOnPath(p,d+7,side*(p.width/2+4.8));
          if(!p.crossings.some(k=>Math.abs(k-d-7)<8))trees.push({...tree,h:6.5+(d%5)*.8});
        }
        const frame=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(q.lon,q.lat,gb(q)));
        const m=C.Matrix4.multiply(frame,C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ(-q.hd)),new C.Matrix4());
        const place=(x,z)=>C.Matrix4.multiplyByTranslation(m,new C.Cartesian3(x,0,z),new C.Matrix4());
        function part(geometry,x,z,paint){
          instances.push(new C.GeometryInstance({geometry,modelMatrix:place(x,z),
            attributes:{color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(paint))}}));
        }
        part(new C.CylinderGeometry({length:9.6,topRadius:.063,bottomRadius:.135,slices:6,vertexFormat}),0,4.35,'#535857');
        part(C.BoxGeometry.fromDimensions({dimensions:new C.Cartesian3(2.65,.105,.12),vertexFormat}),-side*1.26,9.1,'#697172');
        part(C.BoxGeometry.fromDimensions({dimensions:new C.Cartesian3(.91,.42,.18),vertexFormat}),-side*2.6,9.02,'#b7b6ac');
        lights.add({position:C.Matrix4.getTranslation(place(-side*2.6,8.9),new C.Cartesian3()),
          pixelSize:5,color:C.Color.fromCssColorString('#ffdd99'),scaleByDistance:new C.NearFarScalar(50,1.35,1900,.3)});
      }
    }
  }
  if(!instances.length){lights.destroy();return null;}
  const col=new C.PrimitiveCollection();
  col.add(new C.Primitive({geometryInstances:instances,allowPicking:false,
    appearance:new C.PerInstanceColorAppearance({closed:true,translucent:false})}));
  lights.show=rdNight();col.add(lights);RD.lamps.push(lights);
  return col;
}

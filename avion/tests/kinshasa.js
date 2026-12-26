// node avion/tests/kinshasa.js — données locales uniquement.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f));
const sandbox={window:{fetch:()=>{}},fetch:async f=>new Response(read(f)),Response};
vm.createContext(sandbox);
vm.runInContext(read('kin-local.js').toString(),sandbox);
(async()=>{
  const keys=vm.runInContext('[...OC_KIN.keys]',sandbox);
  let volumes=0, trees=0;
  for(const key of keys){
    const t=JSON.parse(read('kin/oc'+key+'.json'));
    assert.equal(t.t.length%3,0);
    assert(t.t.every(Number.isFinite));
    trees+=t.t.length/3;
    for(const row of t.b){
      assert(row.length>=13&&row.length%2===1&&row.slice(7).every(Number.isFinite));
      assert(row[1]>row[2]);
      const el=sandbox.ocBuilding(row);
      assert.equal(el.geometry[0],el.geometry.at(-1));
      volumes++;
    }
  }
  const towers=await sandbox.kinAnswer('way["building"](-4.3200,15.3000,-4.2900,15.3300);out geom 40;');
  const sozacom=towers.elements.filter(e=>e.id===831449546);
  assert.equal(sozacom.length,5);
  assert.equal(sozacom.filter(e=>e.tags.name==='SOZACOM').length,1);
  assert.equal(Math.max(...sozacom.map(e=>e.tags.height)),79);
  assert.equal(await sandbox.kinAnswer('way["building"](48.8200,2.3000,48.8400,2.3500);out geom 30;'),null);
  const c={key:'F-574,2041',s:-4.305,w:15.3075,n:-4.2975,e:15.315};
  const real=await sandbox.kinReal(c,100);
  assert(real.length&&real.length<=100&&real.every(e=>e.tags.oc));
  vm.runInContext(read('rues-kin.js').toString(),sandbox);
  const local=JSON.parse(read('kin/streets.json'));
  const axes=JSON.parse(read('kin/avenues.json'));
  const network=sandbox.kinRouteIndex(axes,local);
  const main=network.query(c.s,c.w,c.n,c.e).filter(p=>p.one&&p.lanes===4);
  assert(main.length>=2);
  assert(main.every(p=>p.width===13.4));
  for(const p of network.paths){
    assert(p.cum.every((d,i)=>Number.isFinite(d)&&(!i||d>p.cum[i-1])));
    const mid=sandbox.kinOnPath(p,p.len/2);
    assert(sandbox.kinClosest(p,mid).dist<.01);
  }
  for(const name of ['berline','bleue','minibus','taxi','marche-a','marche-b','marche-c']){
    const b=read('kin/'+name+'.glb');
    assert.equal(b.readUInt32LE(8),b.length);
    const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    if(name.startsWith('marche'))assert.equal(gltf.nodes.filter(n=>n.name.startsWith('Empty')).length,4);
  }
  const lines=Object.values(JSON.parse(read('kin/streets.json'))).flat();
  assert(lines.every(l=>l.length>=5&&l.length%2===1&&l.every(Number.isFinite)));
  const glb=read('kin/limete.glb');
  assert.equal(glb.readUInt32LE(8),glb.length);
  assert.equal(glb.toString('ascii',0,4),'glTF');
  console.log({volumes,trees,segments:lines.length});
})().catch(err=>{console.error(err);process.exitCode=1;});

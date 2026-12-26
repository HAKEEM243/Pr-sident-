// Exécuter dans avion/. Mêmes tracés OSM que kin-local, précis au 1/100 000°.
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
const ways=new Map();
for(const file of readdirSync('kin').filter(f=>/^t-\d+_\d+\.json$/.test(f))){
  const {i,j,r}=JSON.parse(readFileSync('kin/'+file));
  for(const [type,oneway,pts] of r){
    const path=pts.map((v,k)=>v+3000*(k%2?j:i));
    // Nombre de voies indicatif sauf sur le boulevard du 30 Juin (4 par sens).
    const juin=type===2&&oneway&&['-431091,1528862','-430517,1530363','-430161,1531600'].includes(path.slice(0,2).join(','))&&path.length>12;
    const lanes=juin?4:oneway?[3,3,2,2,1][type]:[6,4,4,2,2][type];
    ways.set(path.join(','),[type,Number(oneway),lanes,...path]);
  }
}
writeFileSync('kin/avenues.json',JSON.stringify([...ways.values()]));

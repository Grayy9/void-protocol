import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sectors,sectorForWave,createBattlefield} from '../dist/battlefields.js';
import {blocked} from '../dist/combat.js';
import {createNavigator} from '../dist/navigation.js';

test('six sectors rotate after three waves from any selected starting sector',()=>{
 assert.equal(sectors.length,6);
 assert.equal(new Set(sectors.map(s=>s.id)).size,6);
 for(let start=0;start<6;start++){
  assert.equal(sectorForWave(1,start),sectors[start]);
  assert.equal(sectorForWave(3,start),sectors[start]);
  assert.equal(sectorForWave(4,start),sectors[(start+1)%6]);
  assert.equal(sectorForWave(19,start),sectors[start]);
 }
 assert.equal(sectorForWave(0),sectors[0]);
 assert.equal(sectorForWave(1,999),sectors[0]);
});

test('each sector has its own independent cover layout and six safe pulse positions',()=>{
 const signatures=new Set();
 for(const sector of sectors){
  const map=createBattlefield(sector.id);
  signatures.add(JSON.stringify(map.covers));
  assert.ok(map.covers.length>=6);
  assert.equal(map.capacitors.length,6);
  assert.equal(blocked(map.entry.x,map.entry.z,map.covers,1.6),false);
  for(const [x,z] of map.capacitors)assert.equal(blocked(x,z,map.covers,.65),false,sector.id+' pulse '+x+','+z);
  assert.ok(map.terminals.length>=4);
  for(const [x,z] of map.terminals)assert.equal(blocked(x,z,map.covers,1),false,sector.id+' terminal');
  map.covers[0].x=999;map.capacitors[0][0]=999;
  assert.notEqual(createBattlefield(sector.id).covers[0].x,999);
  assert.notEqual(createBattlefield(sector.id).capacitors[0][0],999);
 }
 assert.equal(signatures.size,6);
 assert.deepEqual(createBattlefield('unknown').covers,createBattlefield('dock').covers);
});

test('walkable deck stays connected with clear routes to pulse tanks and terminals',()=>{
 for(const sector of sectors){
  const map=createBattlefield(sector.id),free=new Set();
  for(let x=-22;x<=22;x++)for(let z=-16;z<=47;z++)if(!blocked(x,z,map.covers,.7))free.add(x+','+z);
  const visited=new Set(['0,-11']),queue=[[0,-11]];
  for(let i=0;i<queue.length;i++){
   const [x,z]=queue[i];
   for(const [nx,nz] of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){
    const key=nx+','+nz;
    if(free.has(key)&&!visited.has(key)){visited.add(key);queue.push([nx,nz])}
   }
  }
  assert.equal(visited.size,free.size,sector.id+' connected deck');
  for(const point of [...map.capacitors,...map.terminals])assert.ok(visited.has(point.join(',')),sector.id+' reachable prop');
 }
});

test('enemy navigation can reach the entry around each new map layout',()=>{
 for(const sector of sectors){
  const map=createBattlefield(sector.id),chase=createNavigator(map.covers);
  for(const x of [-18,0,18]){
   const enemy={x,z:46};
   for(let step=0;step<1800&&Math.hypot(enemy.x,enemy.z+11)>2.9;step++){
    const target=chase(enemy,map.entry),dx=target.x-enemy.x,dz=target.z-enemy.z,d=Math.hypot(dx,dz)||1,v=Math.min(.12,d);
    const nx=enemy.x+dx/d*v,nz=enemy.z+dz/d*v;
    assert.equal(blocked(nx,nz,map.covers,.65),false,sector.id+' nav step');enemy.x=nx;enemy.z=nz;
   }
   assert.ok(Math.hypot(enemy.x,enemy.z+11)<=2.9,sector.id+' at '+x);
  }
 }
});

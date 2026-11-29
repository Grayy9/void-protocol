import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCapacitors,armCapacitor,advanceCapacitors,capacitorRayTarget,capacitorBlastReaches,drawCapacitor} from '../dist/capacitors.js';

const node=(x=0,z=0,wave=1)=>({...createCapacitors(wave,[])[0],x,z});
const wall={x:0,z:3,w:4,d:1};

test('tank positions are authored outside cover and each wave creates independent state',()=>{
 const covers=[{x:-8,z:3,w:5,d:3},{x:8,z:9,w:5,d:3},{x:-7,z:20,w:4,d:4},{x:7,z:31,w:5,d:3},{x:-15,z:35,w:3,d:6},{x:15,z:21,w:3,d:5}];
 const tanks=createCapacitors(1,covers);assert.equal(tanks.length,6);
 assert.ok(tanks.every(t=>t.status==='idle'&&t.damage===128));
 for(const t of tanks)assert.ok(covers.every(b=>Math.abs(t.x-b.x)>=b.w/2+.6||Math.abs(t.z-b.z)>=b.d/2+.6));
 armCapacitor(tanks[0]);assert.equal(createCapacitors(1,covers)[0].status,'idle');
 assert.equal(createCapacitors(100,covers)[0].damage,280);
});

test('one hit arms a tank and repeated hits cannot delay its single detonation',()=>{
 const t=node();assert.equal(armCapacitor(t),true);advanceCapacitors([t],.3,[]);
 assert.equal(armCapacitor(t),false);assert.ok(Math.abs(t.remaining-.25)<1e-8);
 assert.equal(advanceCapacitors([t],.249,[]).length,0);
 assert.equal(advanceCapacitors([t],.0011,[]).length,1);
 assert.equal(t.status,'spent');assert.equal(t.hp,0);assert.equal(advanceCapacitors([t],10,[]).length,0);
});

test('chain detonation keeps a .18s delay and yields the same result across frame sizes',()=>{
 const a=[node(0,0),node(0,5),node(0,10)];armCapacitor(a[0]);
 assert.equal(advanceCapacitors(a,.55,[]).length,1);assert.equal(a[1].status,'arming');assert.equal(a[2].status,'idle');
 assert.equal(advanceCapacitors(a,.179,[]).length,0);assert.equal(advanceCapacitors(a,.002,[]).length,1);
 const b=[node(0,0),node(0,5),node(0,10)];armCapacitor(b[0]);
 assert.equal(advanceCapacitors(b,1,[]).length,3);
 assert.equal(advanceCapacitors(a,.3,[]).length,1);assert.ok(a.every(t=>t.status==='spent'));
});

test('cover blocks chain pulses and blast reach is bounded in range and height',()=>{
 const a=node(),b=node(0,5);armCapacitor(a);advanceCapacitors([a,b],1,[wall]);assert.equal(b.status,'idle');
 assert.equal(capacitorBlastReaches(a,{x:0,z:6.5},[]),true);
 assert.equal(capacitorBlastReaches(a,{x:0,z:6.5001},[]),false);
 assert.equal(capacitorBlastReaches(a,{x:0,z:5},[wall]),false);
 assert.equal(capacitorBlastReaches(a,{x:0,y:9,z:0},[]),false);
});

test('tank ray uses actual low geometry, nearest visible target and range limits',()=>{
 const tanks=[node(0,5),node(0,10)],p={x:0,z:0},ray={dx:0,dz:1,slope:0};
 assert.equal(capacitorRayTarget(p,ray,tanks,[])?.target,tanks[0]);
 assert.equal(capacitorRayTarget(p,ray,tanks,[wall]),null);
 assert.equal(capacitorRayTarget(p,{...ray,slope:.1},tanks,[]),null);
 assert.equal(capacitorRayTarget(p,ray,tanks,[],1.7,4),null);
 tanks[0].status='spent';tanks[0].hp=0;assert.equal(capacitorRayTarget(p,ray,tanks,[])?.target,tanks[1]);
 assert.equal(capacitorRayTarget({x:1,z:0},ray,tanks,[]),null);
});

test('tank mesh stays inside hit bounds and armed state adds a radius warning',()=>{
 const t=node(2,3),boxes=[],rings=[];
 const api={box:(...a)=>boxes.push(a),line(){},groundRing:(...a)=>rings.push(a)};
 drawCapacitor(t,api,0);
 assert.ok(boxes.length>2);assert.ok(boxes.every(([x,y,z,w,h,d])=>Math.abs(x-2)+w/2<=.551&&Math.abs(z-3)+d/2<=.551&&y>=0&&y+h<=1.901));
 assert.ok(!rings.some(r=>r[2]===6.5));armCapacitor(t);drawCapacitor(t,api,0);assert.ok(rings.some(r=>r[2]===6.5));
 boxes.length=0;t.status='spent';drawCapacitor(t,api,0);assert.equal(boxes.length,0);
});

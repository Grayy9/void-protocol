import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDodge,beginDodge,advanceDodge,clearDodge} from '../dist/dodge.js';

test('dodge travels 3.6 metres in .18 seconds with normalized diagonal input',()=>{
 const d=createDodge(),p={x:0,z:0,yaw:0};
 assert.equal(beginDodge(d,p,1,1),true);
 const end=advanceDodge(d,p,1,[]);
 assert.ok(Math.abs(Math.hypot(end.x,end.z)-3.6)<1e-8);
 assert.ok(Math.abs(end.x-end.z)<1e-8);
 assert.equal(d.remaining,0);
 assert.equal(beginDodge(d,p),false);
});

test('dodge follows facing without input and honors a backward movement direction',()=>{
 const d=createDodge();
 beginDodge(d,{x:0,z:0,yaw:Math.PI/2});
 const right=advanceDodge(d,{x:0,z:0},.18,[]);
 assert.ok(Math.abs(right.x-3.6)<1e-8);
 assert.ok(Math.abs(right.z)<1e-8);
 clearDodge(d);
 beginDodge(d,{x:0,z:0,yaw:0},-1,0);
 assert.ok(Math.abs(advanceDodge(d,{x:0,z:0},.18,[]).z+3.6)<1e-8);
});

test('small frame steps and a single large step produce the same travel distance',()=>{
 const d=createDodge();let p={x:0,z:0,yaw:0};
 beginDodge(d,p);
 for(let i=0;i<18;i++)p={...p,...advanceDodge(d,p,.01,[])};
 assert.ok(Math.abs(p.z-3.6)<1e-8);
 assert.equal(d.remaining,0);
 advanceDodge(d,p,4,[]);
 assert.equal(beginDodge(d,p),true);
});

test('substeps stop at thin covers and end phase instead of tunneling through them',()=>{
 const d=createDodge(),p={x:0,z:0,yaw:0};
 beginDodge(d,p);
 const end=advanceDodge(d,p,.18,[{x:0,z:1.6,w:3,d:.1}]);
 assert.ok(end.z>0&&end.z<=1.15);
 assert.equal(d.remaining,0);
 assert.ok(d.cooldown>0);
});

test('dodge stays inside the station boundary even with a large frame delta',()=>{
 const d=createDodge(),p={x:22,z:0,yaw:Math.PI/2};
 beginDodge(d,p);
 const end=advanceDodge(d,p,10,[]);
 assert.ok(end.x<=23.2);
 assert.equal(d.remaining,0);
});

test('clearing a maneuver removes its phase and restores immediate readiness',()=>{
 const d=createDodge();beginDodge(d,{x:0,z:0,yaw:0});d.evaded=true;
 clearDodge(d);
 assert.equal(d.remaining,0);
 assert.equal(d.cooldown,0);
 assert.equal(d.evaded,false);
 assert.equal(beginDodge(d,{x:0,z:0,yaw:0}),true);
});

test('continuous collision detects a cover corner crossed between two sampled endpoints',()=>{
 const d=createDodge(),p={x:-10.935,z:1.165,yaw:3*Math.PI/4};
 beginDodge(d,p);
 const end=advanceDodge(d,p,.006,[{x:-8,z:3,w:5,d:3}]);
 assert.equal(d.remaining,0);
 assert.ok(Math.hypot(end.x-p.x,end.z-p.z)<.06);
});

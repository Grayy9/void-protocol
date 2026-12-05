import {test} from 'node:test';
import assert from 'node:assert/strict';
import {forecastCombatStep} from '../dist/combat-step.js';
import {playerMovement} from '../dist/movement.js';
import {createDodge} from '../dist/dodge.js';
import {advanceCharge} from '../dist/attacks.js';
import {advanceTacticalEvent,createTacticalEvent} from '../dist/tactical.js';

function snapshot(overrides={}){
 return{player:{x:0,z:0,yaw:0,pitch:0},role:'rifle',shooting:false,shotCD:0,reloading:0,dodgeRemaining:0,slashTime:0,slashRange:4.6,sectorEvent:null,capacitors:[],riftBoundarySeconds:Infinity,enemies:[],tacticalEvent:null,loot:[],bolts:[],covers:[],...overrides};
}
function query(state,budget=.04,{keys={},speed=1,dodge=createDodge()}={}){
 return forecastCombatStep(budget,state,seconds=>playerMovement(state.player,keys,speed,state.sectorEvent,state.covers,dodge,null,seconds),(enemy,to,seconds,from)=>advanceCharge(enemy,to,seconds,state.covers,from));
}
const close=(actual,expected,tolerance=1e-9)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} != ${expected}`);
function freeze(value){if(value&&typeof value==='object'){for(const item of Object.values(value))freeze(item);Object.freeze(value)}return value}

test('empty forecasts preserve ordinary, zero and subepsilon budgets',()=>{
 for(const budget of [.04,0,1e-10])assert.equal(query(snapshot(),budget),budget);
});

test('finite due and overdue candidates use epsilon without enlarging any budget',()=>{
 for(const remaining of [0,-.005])for(const budget of [.04,0,1e-10]){
  assert.equal(query(snapshot({riftBoundarySeconds:remaining}),budget),Math.min(budget,1e-8));
 }
});

test('NaN and infinite candidates are ignored throughout the query',()=>{
 const state=snapshot({shooting:true,shotCD:Infinity,reloading:NaN,dodgeRemaining:Infinity,role:'blade',slashTime:Infinity,
  capacitors:[{status:'arming',remaining:NaN}],sectorEvent:{kind:'rail',phase:'warning',remaining:Infinity},riftBoundarySeconds:NaN,
  enemies:[{hp:1,attack:{remaining:NaN},dash:{remaining:Infinity,hit:true}}],
  tacticalEvent:{status:'available',remaining:Infinity},loot:[{x:20,z:20,life:Infinity}],bolts:[{x:20,z:20,vx:0,vz:0,life:Infinity}]});
 assert.equal(query(state),.04);
});

test('held primary gates shot and reload clocks and selects their earliest positive value',()=>{
 assert.equal(query(snapshot({shotCD:.003,reloading:.002})),.04);
 assert.equal(query(snapshot({shooting:true,shotCD:.003,reloading:.002})),.002);
 assert.equal(query(snapshot({shooting:true,shotCD:.001,reloading:.002})),.001);
 assert.equal(query(snapshot({shooting:true,shotCD:-1,reloading:0})),.04);
});

test('dodge and active blade clocks compete without enabling rifle or expired slash clocks',()=>{
 assert.equal(query(snapshot({dodgeRemaining:.012,slashTime:.003})),.012);
 assert.equal(query(snapshot({role:'blade',dodgeRemaining:.012,slashTime:.003})),.003);
 assert.equal(query(snapshot({role:'blade',dodgeRemaining:0,slashTime:0})),.04);
});

test('only an active attraction field imposes the existing 1/240 second cap',()=>{
 for(const phase of ['warning','cooldown'])assert.equal(query(snapshot({sectorEvent:{kind:'pull',phase,remaining:1}})),.04);
 assert.equal(query(snapshot({sectorEvent:{kind:'pull',phase:'active',remaining:1,x:20,z:20,radius:1}})),1/240);
});

test('only arming tanks contribute fuse boundaries',()=>{
 assert.equal(query(snapshot({capacitors:[{status:'idle',remaining:.001},{status:'arming',remaining:.007}]})),.007);
});

test('sector, Rift, terminal and enemy expiry candidates retain the earliest seconds',()=>{
 const state=snapshot({sectorEvent:{kind:'rail',phase:'warning',remaining:.03},riftBoundarySeconds:.025,
  enemies:[{hp:1,attack:{remaining:.02},dash:{remaining:.018,hit:true}}],tacticalEvent:{status:'available',remaining:.015}});
 assert.equal(query(state),.015);
 state.tacticalEvent.status='complete';assert.equal(query(state),.018);
 state.enemies[0].dash=null;assert.equal(query(state),.02);
 state.enemies=[];assert.equal(query(state),.025);
 state.riftBoundarySeconds=Infinity;assert.equal(query(state),.03);
});

test('dead entities and ordinary enemy cooldowns add no boundaries',()=>{
 assert.equal(query(snapshot({enemies:[{hp:0,attack:{remaining:.001},dash:{remaining:.001,hit:false}},{hp:1,cool:.002}],
  loot:[{x:0,z:0,life:0}],bolts:[{x:0,z:0,vx:0,vz:0,life:-1,delay:.001}]})),.04);
});

test('a delayed projectile contributes its delay and skips its earlier life, player and slash contacts',()=>{
 assert.equal(query(snapshot({role:'blade',slashTime:1,bolts:[{x:0,z:0,vx:1,vz:0,life:.001,delay:.025}]})),.025);
});

test('stationary active projectiles still expire without dividing zero speed by cover distance',()=>{
 assert.equal(query(snapshot({bolts:[{x:10,z:10,vx:0,vz:0,life:.015}],covers:[{x:10,z:10,w:2,d:2}]})),.015);
});

test('homing uses the existing life greater than four policy without adding a four-second boundary',()=>{
 const bolt={x:.66,z:-1,vx:0,vz:5,homing:true};
 assert.equal(query(snapshot({bolts:[{...bolt,life:4}]}),.4),.4);
 close(query(snapshot({bolts:[{...bolt,life:4.1}]}),.4),.11867152300838052);
 assert.equal(query(snapshot({bolts:[{x:20,z:20,vx:1,vz:0,homing:true,life:4.01}]}),.4),.4);
});

test('loot contact fractions multiply the duration after its lifetime narrows the budget',()=>{
 close(query(snapshot({loot:[{x:1.45,z:0,life:.03}]}),.04,{keys:{KeyD:true}}),.02);
});

test('later loot trajectories start with the previously narrowed duration',()=>{
 close(query(snapshot({loot:[{x:1.45,z:0,life:1},{x:1.4,z:0,life:1}]}),.04,{keys:{KeyD:true}}),.01);
});

test('player contact fractions multiply the original projectile duration',()=>{
 close(query(snapshot({bolts:[{x:0,z:1.05,vx:0,vz:-20,life:1}]})),.02);
});

test('blade contact fractions multiply the original projectile duration',()=>{
 close(query(snapshot({role:'blade',slashTime:1,slashRange:1.6,bolts:[{x:0,z:2,vx:0,vz:-20,life:1}]})),.02);
});

test('a projectile player contact cannot rescale an earlier slash contact on the same trajectory',()=>{
 // Player contact is .020s and blade contact .010s on the .040s path.
 // Reusing the narrowed .020s as the fraction multiplier incorrectly gives .005s.
 close(query(snapshot({role:'blade',slashTime:1,slashRange:.85,bolts:[{x:0,z:1.05,vx:0,vz:-20,life:1}]})),.01);
});

test('projectile cover distance is converted to seconds using its positive speed',()=>{
 close(query(snapshot({bolts:[{x:2,z:5,vx:-10,vz:0,life:1}],covers:[{x:1.8,z:5,w:.1,d:1}]})),.015);
});

test('an early walking wall clip is reprojected before terminal completion',()=>{
 const event={...createTacticalEvent(3,.3,0),status:'charging',radius:.1,channel:.001};
 const state=snapshot({covers:[{x:1.1,z:0,w:.2,d:2}],tacticalEvent:event});
 close(query(state,.04,{keys:{KeyD:true},speed:10}),.005);
});

test('an early walking wall clip is reprojected before projectile contact',()=>{
 const state=snapshot({covers:[{x:1.1,z:0,w:.2,d:2}],bolts:[{x:.9,z:0,vx:0,vz:0,life:1}]});
 close(query(state,.04,{keys:{KeyD:true},speed:10}),.005);
});

test('phase wall contact also narrows movement before later queries',()=>{
 const dodge={...createDodge(),remaining:.1,dx:1,dz:0};
 const state=snapshot({dodgeRemaining:.1,covers:[{x:1.1,z:0,w:.2,d:2}],bolts:[{x:.9,z:0,vx:0,vz:0,life:1}]});
 // The .030s phase ends 1e-6m short of the .600m wall face.
 close(query(state,.04,{dodge}),.012500020833368057);
});

test('charge contact already expressed in seconds is not multiplied by the step',()=>{
 const enemy={hp:1,x:1.4,z:-.5,dash:{dx:0,dz:1,remaining:.4,hit:false}};
 close(query(snapshot({enemies:[enemy]}),.04,{keys:{KeyD:true}}),.008623549980611519);
});

test('narrowed walking endpoints also retain simultaneous charge contact',()=>{
 const enemy={hp:1,x:.25,z:-1.5,dash:{dx:0,dz:1,remaining:.4,hit:false}};
 // (0.25-50t)^2 + (-1.5+18t)^2 = 1.4^2.
 close(query(snapshot({covers:[{x:1.1,z:0,w:.2,d:2}],enemies:[enemy]}),.04,{keys:{KeyD:true},speed:10}),.005571773776817193);
});

test('charging completion uses seconds and leaves the original terminal untouched',()=>{
 const event=freeze({...createTacticalEvent(3,0,0),status:'charging',progress:2.488});
 const state=snapshot({tacticalEvent:event}),before=structuredClone(event),seconds=query(state);
 close(seconds,.012);
 assert.deepEqual(event,before);
 const committed={...event};
 assert.equal(advanceTacticalEvent(committed,state.player,seconds,state.player).completed,true);
 assert.equal(committed.status,'complete');
});

test('frozen nested snapshots support repeat queries without moving, consuming or awarding anything',()=>{
 const state=freeze(snapshot({role:'blade',slashTime:.03,shooting:true,shotCD:.02,reloading:.025,
  sectorEvent:{kind:'rail',phase:'warning',remaining:.035,target:{x:10,z:10}},capacitors:[{status:'arming',remaining:.03}],riftBoundarySeconds:.04,
  enemies:[{hp:1,x:10,z:10,attack:{remaining:.03,target:{x:0,z:0}},dash:{dx:1,dz:0,remaining:.04,hit:false}}],
  tacticalEvent:{...createTacticalEvent(3,0,0),status:'charging',progress:2.488},loot:[{x:20,z:20,life:1}],
  bolts:[{x:20,z:20,vx:1,vz:0,life:4.1,homing:true}],covers:[{x:-10,z:-10,w:1,d:1}]}));
 const before=structuredClone(state);
 close(query(state),.012);close(query(state),.012);
 assert.deepEqual(state,before);
});

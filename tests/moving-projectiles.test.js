import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';
import {sweepMovingCircle} from '../dist/combat.js';

function crossingRun(extra=''){
 const runtime=gameRuntime();
 runtime.run(`covers=[];capacitors=[];tacticalEvent=null;huntContract=null;sectorEvent=null;
 enemies=[{...enemyStats('grunt',1),x:20,z:40,hp:60,maxHp:60,cool:99999,speed:0,phase:0,flash:0}];
 player={x:0,z:-11,yaw:0,pitch:0};combatHolds.holdKey("KeyD");
 bolts=[{x:.71,y:1.5,z:-11.2,vx:0,vz:26,life:3,damage:12,source:'狙击锁定'}];${extra}`);
 return runtime;
}

test('walking past a snipe uses simultaneous motion instead of the player endpoint',()=>{
 for(const fps of [15,30,60,120]){
  const {run}=crossingRun();run(`advanceFrame(${1/fps})`);
  assert.equal(run('hp'),100,`${fps} fps`);
  assert.equal(run('bolts.length'),1);
 }
});

test('the same elapsed walking time gives the same glancing-miss result with fine simulation steps',()=>{
 const frame=crossingRun(),fine=crossingRun();
 frame.run('advanceFrame(1/60)');
 for(let i=0;i<100;i++)fine.run('advanceFrame(1/6000)');
 assert.equal(frame.run('hp'),fine.run('hp'));
 assert.ok(Math.abs(frame.run('player.x')-fine.run('player.x'))<1e-8);
});

test('a moving player who really enters the bolt path still takes one hit',()=>{
 const {run}=crossingRun('bolts[0].x=.65;bolts[0].z=-11.3');
 run('advanceFrame(1/60)');
 assert.equal(run('hp'),88);
 assert.equal(run('bolts.length'),0);
 assert.equal(run('report.sources["狙击锁定"]'),12);
});

test('moving hit timing cannot be erased by a capacitor that detonates later',()=>{
 const {run}=crossingRun(`bolts[0].x=.65;bolts[0].z=-11.3;hp=5;
 capacitors=[{type:'capacitor',x:0,z:-11,status:'arming',remaining:.015,damage:128,radius:6.5,color:'#a8f4ff'}]`);
 run('advanceFrame(1/60)');
 assert.equal(run('state'),'dead');
 assert.equal(run('report.detonations'),0);
});

test('relative contact is a time fraction even for a stationary bolt and never hits parallel motion',()=>{
 assert.ok(Math.abs(sweepMovingCircle(0,0,0,0,{x:-2,z:0},{x:2,z:0})-.3375)<1e-8);
 assert.equal(sweepMovingCircle(0,0,1,0,{x:0,z:1},{x:1,z:1}),Infinity);
 assert.equal(sweepMovingCircle(0,0,1,0,{x:0,z:.5},{x:1,z:.5}),0);
});

test('walking into a stationary bolt consumes it while moving away from a near miss does not',()=>{
 const into=crossingRun('bolts[0]={x:.7,z:-11,y:1.5,vx:0,vz:0,life:3,damage:12}');
 into.run('advanceFrame(1/60)');
 assert.equal(into.run('hp'),88);
 assert.equal(into.run('bolts.length'),0);
 const away=crossingRun('combatHolds.releaseKey("KeyD");combatHolds.holdKey("KeyA");bolts[0].x=.66;bolts[0].z=-11.2');
 away.run('advanceFrame(1/60)');
 assert.equal(away.run('hp'),100);
});

test('both roles keep correct glancing misses while sprinting or slowed by the garden',()=>{
 for(const role of ['rifle','blade'])for(const effect of ['combatHolds.holdKey("ShiftLeft")','sectorEvent=createSectorEvent("garden",2);sectorEvent.phase="active";sectorEvent.target={x:0,z:-11};sectorEvent.remaining=3']){
  const {run}=crossingRun(`role='${role}';${effect}`);
  const speed=run('combatHolds.keys.ShiftLeft?8:2.9');
  // Pick a trajectory whose true closest approach is just outside the radius.
  const side=.65*Math.hypot(26,speed)/26+speed*.2/26+.003;
  run(`bolts[0].x=${side};advanceFrame(1/60)`);
  assert.equal(run('hp'),100,role+' '+effect);
 }
});

test('cover still blocks a projectile before its moving-player contact',()=>{
 const {run}=crossingRun('covers=[{x:.65,z:-11.15,w:.1,d:.1}];bolts[0].x=.65;bolts[0].z=-11.3');
 run('advanceFrame(1/60)');
 assert.equal(run('hp'),100);
 assert.equal(run('bolts.length'),0);
});

test('a genuine dodge contact grants counter at the relative-motion contact time',()=>{
 const {run}=crossingRun('combatHolds.clear();activateDodge();bolts[0]={x:0,z:-10.2,y:1.5,vx:0,vz:-20,life:3,damage:12}');
 run('update(.04)');
 assert.equal(run('hp'),100);
 assert.equal(run('report.dodges'),1);
 assert.ok(Math.abs(run('dodgeState.counterUntil')-(3+.15/40))<1e-8);
});

test('collision prediction cannot move the player, spend phase cooldown, or end a hook',()=>{
 for(const setup of ['activateDodge()','grapple={x:0,z:-10.9,anchor:[0,0,-10.9]}']){
  const {run}=crossingRun('combatHolds.clear();'+setup);
  const before=run('JSON.stringify({player,dodgeState,grapple})');
  run('nextCombatStep(.04)');
  assert.equal(run('JSON.stringify({player,dodgeState,grapple})'),before);
 }
});

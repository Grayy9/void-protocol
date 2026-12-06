import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';
import {advanceCharge} from '../dist/attacks.js';

function crossingCharge(extra=''){
 const runtime=gameRuntime();
 runtime.run(`covers=[];capacitors=[];tacticalEvent=null;huntContract=null;sectorEvent=null;stats.dodge=0;
 player={x:0,z:-11,yaw:0,pitch:0};combatHolds.holdKey("KeyD");
 enemies=[{...enemyStats('elite',2),x:1.48,z:-11.2,maxHp:140,cool:999,phase:0,flash:0,
 dash:{dx:0,dz:1,remaining:.4,hit:false}}];${extra}`);
 return runtime;
}

test('a lateral glancing miss against a charge agrees with fine simulation',()=>{
 const frame=crossingCharge(),fine=crossingCharge();
 frame.run('advanceFrame(1/60)');
 for(let i=0;i<100;i++)fine.run('advanceFrame(1/6000)');
 assert.equal(frame.run('hp'),100);
 assert.equal(frame.run('hp'),fine.run('hp'));
 assert.equal(frame.run('enemies[0].dash.hit'),false);
});

test('charge contact time follows the relative trajectory instead of either player endpoint',()=>{
 const enemy={x:1.4,z:-.5,dash:{dx:0,dz:1,remaining:.4,hit:false}};
 // (1.4-5t)^2 + (-.5+18t)^2 = 1.4^2; earliest root is ~.0086244s.
 const expected=(32-Math.sqrt(675))/698;
 const result=advanceCharge(enemy,{x:5/60,z:0},1/60,[],{x:0,z:0});
 assert.equal(result.hit,true);
 assert.ok(Math.abs(result.contactTime-expected)<1e-9,String(result.contactTime));
 assert.equal(enemy.x,1.4,'prediction does not mutate the enemy');
 assert.equal(enemy.dash.hit,false);
});

test('both roles keep the same charge grazing result across frame rates',()=>{
 for(const role of ['rifle','blade'])for(const fps of [15,30,60,120]){
  const {run}=crossingCharge(`role='${role}';enemies[0].x=1.66;enemies[0].z=-11.6`);
  for(let elapsed=0;elapsed<.1-1e-9;elapsed+=1/fps)run(`advanceFrame(${Math.min(1/fps,.1-elapsed)})`);
  assert.equal(run('hp'),100,role+' '+fps);
 }
});

test('a genuine crossing charge hits once and records its source',()=>{
 const {run}=crossingCharge('enemies[0].x=1.4;enemies[0].z=-11.5');
 run('advanceFrame(1/60)');
 assert.equal(run('hp'),76);
 assert.equal(run('report.sources["相位冲锋"]'),24);
 run('advanceFrame(1/60)');
 assert.equal(run('hp'),76);
});

test('a charge which expires early only tests the simultaneous player path before expiry',()=>{
 const enemy={x:1.48,z:-.2,dash:{dx:0,dz:1,remaining:.005,hit:false}};
 const result=advanceCharge(enemy,{x:.2,z:0},.04,[],{x:0,z:0});
 assert.equal(result.hit,false);
 assert.equal(result.done,true);
 assert.ok(Math.abs(result.z+.11)<1e-9);
});

test('a charge stops at cover before evaluating later player motion',()=>{
 const enemy={x:0,z:0,dash:{dx:0,dz:1,remaining:.4,hit:false}};
 const cover={x:0,z:1,w:2,d:.2};
 const result=advanceCharge(enemy,{x:0,z:1},.04,[cover],{x:3,z:1});
 assert.equal(result.hit,false);
 assert.equal(result.done,true);
 assert.ok(result.z<.2);
});

test('phase counter time is anchored to the actual simultaneous charge contact',()=>{
 const {run}=crossingCharge('combatHolds.clear();activateDodge();enemies[0].x=0;enemies[0].z=-8;enemies[0].dash.dz=-1');
 run('update(.06)');
 assert.equal(run('hp'),100);
 assert.equal(run('report.dodges'),1);
 assert.ok(Math.abs(run('dodgeState.counterUntil')-(3+1.6/38))<1e-8,String(run('dodgeState.counterUntil')));
});

test('a lethal charge resolves before a later capacitor pulse can kill its attacker',()=>{
 const {run}=crossingCharge(`combatHolds.clear();hp=1;enemies[0].x=0;enemies[0].z=-13;
 capacitors=[{type:'capacitor',x:0,z:-12,status:'arming',remaining:.035,damage:999,radius:6.5,color:'#a8f4ff'}]`);
 run('update(.04)');
 assert.equal(run('state'),'dead');
 assert.equal(run('report.detonations'),0);
});

test('rift attraction is part of simultaneous charge movement instead of a teleport at step start',()=>{
 const setup=()=>crossingCharge(`player={x:0,z:0,yaw:0,pitch:0};
 sectorEvent=createSectorEvent('rift',2);sectorEvent.phase='active';sectorEvent.target={x:2,z:1};sectorEvent.remaining=3;
 enemies[0].x=1.464;enemies[0].z=-.005`);
 const frame=setup(),fine=setup();
 frame.run('advanceFrame(1/60)');
 for(let i=0;i<100;i++)fine.run('advanceFrame(1/6000)');
 assert.equal(frame.run('hp'),100);
 assert.equal(frame.run('hp'),fine.run('hp'));
});

test('a rift charge near the contact boundary cannot starve a frame with nanosecond steps',()=>{
 const {run}=crossingCharge(`player={x:0,z:0,yaw:0,pitch:0};
 sectorEvent=createSectorEvent('rift',2);sectorEvent.phase='active';sectorEvent.target={x:-1,z:1};sectorEvent.remaining=3;
 enemies[0].x=1.378;enemies[0].z=.295;
 const originalNext=nextCombatStep;let calls=0;
 nextCombatStep=dt=>{if(++calls>64)throw new Error('frame failed to advance');return originalNext(dt)}`);
 run('advanceFrame(1/60)');
 assert.ok(run('calls')<=64);
 assert.ok(Math.abs(run('gameTime')-1/60)<1e-9);
 assert.equal(run('hp'),100);
});

test('moving charge contacts preserve real sector covers and normal walk speed across six sectors',()=>{
 for(const sector of ['dock','reactor','rift','ice','garden','ruins'])for(const role of ['rifle','blade']){
  const {run}=crossingCharge(`covers=createBattlefield('${sector}').covers;role='${role}'`);
  run('advanceFrame(1/60)');
  assert.equal(run('hp'),100,sector+' '+role);
  assert.ok(Math.abs(run('player.x')-1/12)<1e-9,sector+' '+role);
 }
});

test('combined drift and charge sweep their actual diagonal path against padded cover',()=>{
 const enemy={x:0,z:0,dash:{dx:0,dz:1,remaining:.4,hit:false}};
 const result=advanceCharge(enemy,{x:10,z:10},.1,[{x:.9,z:1.6,w:.2,d:.2}],undefined,{x:1,z:0});
 assert.equal(result.done,true);
 assert.equal(result.hit,false);
 assert.ok(result.z<.8&&result.z>.7999);
 assert.ok(result.x<.45&&result.x>.44);
});

test('environment drift ends with the charge even when the requested step is longer',()=>{
 const enemy={x:0,z:0,dash:{dx:0,dz:1,remaining:.005,hit:false}};
 const result=advanceCharge(enemy,{x:10,z:10},.04,[],undefined,{x:.1,z:0});
 assert.ok(Math.abs(result.x-.0125)<1e-9);
 assert.ok(Math.abs(result.z-.09)<1e-9);
 assert.equal(result.done,true);
});

test('rift attraction and phase dodge use the combined closing speed for counter timing',()=>{
 const {run}=crossingCharge(`player={x:0,z:0,yaw:0,pitch:0};combatHolds.clear();activateDodge();
 sectorEvent=createSectorEvent('rift',2);sectorEvent.phase='active';sectorEvent.target={x:0,z:1.5};sectorEvent.remaining=3;
 enemies[0].x=0;enemies[0].z=3;enemies[0].dash.dz=-1`);
 run('update(.06)');
 assert.equal(run('hp'),100);
 assert.equal(run('report.dodges'),1);
 assert.ok(Math.abs(run('dodgeState.counterUntil')-(3+1.6/43))<1e-8);
});

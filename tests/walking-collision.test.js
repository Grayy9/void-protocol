import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';
import {playerMovement} from '../dist/movement.js';
import {createDodge} from '../dist/dodge.js';
import {createBattlefield} from '../dist/battlefields.js';
import {blocked} from '../dist/combat.js';

function quietWalk(setup=''){
 const runtime=gameRuntime();runtime.run(`capacitors=[];sectorEvent=null;loot=[];bolts=[];tacticalEvent=null;huntContract=null;
 enemies=[{...enemyStats('grunt',1),x:20,z:40,hp:60,maxHp:60,cool:999,speed:0,phase:0,flash:0}];${setup}`);
 return runtime;
}

// The padded front face is z=1.1; rejecting an entire step leaves a visible gap.
test('normal walking reaches the same cover face at coarse and fine frame rates',()=>{
 for(const hz of [30,60,120,1000]){
  const {run}=quietWalk('player={x:-8,z:0,yaw:0,pitch:0};combatHolds.holdKey("KeyW")');
  for(let i=0;i<hz;i++)run(`advanceFrame(${1/hz})`);
  assert.ok(Math.abs(run('player.z')-1.1)<1e-6,`${hz} Hz: ${run('player.z')}`);
  assert.equal(run('blocked(player.x,player.z,covers)'),false);
 }
});

test('actual stacked speed upgrades cannot carry either role through a cargo cover',()=>{
 for(const role of ['rifle','blade']){
  const {run}=quietWalk(`role='${role}';player={x:-14,z:3,yaw:0,pitch:0};for(let i=0;i<40;i++)applyBuff(stats,'speed');combatHolds.holdKey("KeyD");combatHolds.holdKey("ShiftLeft")`);
  run('advanceFrame(1/60)');
  assert.ok(Math.abs(run('player.x')+10.9)<1e-6,role+' '+run('player.x'));
  assert.equal(run('blocked(player.x,player.z,covers)'),false);
  assert.ok(Math.abs(run('gameTime')-1/60)<1e-8);
 }
});

test('each sector cover stops long movements at all four padded faces',()=>{
 for(const id of ['dock','reactor','rift','ice','garden','ruins']){
  const covers=createBattlefield(id).covers,c=covers[0];
  for(const [axis,sign,key,other] of [['x',1,'KeyD','z'],['x',-1,'KeyA','z'],['z',1,'KeyW','x'],['z',-1,'KeyS','x']]){
   const extent=c[axis==='x'?'w':'d']/2+.4,face=c[axis]-sign*extent;
   const player={x:c.x,z:c.z,yaw:0,pitch:0,[axis]:face-sign};
   const {player:next}=playerMovement(player,{[key]:true},40,null,covers,createDodge(),null,.1);
   assert.ok(Math.abs(next[axis]-face)<1e-6,`${id} ${key}: ${next[axis]} vs ${face}`);
   assert.equal(next[other],player[other]);assert.equal(blocked(next.x,next.z,covers),false);
  }
 }
});

test('sprinting reaches arena limits instead of losing a whole movement step',()=>{
 for(const [axis,sign,key,limit] of [['x',1,'KeyD',23.2],['x',-1,'KeyA',-23.2],['z',1,'KeyW',48],['z',-1,'KeyS',-17]]){
  const player={x:0,z:0,yaw:0,pitch:0,[axis]:limit-sign*.1};
  const {player:next}=playerMovement(player,{[key]:true,ShiftLeft:true},1,null,[],createDodge(),null,1/60);
  assert.ok(Math.abs(next[axis]-limit)<1e-6,key+' '+next[axis]);
  assert.equal(blocked(next.x,next.z,[]),false);
 }
});

test('diagonal input slides along a face and can move away without sticking',()=>{
 const covers=[{x:0,z:0,w:2,d:10}],dodge=createDodge();
 let player={x:-1.4,z:-3,yaw:0,pitch:0};
 for(let i=0;i<120;i++)player=playerMovement(player,{KeyD:true,KeyW:true},1,null,covers,dodge,null,1/120).player;
 assert.ok(Math.abs(player.x+1.4)<1e-6);assert.ok(Math.abs(player.z-(-3+5/Math.SQRT2))<1e-8);
 const escaped=playerMovement(player,{KeyA:true},1,null,covers,dodge,null,.1).player;
 assert.ok(Math.abs(escaped.x+1.9)<1e-6);assert.equal(blocked(escaped.x,escaped.z,covers),false);
});

test('walking exactly along an expanded cover edge stays free',()=>{
 const player={x:-1.4,z:-8,yaw:0,pitch:0};
 const result=playerMovement(player,{KeyW:true},1,null,[{x:0,z:0,w:2,d:10}],createDodge(),null,1);
 assert.equal(result.player.x,-1.4);assert.equal(result.player.z,-3);
});

test('cover prediction is pure and agrees with the actual stopped movement',()=>{
 const {run}=quietWalk('player={x:-8,z:1.09,yaw:0,pitch:0};combatHolds.holdKey("KeyW")');
 const before=run('JSON.stringify({player,dodgeState,grapple,gameTime})');
 run('for(let i=0;i<30;i++)nextCombatStep(1/60)');
 assert.equal(run('JSON.stringify({player,dodgeState,grapple,gameTime})'),before);
 run('advanceFrame(1/60)');assert.ok(Math.abs(run('player.z')-1.1)<1e-6);
});

test('sprinting into cover keeps bolt contact at its actual time before the stop',()=>{
 for(const chunks of [1,100]){
  const {run}=quietWalk(`player={x:-10.94,z:3,yaw:0,pitch:0};combatHolds.holdKey("KeyD");combatHolds.holdKey("ShiftLeft");
  bolts=[{x:-10.51,z:3.5,y:1.5,vx:-21.58,vz:14.5,life:3,damage:12}]`);
  for(let i=0;i<chunks;i++)run(`advanceFrame(${1/60/chunks})`);
  assert.equal(run('hp'),88,'chunks '+chunks);assert.equal(run('bolts.length'),0);
 }
});

test('a lethal pre-stop hit prevents a terminal repair that would complete later',()=>{
 for(const chunks of [1,100]){
  const {run}=quietWalk(`player={x:-14,z:3,yaw:0,pitch:0};combatHolds.holdKey("KeyD");combatHolds.holdKey("ShiftLeft");
  for(let i=0;i<40;i++)applyBuff(stats,'speed');hp=5;
  bolts=[{x:-10.9,z:3.5,y:1.5,vx:0,vz:26,life:3,damage:12}];
  tacticalEvent=createTacticalEvent(3,-12,3);tacticalEvent.status='charging';tacticalEvent.progress=2.493;tacticalEvent.reward='repair'`);
  for(let i=0;i<chunks;i++)run(`advanceFrame(${1/60/chunks})`);
  assert.equal(run('state'),'dead','chunks '+chunks);assert.equal(run('hp'),0);
  assert.equal(run('tacticalEvent.rewardClaimed'),false);
 }
});

test('tiny remaining gaps settle promptly instead of starving the combat clock',()=>{
 for(const gap of [0,1e-12,1e-9,1e-6,.0005]){
  const {run}=quietWalk(`player={x:${-10.90000001-gap},z:3,yaw:0,pitch:0};combatHolds.holdKey("KeyD");combatHolds.holdKey("ShiftLeft");
  let remainingWalk=1/60,walkSteps=0;
  while(remainingWalk>1e-9&&walkSteps<20){const step=nextCombatStep(remainingWalk);updateStep(step);remainingWalk=Math.max(0,remainingWalk-step);walkSteps++}`);
  assert.ok(run('remainingWalk')<1e-9,'gap '+gap);
  assert.ok(run('walkSteps')<=3,'gap '+gap+' steps '+run('walkSteps'));
  assert.ok(Math.abs(run('gameTime')-1/60)<1e-8);
  assert.ok(Math.abs(run('player.x')+10.9)<1e-6);
 }
});

test('landing exactly on a rounded cover face does not reject the whole step',()=>{
 const {run}=quietWalk('player={x:-7,z:17.6-5/60,yaw:0,pitch:0};combatHolds.holdKey("KeyW")');
 run('advanceFrame(1/60);advanceFrame(1/60)');
 assert.ok(Math.abs(run('player.z')-17.6)<1e-6,run('player.z'));
 assert.equal(run('blocked(player.x,player.z,covers)'),false);
});

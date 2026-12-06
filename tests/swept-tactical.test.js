import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';
import {createTacticalEvent,advanceTacticalEvent} from '../dist/tactical.js';

function terminalRun(extra=''){
 const runtime=gameRuntime();runtime.run(`covers=[];sectorEvent=null;capacitors=[];bolts=[];loot=[];huntContract=null;stats.dodge=0;
 enemies=[{...enemyStats('grunt',1),x:20,z:40,hp:60,maxHp:60,cool:999,speed:0,phase:0,flash:0}];
 player={x:2.79,z:0,yaw:0,pitch:0};hp=50;combatHolds.holdKey("KeyD");
 tacticalEvent=createTacticalEvent(4,0,0);tacticalEvent.status='charging';tacticalEvent.progress=2.499;${extra}`);
 return runtime;
}

test('a terminal completes before a walking player leaves its range in the same frame',()=>{
 const {run}=terminalRun();run('advanceFrame(1/60)');
 assert.equal(run('tacticalEvent.status'),'complete');assert.equal(run('hp'),68);
 assert.equal(run('tacticalEvent.rewardClaimed'),true);
});

test('terminal range exit gives the same reward at ordinary and fine frame durations',()=>{
 const coarse=terminalRun(),fine=terminalRun();coarse.run('advanceFrame(1/60)');
 for(let i=0;i<100;i++)fine.run('advanceFrame(1/6000)');
 assert.equal(coarse.run('hp'),fine.run('hp'));
 assert.equal(coarse.run('tacticalEvent.status'),fine.run('tacticalEvent.status'));
});

test('a terminal shield starts at completion and loses the rest of the frame duration',()=>{
 const {run}=terminalRun("combatHolds.releaseKey('KeyD');player.x=0;tacticalEvent=createTacticalEvent(3,0,0);tacticalEvent.status='charging';tacticalEvent.progress=2.495");
 run('advanceFrame(1/60)');assert.equal(run('shield'),24);
 assert.ok(Math.abs(run('shieldTime')-(5-1/60+.005))<1e-7);
});

test('crossing into terminal range cannot retroactively complete before a lethal contact',()=>{
 const {run}=terminalRun(`player.x=2.82;combatHolds.releaseKey("KeyD");combatHolds.holdKey("KeyA");hp=5;tacticalEvent.progress=2.495;
 bolts=[{x:2.82,y:1.5,z:-.788,vx:0,vz:23,life:3,damage:12}]`);
 // Range entry is .004s; at the .006s bolt contact only .002s was spent inside.
 run('advanceFrame(1/60)');assert.equal(run('state'),'dead');assert.equal(run('hp'),0);
 assert.equal(run('tacticalEvent.rewardClaimed'),false);
});

test('terminal charge integrates the time inside a crossed circle and outside rollback',()=>{
 const event=createTacticalEvent(4,0,0);event.status='charging';event.progress=1;
 // Travel -3 to +3 in .1s: .006666s outside, .093333s inside.
 advanceTacticalEvent(event,{x:3,z:0},.1,{x:-3,z:0});
 assert.ok(Math.abs(event.progress-1.0813333333333333)<1e-9);
});

test('terminal deadline clips the path before a late range entry',()=>{
 const event=createTacticalEvent(4,0,0);event.status='charging';event.progress=2.495;event.remaining=.003;
 advanceTacticalEvent(event,{x:2.72,z:0},.02,{x:2.82,z:0});
 assert.equal(event.status,'expired');assert.equal(event.progress,0);
});

test('an early terminal repair applies before a later otherwise-lethal projectile',()=>{
 const {run}=terminalRun(`combatHolds.releaseKey("KeyD");player.x=0;hp=5;tacticalEvent.progress=2.499;
 bolts=[{x:0,y:1.5,z:-.788,vx:0,vz:23,life:3,damage:12}]`);
 run('advanceFrame(1/60)');assert.equal(run('state'),'playing');assert.equal(run('hp'),11);
 assert.equal(run('tacticalEvent.rewardClaimed'),true);
 run('advanceFrame(1/60)');assert.equal(run('hp'),11,'completed terminals cannot repeat rewards');
});

test('hook and phase travel preserve early completion for both roles and all sectors',()=>{
 for(const role of ['rifle','blade'])for(const mode of ['walk','phase','hook'])for(const sector of ['dock','reactor','rift','ice','garden','ruins']){
  const {run}=terminalRun(`role='${role}';tacticalEvent.progress=2.4999;sectorEvent=createSectorEvent('${sector}',2);sectorEvent.remaining=99;
  ${mode==='phase'?'activateDodge();':mode==='hook'?'combatHolds.releaseKey("KeyD");grapple={x:10,z:0};':''}`);
  run('advanceFrame(1/60)');assert.equal(run('tacticalEvent.status'),'complete',role+' '+mode+' '+sector);
  assert.equal(run('hp'),68);assert.equal(run('tacticalEvent.rewardClaimed'),true);
 }
});

test('a hook can pass through terminal range and accrue only its time inside',()=>{
 const {run}=terminalRun("role='blade';combatHolds.releaseKey('KeyD');player.x=-.2;grapple={x:10,z:0};tacticalEvent.radius=.15;tacticalEvent.progress=1");
 run('advanceFrame(1/60)');
 // 0.3m at 24m/s is .0125s charging; .1m outside costs .0075 progress.
 assert.ok(Math.abs(run('tacticalEvent.progress')-1.005)<1e-9);
});

test('terminal prediction is pure and combat suspension freezes charge and travel',()=>{
 const {run}=terminalRun();const before=run('JSON.stringify({player,tacticalEvent,hp,dodgeState,grapple,skillCD})');
 run('nextCombatStep(1/60)');assert.equal(run('JSON.stringify({player,tacticalEvent,hp,dodgeState,grapple,skillCD})'),before);
 for(const suspend of ['pause()','openDetails()','showUpgrades()']){
  const runtime=terminalRun();runtime.run(suspend);
  const frozen=runtime.run('JSON.stringify({player,tacticalEvent,hp,gameTime})');runtime.run('advanceFrame(1)');
  assert.equal(runtime.run('JSON.stringify({player,tacticalEvent,hp,gameTime})'),frozen);
 }
});

test('available terminals still require interaction even when the player crosses their range',()=>{
 const {run}=terminalRun("tacticalEvent.status='available';tacticalEvent.progress=0");
 run('advanceFrame(1/60)');assert.equal(run('tacticalEvent.status'),'available');
 assert.equal(run('tacticalEvent.progress'),0);assert.equal(run('hp'),50);
});

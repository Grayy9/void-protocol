import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function pickupRun(extra=''){
 const runtime=gameRuntime();runtime.run(`role='blade';covers=[];capacitors=[];tacticalEvent=null;huntContract=null;sectorEvent=null;stats.dodge=0;
 enemies=[{...enemyStats('grunt',1),x:20,z:40,hp:60,maxHp:60,cool:999,speed:0,phase:0,flash:0}];
 player={x:0,z:0,yaw:0,pitch:0};hp=50;
 loot=[{kind:'repair',x:.2,z:1.34,life:10}];grapple={x:10,z:0,anchor:[10,0,0]};${extra}`);
 return runtime;
}

test('hook movement collects a resource crossed between rendered frame endpoints',()=>{
 const {run}=pickupRun();run('advanceFrame(1/60)');
 assert.equal(run('hp'),68);
 assert.equal(run('loot.length'),0);
 assert.ok(Math.abs(run('player.x')-.4)<1e-8);
});

test('high speed pickup agrees with fine simulation at the same elapsed time',()=>{
 const frame=pickupRun(),fine=pickupRun();frame.run('advanceFrame(1/60)');
 for(let i=0;i<100;i++)fine.run('advanceFrame(1/6000)');
 assert.equal(frame.run('hp'),fine.run('hp'));
 assert.equal(frame.run('loot.length'),fine.run('loot.length'));
});

test('a resource already within reach is collected before its short remaining lifetime expires',()=>{
 const {run}=pickupRun('grapple=null;loot[0].x=0;loot[0].z=0;loot[0].life=.01');
 run('advanceFrame(1/60)');assert.equal(run('hp'),68);assert.equal(run('loot.length'),0);
});

test('an item that expires before movement reaches it gives no reward',()=>{
 const {run}=pickupRun('loot[0].life=.0001');run('advanceFrame(1/60)');
 assert.equal(run('hp'),50);assert.equal(run('loot.length'),0);
});

test('a crossed repair applies before a later otherwise-lethal projectile',()=>{
 const {run}=pickupRun(`hp=5;bolts=[{x:0,y:1.5,z:-.8,vx:0,vz:26,life:3,damage:12}];`);
 run('advanceFrame(1/60)');assert.equal(run('state'),'playing');
 assert.equal(run('hp'),11);assert.equal(run('loot.length'),0);
});

test('a lethal projectile earlier than pickup freezes the untouched resource',()=>{
 const {run}=pickupRun('hp=5;bolts=[{x:0,y:1.5,z:-.7,vx:0,vz:100,life:3,damage:12}]');
 run('advanceFrame(1/60)');assert.equal(run('state'),'dead');
 assert.equal(run('hp'),0);assert.equal(run('loot.length'),1);
});

test('a resource shield counts down from pickup time during the remaining frame',()=>{
 const {run}=pickupRun('grapple=null;loot=[{kind:"shield",x:0,z:0,life:10}]');
 run('advanceFrame(.1)');assert.equal(run('shield'),24);
 assert.ok(Math.abs(run('shieldTime')-4.9)<1e-7);
});

test('walking and phase movement collect a crossed resource for either role',()=>{
 for(const role of ['rifle','blade'])for(const mode of ['walk','phase']){
  const {run}=pickupRun(`role='${role}';grapple=null;loot[0].x=.0416666666667;loot[0].z=1.3499;combatHolds.holdKey("KeyD");
  ${mode==='phase'?'loot[0].x=.166666666667;loot[0].z=1.344;activateDodge();':''}`);
  run('advanceFrame(1/60)');assert.equal(run('hp'),68,role+' '+mode);
  assert.equal(run('loot.length'),0);
 }
});

test('clear pickup geometry works with every sector event configuration',()=>{
 for(const sector of ['dock','reactor','rift','ice','garden','ruins']){
  const {run}=pickupRun(`sectorEvent=createSectorEvent('${sector}',2);sectorEvent.remaining=99`);
  run('advanceFrame(1/60)');assert.equal(run('hp'),68,sector);assert.equal(run('loot.length'),0);
 }
});

test('pause and upgrade freeze resource life and prevent premature collection',()=>{
 for(const mode of ['pause()','showUpgrades()']){
  const {run}=pickupRun('loot[0].x=0;loot[0].z=0');run(mode);
  const before=run('JSON.stringify({hp,loot,player})');run('advanceFrame(1)');
  assert.equal(run('JSON.stringify({hp,loot,player})'),before);
 }
});

test('pickup prediction does not move the character or consume a resource',()=>{
 const {run}=pickupRun();const before=run('JSON.stringify({player,grapple,loot,hp})');
 run('nextCombatStep(1/60)');assert.equal(run('JSON.stringify({player,grapple,loot,hp})'),before);
});

test('cover still stops phase movement before a distant resource',()=>{
 const {run}=pickupRun('grapple=null;player.yaw=Math.PI/2;covers=[{x:1,z:0,w:.5,d:4}];loot=[{kind:"repair",x:3,z:0,life:10}];activateDodge()');
 run('advanceFrame(.1)');assert.equal(run('hp'),50);assert.equal(run('loot.length'),1);
 assert.ok(run('player.x')<.36);
});

test('a hook approaching a resource by less than a millimeter still advances promptly',()=>{
 for(const x of [1.35000001,1.3505]){
  const {run}=pickupRun(`loot[0].x=${x};loot[0].z=0`);
  let remaining=1/60,steps=0;
  while(remaining>1e-9&&steps++<50){const step=run(`nextCombatStep(${remaining})`);run(`updateStep(${step})`);remaining-=step}
  assert.ok(remaining<1e-9,`${x}: ${remaining}s left after ${steps} steps`);
  assert.equal(run('hp'),68);assert.equal(run('loot.length'),0);
  assert.ok(Math.abs(run('player.x')-.4)<1e-7);
 }
});

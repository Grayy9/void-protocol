import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function setup(role='rifle'){
 const g=gameRuntime();
 g.run(`selectedRole='${role}';start();capacitors=[];sectorEvent=null;huntContract=null;tacticalEvent=null;enemies=[{...enemyStats('grunt',1),x:0,z:-8,hp:500,maxHp:500,cool:99999,speed:0}];stats.crit=0;stats.chain=0;stats.dodge=0;stats.execute=0`);
 return g;
}
const earn="activateDodge();takeDamage(20,'测试弹丸',{x:0,z:-8});dodgeState.remaining=0";

test('only a positive contact avoided by active phase grants counter readiness',()=>{
 const {run}=setup();run('activateDodge()');
 assert.equal(run('dodgeCounterRemaining(dodgeState,gameTime)'),0);
 run("takeDamage(0,'零伤害')");assert.equal(run('dodgeCounterRemaining(dodgeState,gameTime)'),0);
 run("takeDamage(20,'测试弹丸')");assert.equal(run('dodgeCounterRemaining(dodgeState,gameTime)'),3);
 assert.equal(run('hp'),100);assert.equal(run('report.dodges'),1);
 run('dodgeState.remaining=0;clearDodge(dodgeState);stats.dodge=1;takeDamage(20)');
 assert.equal(run('dodgeCounterRemaining(dodgeState,gameTime)'),0);
});

test('rifle counter boosts the entire piercing shot once and preserves ordinary follow-up damage',()=>{
 const {run}=setup();run(earn);
 run("stats.pierce=1;enemies.push({...enemyStats('grunt',1),x:0,z:-6,hp:500,maxHp:500,cool:99999});fire()");
 assert.equal(run('enemies[0].hp'),455);assert.equal(run('enemies[1].hp'),455);
 assert.equal(run('ammo'),29);assert.equal(run('report.counterattacks'),1);
 run('shotCD=0;fire()');assert.equal(run('enemies[0].hp'),425);
 assert.equal(run('report.counterattacks'),1);
});

test('blade counter boosts all enemies in a single slash and an empty slash still consumes it',()=>{
 const {run}=setup('blade');run(earn);
 run("enemies.push({...enemyStats('grunt',1),x:.4,z:-8,hp:500,maxHp:500,cool:99999});fire()");
 assert.equal(run('enemies[0].hp'),402.5);assert.equal(run('enemies[1].hp'),402.5);
 assert.equal(run('report.counterattacks'),1);assert.equal(run('ammo'),30);
 const empty=setup('blade');empty.run(earn+";player.yaw=Math.PI;fire()");
 assert.equal(empty.run('report.counterattacks'),1);
 assert.equal(empty.run('dodgeCounterRemaining(dodgeState,gameTime)'),0);
});

test('blocked attack attempts preserve charge but a fired miss spends it',()=>{
 const {run}=setup();run(earn+';shotCD=1;fire()');
 assert.equal(run('dodgeCounterRemaining(dodgeState,gameTime)'),3);
 run('shotCD=0;ammo=10;doReload();fire()');
 assert.equal(run('report.counterattacks'),0);
 run('clearReload();ammo=0;reserve=0;fire()');
 assert.equal(run('dodgeCounterRemaining(dodgeState,gameTime)'),3);
 run('shotCD=0;ammo=1;player.yaw=Math.PI;fire()');
 assert.equal(run('report.counterattacks'),1);assert.equal(run('ammo'),0);
});

test('Q keeps its original damage and does not consume counter for either role',()=>{
 for(const role of ['rifle','blade']){
  const {run}=setup(role);run(earn+';activeSkill()');
  assert.equal(run('enemies[0].hp'),role==='rifle'?425:445,role);
  assert.equal(run('report.counterattacks'),0);
  assert.equal(run('dodgeCounterRemaining(dodgeState,gameTime)'),3);
 }
});

test('pause details and upgrades freeze charge while wave death restart and home clear it',()=>{
 const {run,nodes}=setup();run(earn);
 run('pause();update(8);resume();openDetails();update(8);closeDetails();showUpgrades();update(8)');
 assert.equal(run('dodgeCounterRemaining(dodgeState,gameTime)'),3);
 for(const action of ['spawnWave()','pause(true)','start()',"$('home').onclick()"]){
  run("state='playing';clearDodge(dodgeState);activateDodge();takeDamage(20);dodgeState.remaining=0;"+action);
  assert.equal(run('dodgeCounterRemaining(dodgeState,gameTime)'),0,action);
 }
 assert.equal(nodes['dodge-button'].dataset.counter,'false');
});

test('counter expiry uses real combat time at 15, 20, 30 and 60 FPS',()=>{
 for(const fps of [15,20,30,60]){
  const {run}=setup();run(earn+";enemies[0].x=20;enemies[0].z=40");
  for(let i=1;i<=fps*3;i++)run(`frame(${i*1000/fps})`);
  assert.equal(run('dodgeCounterRemaining(dodgeState,gameTime)'),0,String(fps));
  run('shotCD=0;fire()');assert.equal(run('report.counterattacks'),0,String(fps));
 }
});

test('an in-step projectile evade uses its contact time and cannot extend counter by the rest of the step',()=>{
 const {run}=setup();
 run('activateDodge();bolts=[{x:0,y:1.7,z:-10.2,life:3,vx:0,vz:-20,damage:10}];update(.1)');
 assert.equal(run('hp'),100);assert.equal(run('report.dodges'),1);
 assert.ok(run('dodgeCounterRemaining(dodgeState,gameTime)')>2.89);
 assert.ok(run('dodgeCounterRemaining(dodgeState,gameTime)')<3);
});

test('readiness appears immediately on the existing dodge button and centered crosshair and disappears on use',()=>{
 const {run,nodes}=setup();run(earn);
 assert.equal(nodes['dodge-button'].dataset.counter,'true');
 assert.match(nodes['dodge-button'].textContent,/反击 3\.0s/);
 assert.match(nodes['dodge-button']['aria-label'],/50%/);
 assert.equal(nodes.crosshair['data-counter'],'true');
 assert.equal(nodes['dodge-button'].disabled,true);
 run('fire();renderCombatInfo()');
 assert.equal(nodes.crosshair['data-counter'],'false');
 assert.equal(nodes['dodge-button'].dataset.counter,'false');
 assert.match(nodes['combat-feedback'].textContent,/相位反击/);
 assert.equal(run('beams[0].color'),'#ffd48a');
});

test('counter composes with critical hits and real leech damage while preserving cover and core rules',()=>{
 const {run}=setup();run(earn+';hp=50;stats.crit=1;stats.leech=.1;fire()');
 assert.equal(run('enemies[0].hp'),410);assert.equal(run('hp'),59);
 assert.equal(run('report.damage'),90);assert.equal(run('report.crits'),1);
 const blocked=setup();blocked.run(earn+';covers=[{x:0,z:-9.5,w:4,d:1}];fire()');
 assert.equal(blocked.run('enemies[0].hp'),500);assert.equal(blocked.run('report.counterattacks'),1);
});

test('further contacts do not refresh or rearm a counter already spent within the same phase',()=>{
 const {run}=setup();run("activateDodge();takeDamage(10);fire();takeDamage(10)");
 assert.equal(run('dodgeCounterRemaining(dodgeState,gameTime)'),0);
 assert.equal(run('report.counterattacks'),1);assert.equal(run('report.dodges'),1);
});

test('the existing refraction shield still reduces the counter before actual damage and leech accounting',()=>{
 const {run}=setup();run(earn+";enemies.push({...enemyStats('weaver',6),x:3,z:-8,hp:200,maxHp:200,cool:99999});hp=50;stats.leech=.1;fire()");
 assert.equal(run('enemies[0].hp'),470.75);
 assert.ok(Math.abs(run('hp')-52.925)<1e-8);
 assert.equal(run('report.damage'),29.25);
});

test('pause explains the rule and battle report counts counter attacks rather than targets',()=>{
 const {run,nodes}=setup();run(earn+';fire();pause()');
 assert.match(nodes['overlay-info'].textContent,/3 秒/);
 assert.match(nodes['overlay-info'].textContent,/50%/);
 run('renderReport()');assert.match(nodes['report-stats'].textContent,/反击 1/);
 run('start();renderReport()');assert.match(nodes['report-stats'].textContent,/反击 0/);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function setup(role='rifle'){
 const g=gameRuntime();
 g.run(`selectedRole='${role}';start();capacitors=[{id:0,type:'capacitor',name:'脉冲能量罐',x:0,z:-7,scale:.7,hp:1,maxHp:1,status:'idle',remaining:0,fuse:.55,radius:6.5,damage:128}];enemies=[{...enemyStats('elite',2),x:3,z:-7,hp:200,maxHp:200,cool:99999,speed:0,phase:0}];`);
 return g;
}

test('rifle fires at the front tank, arms it once and stops before an enemy behind it',()=>{
 const {run}=setup();run('enemies[0].x=0;enemies[0].z=-3;fire()');
 assert.equal(run('capacitors[0].status'),'arming');assert.equal(run('enemies[0].hp'),200);
 assert.equal(run('ammo'),29);assert.equal(run('kills'),0);assert.equal(run('report.damage'),0);
 run("applyBuff(stats,'pierce');shotCD=0;update(.1);fire()");
 assert.ok(Math.abs(run('capacitors[0].remaining')-.45)<1e-8);assert.equal(run('enemies[0].hp'),200);
});

test('target card uses the same tank geometry and becomes a fuse countdown when armed',()=>{
 const {run,nodes}=setup();run('renderCombatInfo()');
 assert.equal(nodes['target-name'].textContent,'脉冲能量罐');assert.match(nodes['target-meta'].textContent,/攻击引爆/);
 run('fire();update(.1);renderCombatInfo()');assert.match(nodes['target-meta'].textContent,/0\.5s.*引爆/);
 assert.equal(nodes.crosshair['data-target'],'capacitor');
 run('update(.46);renderCombatInfo()');assert.equal(nodes['target-panel'].hidden,true);
});

test('rays still hit an exposed tall boss above a tank and cover hides the tank',()=>{
 const {run,nodes}=setup();run("player.pitch=.25;enemies=[{...enemyStats('boss',5),x:0,z:-1,hp:1000,maxHp:1000,cool:99999}];fire()");
 assert.equal(run('capacitors[0].status'),'idle');assert.equal(run('enemies[0].hp'),970);
 run('player={x:-8,z:-3,yaw:0,pitch:0};capacitors[0].x=-8;capacitors[0].z=8;renderCombatInfo();shotCD=0;fire()');
 assert.equal(run('capacitors[0].status'),'idle');assert.equal(nodes['target-panel'].hidden,true);
});

test('blade primary and both Q skills can trigger tanks without counting prop hits as kills',()=>{
 for(const [role,attack] of [['blade','fire()'],['blade','activeSkill()'],['rifle','activeSkill()']]){
  const {run}=setup(role);run(attack);
  assert.equal(run('capacitors[0].status'),'arming',role+' '+attack);
  assert.equal(run('kills'),0);assert.equal(run('report.damage'),0);
 }
 const {run}=setup('blade');run('capacitors[0].z=30;activeSkill()');assert.equal(run('capacitors[0].status'),'idle');
});

test('pulse damages enemies and clears active bolts but does not hurt the player or delayed bolts',()=>{
 const {run}=setup();run("bolts=[{x:1,y:1.5,z:-7,vx:0,vz:0,life:5,damage:10,delay:0},{x:0,y:1.5,z:-6,vx:0,vz:0,life:5,damage:10,delay:1},{x:20,y:1.5,z:30,vx:0,vz:0,life:5,damage:10,delay:0}];fire();update(.56)");
 assert.equal(run('enemies[0].hp'),72);assert.equal(run('report.damage'),128);
 assert.equal(run('hp'),100);assert.equal(run('report.detonations'),1);assert.equal(run('report.pulseClears'),1);
 assert.equal(run('bolts.filter(b=>b.life>0).length'),2);
 run('update(1)');assert.equal(run('enemies[0].hp'),72);assert.equal(run('report.detonations'),1);
});

test('pulse enemy kills use normal hunt, streak and actual damage bookkeeping once',()=>{
 const {run}=setup();run("enemies[0].hp=60;wave=2;huntContract=createHuntContract(2,enemies);fire();update(.56)");
 assert.equal(run('kills'),1);assert.equal(run('report.damage'),60);assert.equal(run('report.kills.elite'),1);
 assert.equal(run('overdriveState.streak'),1);assert.equal(run('huntContract.status'),'complete');assert.equal(run('state'),'upgrade');
 run('update(5)');assert.equal(run('kills'),1);
});

test('blast is blocked by cover for enemies and projectiles',()=>{
 const {run}=setup();run("capacitors[0].x=-8;capacitors[0].z=-1;player={x:-8,z:-5,yaw:0,pitch:0};enemies[0].x=-8;enemies[0].z=5;bolts=[{x:-8,y:1.5,z:5,vx:0,vz:0,life:5,damage:10,delay:0}];fire();update(.56)");
 assert.equal(run('capacitors[0].status'),'spent');assert.equal(run('enemies[0].hp'),200);
 assert.equal(run('report.pulseClears'),0);assert.equal(run('bolts.length'),1);
});

test('fuses freeze outside live combat and restart/home/wave preparation clear old tanks',()=>{
 for(const state of ['paused','details','upgrade','dead']){
  const {run}=setup();run('fire();update(.1)');const before=run('capacitors[0].remaining');
  run(`state='${state}';update(5)`);assert.equal(run('capacitors[0].remaining'),before,state);
 }
 const {run,nodes}=setup();run('fire();spawnWave()');assert.equal(run('capacitors.length'),6);assert.ok(run("capacitors.every(t=>t.status==='idle')"));
 run('capacitors.forEach(t=>t.status="spent");start()');assert.equal(run('report.detonations'),0);assert.ok(run("capacitors.every(t=>t.status==='idle')"));
 nodes.home.onclick();assert.equal(run('capacitors.length'),0);
});

test('unused tanks do not prevent a wave ending and are absent from enemy counts',()=>{
 const {run,nodes}=setup();run('enemies[0].hp=0;update(.01);sync()');assert.equal(run('state'),'upgrade');
 assert.equal(run('kills'),0);assert.equal(nodes.remaining.textContent,'敌人 0');
});

test('Q stops at the actual tank face even at its blade range limit',()=>{
 const {run}=setup('blade');run('capacitors[0].z=11.4;activeSkill()');
 assert.equal(run('capacitors[0].status'),'arming');
 assert.ok(Math.abs(run('beams[1].b[2]')-10.85)<1e-8);
});

test('pulse clears moving bolts at detonation time and cannot erase an earlier player hit',()=>{
 const {run}=setup();run("bolts=[{x:-15,y:1.5,z:-7,vx:20,vz:0,life:5,damage:10,delay:0},{x:0,y:1.5,z:-9,vx:0,vz:-20,life:5,damage:12,delay:0}];fire();update(.56)");
 assert.equal(run('hp'),88);assert.equal(run('report.pulseClears'),1);assert.equal(run('bolts.length'),0);
});

test('a pulse after hunt expiry cannot grant a late contract reward',()=>{
 const {run}=setup();run('wave=2;enemies[0].hp=60;huntContract=createHuntContract(2,enemies);huntContract.remaining=.1;fire();update(.56)');
 assert.equal(run('huntContract.status'),'expired');
});

test('every blade Q ray is blocked by the same front tank',()=>{
 const {run}=setup('blade');
 run('capacitors[0].z=-8;enemies[0].x=0;enemies[0].z=-3;enemies[0].hp=500;enemies[0].maxHp=500;activeSkill()');
 assert.equal(run('capacitors[0].status'),'arming');
 assert.equal(run('enemies[0].hp'),500);
});

test('an earlier lethal projectile freezes the fuse before the later pulse can award kills',()=>{
 for(const steps of [[.04],[.01,.03]]){
  const {run}=setup();
  run('hp=5;enemies[0].hp=60;armCapacitor(capacitors[0]);capacitors[0].remaining=.03;bolts=[{x:0,y:1.5,z:-10.2,vx:0,vz:-20,life:5,damage:12,delay:0}]');
  for(const dt of steps)run(`update(${dt})`);
  assert.equal(run('state'),'dead');
  assert.equal(run('kills'),0);
  assert.equal(run('report.detonations'),0);
  assert.equal(run('capacitors[0].status'),'arming');
  assert.ok(Math.abs(run('capacitors[0].remaining')-.0225)<1e-8);
 }
});

test('a pulse clears projectiles released before it, while later releases survive',()=>{
 for(const steps of [[.04],[.01,.03]]){
  const {run}=setup();
  run("armCapacitor(capacitors[0]);capacitors[0].remaining=.03;enemies[0].attack={...planAttack(enemies[0],player),kind:'snipe',remaining:.005};enemies.push({...enemyStats('elite',2),x:3,z:-6,hp:200,maxHp:200,speed:0,cool:99999,attack:{...planAttack(enemies[0],player),kind:'snipe',remaining:.035}})");
  for(const dt of steps)run(`update(${dt})`);
  assert.equal(run('report.detonations'),1);
  assert.equal(run('report.pulseClears'),1);
  assert.equal(run('bolts.filter(b=>b.life>0).length'),1);
 }
});

test('a pulse kill refreshes the streak before its original window expires',()=>{
 for(const steps of [[.04],[.01,.03]]){
  const {run}=setup();
  run("overdriveState.streak=4;overdriveState.window=.02;enemies[0].hp=60;enemies.push({...enemyStats('grunt',1),x:20,z:40,hp:100,cool:99999,speed:0});armCapacitor(capacitors[0]);capacitors[0].remaining=.01");
  for(const dt of steps)run(`update(${dt})`);
  assert.equal(run('overdriveState.streak'),5);
  assert.ok(Math.abs(run('overdriveState.window')-4.97)<1e-8);
 }
});

test('an earlier pulse kill cancels the target enemy attack that would release later',()=>{
 const {run}=setup();
 run("enemies[0].hp=60;enemies[0].attack={...planAttack(enemies[0],player),kind:'snipe',remaining:.035};armCapacitor(capacitors[0]);capacitors[0].remaining=.01;update(.04)");
 assert.equal(run('kills'),1);
 assert.equal(run('bolts.length'),0);
 assert.equal(run('state'),'upgrade');
});

test('held primary fire starts the full fuse at its actual firing time',()=>{
 for(const role of ['rifle','blade'])for(const steps of [[.04],[.02,.02]]){
  const {run}=setup(role);
  run('combatHolds.setMouseFire(true);shotCD=.04');
  for(const dt of steps)run(`update(${dt})`);
  assert.equal(run('capacitors[0].status'),'arming');
  assert.ok(Math.abs(run('capacitors[0].remaining')-.55)<1e-8,`${role} ${steps}`);
 }
});

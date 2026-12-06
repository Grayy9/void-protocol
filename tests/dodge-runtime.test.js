import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

const pressSpace=events=>events.keydown({code:'Space',repeat:false,preventDefault(){}});

test('Space moves a stationary player forward once without adding ordinary movement',()=>{
 const {run,events,nodes}=gameRuntime();
 run('enemies.forEach(e=>e.cool=99999)');
 pressSpace(events);
 run('update(.09)');
 assert.ok(Math.abs(run('player.z')+9.2)<1e-8);
 run('update(.09);renderCombatInfo()');
 assert.ok(Math.abs(run('player.z')+7.4)<1e-8);
 assert.equal(nodes['dodge-button'].disabled,true);
 assert.match(nodes['dodge-button'].textContent,/3\.8s/);
 events.keydown({code:'Space',repeat:true,preventDefault(){}});
 assert.ok(Math.abs(run('dodgeState.cooldown')-3.82)<1e-8);
});

test('directional dodge is normalized and keeps its starting heading when the view turns',()=>{
 const {run,events}=gameRuntime();
 run('enemies.forEach(e=>e.cool=99999);combatHolds.holdKey("KeyW");combatHolds.holdKey("KeyD")');
 pressSpace(events);
 run('player.yaw=Math.PI;update(.18)');
 const x=run('player.x'),z=run('player.z')+11;
 assert.ok(Math.abs(Math.hypot(x,z)-3.6)<1e-8);
 assert.ok(x>0&&z>0);
});

test('active phase avoids damage without using shield and counts one successful dodge per maneuver',()=>{
 const {run,events}=gameRuntime();
 run('shield=24;shieldTime=5;stats.dodge=0');
 pressSpace(events);
 run("takeDamage(40,'能量弹',{x:1,z:2});takeDamage(40,'裂隙爆炸',{x:0,z:0})");
 assert.equal(run('hp'),100);
 assert.equal(run('shield'),24);
 assert.equal(run('report.taken'),0);
 assert.equal(run('report.absorbed'),0);
 assert.equal(run('report.dodges'),1);
 assert.equal(run('damageCue'),null);
 run("enemies.forEach(e=>e.cool=99999);update(.18);takeDamage(30,'能量弹',{x:1,z:2})");
 assert.equal(run('hp'),94);
 assert.equal(run('shield'),0);
 assert.equal(run('report.dodges'),1);
});

test('a projectile hitting during phase is consumed without damaging the player',()=>{
 const {run,events}=gameRuntime();
 run('enemies.forEach(e=>e.cool=99999)');
 pressSpace(events);
 run('bolts=[{x:0,y:1.7,z:-9,life:3,delay:0,vx:0,vz:-30,damage:50}];update(.04)');
 assert.equal(run('hp'),100);
 assert.equal(run('bolts.length'),0);
 assert.equal(run('report.dodges'),1);
});

test('the HUD action shares keyboard cooldown and cannot activate outside a live run',()=>{
 const {run,nodes}=gameRuntime();
 assert.equal(nodes['dodge-button'].disabled,false);
 nodes['dodge-button'].onclick();
 assert.equal(run('dodgeState.remaining'),.18);
 nodes['dodge-button'].onclick();
 assert.equal(run('dodgeState.cooldown'),4);
 run('pause();update(2)');
 const frozen=run('JSON.stringify(dodgeState)');
 nodes['dodge-button'].onclick();
 assert.equal(run('JSON.stringify(dodgeState)'),frozen);
 run('resume();enemies.forEach(e=>e.cool=99999);update(.18);update(3.82);sync()');
 assert.equal(nodes['dodge-button'].disabled,false);
 assert.match(nodes['dodge-button'].textContent,/就绪/);
});

test('hook movement and phase dodge cannot run together in either activation order',()=>{
 const {run,events,nodes}=gameRuntime();
 run("selectedRole='blade';start();player.pitch=-.2;launchHook();sync()");
 assert.ok(run('grapple'));
 assert.equal(nodes['dodge-button'].disabled,true);
 pressSpace(events);
 assert.equal(run('dodgeState.cooldown'),0);
 run('grapple=null;hookCD=0');
 pressSpace(events);
 run('launchHook()');
 assert.equal(run('grapple'),null);
 assert.equal(run('hookCD'),0);
});

test('pause details and upgrade freeze phase, while wave preparation and restart reset it',()=>{
 const {run,events,nodes}=gameRuntime();
 pressSpace(events);
 const before=run('JSON.stringify(dodgeState)');
 run('pause();update(1);resume();openDetails();update(1);closeDetails();showUpgrades();update(1)');
 assert.equal(run('JSON.stringify(dodgeState)'),before);
 run("state='playing';spawnWave()");
 assert.equal(run('dodgeState.remaining'),0);
 assert.equal(run('dodgeState.cooldown'),0);
 pressSpace(events);
 run('pause(true)');
 assert.equal(run('dodgeState.remaining'),0);
 nodes.home.onclick();
 assert.equal(nodes['dodge-effect'].hidden,true);
 run('start()');
 assert.equal(run('dodgeState.cooldown'),0);
 assert.equal(nodes['dodge-button'].disabled,false);
});

test('rifle and blade retain primary attacks while dodging',()=>{
 for(const role of ['rifle','blade']){
  const {run,events}=gameRuntime();
  run(`selectedRole='${role}';start();enemies.forEach(e=>e.cool=99999)`);
  pressSpace(events);
  run('fire()');
  assert.ok(run('shotCD')>0);
  assert.equal(run('ammo'),role==='rifle'?29:30);
  assert.equal(run('dodgeState.remaining'),.18);
 }
});

test('rift hits before phase expiry are avoided across frame sizes, while expiry and later hits hurt',()=>{
 for(const [remaining,steps,expectedHp] of [[.005,[.04],100],[.005,[.01,.03],100],[.02,[.04],76],[.025,[.04],76]]){
  const {run,events}=gameRuntime();
  run('enemies.forEach(e=>e.cool=99999);stats.dodge=0');pressSpace(events);
  run('update(.04);update(.04);update(.04);update(.04)');
  run(`riftWarnings=[{...createRiftWarning(player),remaining:${remaining}}]`);
  for(const dt of steps)run(`update(${dt})`);
  assert.equal(run('hp'),expectedHp,`rift ${remaining}, steps ${steps}`);
 }
});

test('projectile contacts before and after phase expiry use their own collision times',()=>{
 for(const [z,expectedHp] of [[-6.6,100],[-6,50]]){
  const {run,events}=gameRuntime();
  run('enemies.forEach(e=>e.cool=99999);stats.dodge=0');pressSpace(events);
  run('update(.04);update(.04);update(.04);update(.04)');
  run(`bolts=[{x:0,y:1.7,z:${z},life:3,delay:0,vx:0,vz:-30,damage:50}];update(.04)`);
  assert.equal(run('hp'),expectedHp);
 }
});

test('details and upgrade entries immediately hide the phase border and disable its action',()=>{
 const {run,events,nodes}=gameRuntime();pressSpace(events);
 assert.equal(nodes['dodge-effect'].hidden,false);
 run('openDetails()');
 assert.equal(nodes['dodge-effect'].hidden,true);
 assert.equal(nodes['dodge-button'].disabled,true);
 run('closeDetails()');
 assert.equal(nodes['dodge-effect'].hidden,false);
 run('showUpgrades()');
 assert.equal(nodes['dodge-effect'].hidden,true);
});

test('blade hook preview reports temporary unavailability throughout a phase dodge',()=>{
 const {run,events,nodes}=gameRuntime();
 run("selectedRole='blade';start();player.pitch=-.2");pressSpace(events);
 run('renderCombatInfo()');
 assert.match(nodes['hook-preview'].textContent,/相位闪避/);
 assert.notEqual(run('hookInfo.state'),'ready');
});

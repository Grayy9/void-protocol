import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

test('a chasing enemy goes around cover instead of oscillating against it',()=>{
 const {run}=gameRuntime();
 run("player={x:-8,z:-4,yaw:0,pitch:0};enemies=[{...enemyStats('grunt',1),x:-8,z:8,maxHp:60,cool:999,flash:0,phase:0}]");
 for(let i=0;i<1200;i++){
  run('update(1/60)');
  assert.equal(run('blocked(enemies[0].x,enemies[0].z,covers,.65)'),false);
 }
 assert.ok(run('Math.hypot(enemies[0].x-player.x,enemies[0].z-player.z)<3.2'));
});

test('a fast projectile hits when its path crosses the player between frames',()=>{
 const {run}=gameRuntime();
 run("enemies.forEach(e=>e.cool=999);bolts=[{x:0,y:1.5,z:-13,vx:0,vz:160,life:3,damage:12,source:'狙击锁定'}];update(.025)");
 assert.equal(run('hp'),88);
 assert.equal(run('bolts.length'),0);
 assert.equal(run("report.sources['狙击锁定']"),12);
});

test('a snipe at its normal speed cannot skip a glancing hit at 25 fps',()=>{
 const {run}=gameRuntime();
 run("enemies.forEach(e=>e.cool=999);bolts=[{x:.6,y:1.5,z:-11.5,vx:0,vz:26,life:3,damage:12,source:'狙击锁定'}];update(.04)");
 assert.equal(run('hp'),88);
 assert.equal(run('bolts.length'),0);
});

test('projectiles hit the player before cover farther down the same segment',()=>{
 const {run}=gameRuntime();
 run("player={x:-8,z:0,yaw:0,pitch:0};enemies.forEach(e=>e.cool=999);bolts=[{x:-8,y:1.5,z:-2,vx:0,vz:400,life:3,damage:12}];update(.025)");
 assert.equal(run('hp'),88);
});

test('cover stops projectiles before they reach the player',()=>{
 const {run}=gameRuntime();
 run("player={x:-8,z:-1,yaw:0,pitch:0};enemies.forEach(e=>e.cool=999);bolts=[{x:-8,y:1.5,z:7,vx:0,vz:-400,life:3,damage:12}];update(.025)");
 assert.equal(run('hp'),100);
 assert.equal(run('bolts.length'),0);
});

test('a projectile passing outside the player radius does no damage',()=>{
 const {run}=gameRuntime();
 run("enemies.forEach(e=>e.cool=999);bolts=[{x:.8,y:1.5,z:-13,vx:0,vz:160,life:3,damage:12}];update(.025)");
 assert.equal(run('hp'),100);
});

test('defeating an enemy shows a distinct kill confirmation',()=>{
 const {run,nodes}=gameRuntime();
 run("enemies=[{...enemyStats('elite',2),x:0,z:-8,hp:10,maxHp:140}];strikeEnemy(enemies[0],30);renderCombatInfo()");
 assert.equal(run('kills'),1);
 assert.match(nodes['combat-feedback'].textContent,/击杀.*猎杀者/);
});

test('pursuit clears every cover on the station and follows a changed target',()=>{
 const {run}=gameRuntime();
 const cases=[[-8,8,-8,-4],[8,14,8,4],[-7,26,-7,15],[7,37,7,26],[-15,41,-15,29],[15,27,15,15]];
 for(const [x,z,px,pz] of cases){
  run(`player={x:${px},z:${pz},yaw:0,pitch:0};enemies=[{...enemyStats('grunt',1),x:${x},z:${z},maxHp:60,cool:999,flash:0,phase:0}]`);
  for(let i=0;i<1500;i++){
   run('update(1/60)');
   assert.equal(run('blocked(enemies[0].x,enemies[0].z,covers,.65)'),false);
  }
  assert.ok(run('Math.hypot(enemies[0].x-player.x,enemies[0].z-player.z)<3.2'),`cover near ${x},${z}`);
 }
 run('player.x=0;player.z=18');
 for(let i=0;i<1500;i++)run('update(1/60)');
 assert.ok(run('Math.hypot(enemies[0].x-player.x,enemies[0].z-player.z)<3.2'));
});

test('delayed shots remain harmless during their windup',()=>{
 const {run}=gameRuntime();
 run("enemies.forEach(e=>e.cool=999);bolts=[{x:0,y:1.5,z:-13,vx:0,vz:160,life:3,delay:.1,damage:12}];update(.025)");
 assert.equal(run('hp'),100);
 assert.equal(run('bolts[0].z'),-13);
});

test('a later ordinary hit clears the kill color and stale enemies cannot count twice',()=>{
 const {run,nodes}=gameRuntime();
 run("enemies=[{...enemyStats('grunt',1),x:0,z:-8,hp:10,maxHp:60},{...enemyStats('grunt',1),x:0,z:-6,hp:60,maxHp:60}];strikeEnemy(enemies[0],30)");
 assert.equal(nodes.hitmarker['data-kind'],'kill');
 run('strikeEnemy(enemies[0],30);strikeEnemy(enemies[1],30)');
 assert.equal(run('kills'),1);
 assert.equal(nodes.hitmarker['data-kind'],'hit');
});

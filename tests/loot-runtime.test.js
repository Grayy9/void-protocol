import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

test('nearby repair and coolant resources are collected once and affect rifle pacing',()=>{
  const {run,nodes}=gameRuntime();
  run("selectedRole='rifle';start();hp=50;skillCD=3;ammo=2;enemies.forEach(e=>e.cool=999);loot=[{kind:'repair',x:0,z:-10,phase:0,life:10},{kind:'coolant',x:0,z:-10,phase:1,life:10}];update(.1)");
  assert.equal(run('hp'),68);
  assert.ok(Math.abs(run('skillCD')-.9)<.00001);
  assert.equal(run('ammo'),6);
  assert.equal(run('loot.length'),0);
  assert.match(nodes.notification.textContent,/冷却芯/);
  run('update(.1)');
  assert.equal(run('hp'),68);
  assert.equal(run('ammo'),6);
});

test('blade coolant and shield resources use blade-specific effects',()=>{
  const {run}=gameRuntime();
  run("selectedRole='blade';start();hookCD=2;shield=0;shieldTime=0;enemies.forEach(e=>e.cool=999);loot=[{kind:'coolant',x:0,z:-10,phase:0,life:10},{kind:'shield',x:0,z:-10,phase:1,life:10}];update(.1)");
  assert.ok(Math.abs(run('hookCD')-.4)<.00001);
  assert.equal(run('shield'),24);
  assert.ok(Math.abs(run('shieldTime')-4.9)<1e-7,'shield lifetime starts at the actual early pickup');
  assert.equal(run('loot.length'),0);
});

test('starting a wave clears resources left in the arena',()=>{
  const {run}=gameRuntime();
  run("loot=[{kind:'repair',x:4,z:4,phase:0,life:10}];spawnWave()");
  assert.equal(run('loot.length'),0);
});

test('returning to the menu clears arena resource state',()=>{
  const {run,nodes}=gameRuntime();
  run("loot=[{kind:'repair',x:4,z:4,phase:0,life:10}]");
  nodes.home.onclick();
  assert.equal(run('state'),'menu');
  assert.equal(run('loot.length'),0);
});

test('enemy kills can seed a resource before the final target is cleared',()=>{
  const {run}=gameRuntime();
  run("lootRandom=()=>0;enemies=[{...enemyStats('grunt',1),type:'grunt',x:2,z:3,hp:1,maxHp:60},{...enemyStats('grunt',1),type:'grunt',x:3,z:4,hp:60,maxHp:60}];strikeEnemy(enemies[0],10)");
  assert.equal(run('loot.length'),1);
  assert.equal(run('loot[0].kind'),'repair');
});

test('bosses guarantee a resource drop when the fight still has another target',()=>{
  const {run}=gameRuntime();
  run("lootRandom=()=>.9;enemies=[{...enemyStats('boss',5),type:'boss',x:2,z:3,hp:1,maxHp:1100},{...enemyStats('grunt',1),type:'grunt',x:3,z:4,hp:60,maxHp:60}];strikeEnemy(enemies[0],10)");
  assert.equal(run('loot.length'),1);
  assert.equal(run('loot[0].kind'),'shield');
});

test('a final boss does not leave a resource outside the upgrade screen',()=>{
  const {run}=gameRuntime();
  run("rand=()=>0;enemies=[{...enemyStats('boss',5),type:'boss',x:2,z:3,hp:1,maxHp:1100}];strikeEnemy(enemies[0],10)");
  assert.equal(run('loot.length'),0);
});

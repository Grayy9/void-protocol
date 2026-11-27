import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function armWaveFour(run){
  run("selectedRole='rifle';start();wave=3;player={x:0,z:-11,yaw:0,pitch:0};spawnWave();enemies.forEach(e=>e.cool=9999);update(5.1);enemies=[{...enemyStats('grunt',4),type:'grunt',x:0,z:-10,hp:100,maxHp:100,cool:9999,speed:0},{...enemyStats('grunt',4),type:'grunt',x:10,z:-10,hp:100,maxHp:100,cool:9999,speed:0}];hp=100;reserve=0;ammo=30;");
}

test('rift alert damages the player and nearby enemies while leaving distant enemies safe',()=>{
  const {run}=gameRuntime();
  armWaveFour(run);
  assert.equal(run('typeof riftWarnings'),'object');
  run('update(1.42)');
  assert.ok(run('hp')<100);
  assert.ok(run('enemies[0].hp')<100);
  assert.equal(run('enemies[1].hp'),100);
  assert.equal(run('riftWarnings.length'),0);
});

test('moving out of the marked area avoids player damage without canceling enemy splash',()=>{
  const {run}=gameRuntime();
  armWaveFour(run);
  assert.equal(run('typeof riftWarnings'),'object');
  run('player.x=5;update(1.42)');
  assert.equal(run('hp'),100);
  assert.ok(run('enemies[0].hp')<100);
  assert.equal(run('riftWarnings.length'),0);
});

test('non-alert waves never schedule a Rift warning',()=>{
  const {run}=gameRuntime();
  run("selectedRole='blade';start();wave=0;spawnWave();enemies.forEach(e=>e.cool=9999);update(20)");
  assert.equal(run('typeof riftWarnings'),'object');
  assert.equal(run('riftWarnings.length'),0);
});


test('a Rift warning keeps an on-screen prompt that reflects whether the player escaped',()=>{
  const {run,nodes}=gameRuntime();
  armWaveFour(run);
  assert.ok(nodes['rift-warning']);
  assert.equal(nodes['rift-warning'].hidden,false);
  assert.match(nodes['rift-warning'].textContent,/立即离开/);
  assert.equal(nodes.notification.textContent,'');
  run('player.x=5;update(.04)');
  assert.match(nodes['rift-warning'].textContent,/已离开/);
});

test('returning to the menu clears Rift blast and hit effects',()=>{
  const {run,nodes}=gameRuntime();
  armWaveFour(run);
  run('for(let i=0;i<36;i++)update(.04)');
  assert.ok(run('impacts.length')>0);
  assert.ok(run('attackFx.length')>0);
  nodes.home.onclick();
  assert.equal(run('impacts.length'),0);
  assert.equal(run('attackFx.length'),0);
  assert.equal(run('riftWarnings.length'),0);
  run('update(20)');
  assert.equal(run('impacts.length'),0);
});

test('a lethal Rift blast does not let enemies move after the run ends',()=>{
  const {run}=gameRuntime();
  armWaveFour(run);
  run("enemies=[{...enemyStats('grunt',4),type:'grunt',x:10,z:-10,hp:100,maxHp:100,cool:9999,speed:3}];hp=20");
  const enemyX=run('enemies[0].x');
  run('update(1.42)');
  assert.equal(run('state'),'dead');
  assert.equal(run('enemies[0].x'),enemyX);
});

test('Rift kills use normal kill healing without weapon lifesteal',()=>{
  const {run}=gameRuntime();
  armWaveFour(run);
  run("player.x=5;hp=50;stats.leech=1;stats.killheal=3;enemies=[{...enemyStats('grunt',4),type:'grunt',x:0,z:-10,hp:30,maxHp:30,cool:9999,speed:0},{...enemyStats('grunt',4),type:'grunt',x:10,z:-10,hp:100,maxHp:100,cool:9999,speed:0}]");
  run('update(1.42)');
  assert.equal(run('hp'),53);
  assert.equal(run('kills'),1);
  assert.equal(run("report.kills.grunt"),1);
});

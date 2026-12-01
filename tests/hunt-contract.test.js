import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

test('each wave from wave two marks its highest priority special target',()=>{
  const {run}=gameRuntime();
  assert.equal(run('wave'),1);
  assert.equal(run('huntContract'),null);
  run("selectedRole='rifle';start();wave=14;spawnWave()");
  assert.equal(run('typeof huntContract'),'object');
  assert.equal(run('huntContract.status'),'active');
  assert.equal(run('huntContract.target.type'),'boss');
  assert.equal(run('huntContract.duration'),55);
  assert.equal(run('huntContract.target.huntMarked'),true);
  run('wave=1;spawnWave()');
  assert.equal(run('huntContract.target.type'),'elite');
  assert.equal(run('huntContract.duration'),24);
});

test('hunt countdown freezes while paused and expires without changing its target',()=>{
  const {run}=gameRuntime();
  run("selectedRole='blade';start();wave=1;spawnWave();enemies.forEach(e=>e.cool=99999)");
  assert.equal(run('typeof huntContract'),'object');
  const targetHp=run('huntContract.target.hp');
  run('update(7)');
  assert.equal(run('huntContract.status'),'active');
  assert.equal(run('huntContract.remaining'),17);
  run('pause();update(4)');
  assert.equal(run('huntContract.remaining'),17);
  run('resume();update(17)');
  assert.equal(run('huntContract.status'),'expired');
  assert.equal(run('huntContract.target.huntMarked'),false);
  assert.equal(run('huntContract.target.hp'),targetHp);
});

test('hunt countdown freezes while upgrade and details panels own the game state',()=>{
  const {run,nodes}=gameRuntime();
  run("selectedRole='rifle';start();wave=1;spawnWave();enemies.forEach(e=>e.cool=99999);update(5)");
  assert.equal(run('huntContract.remaining'),19);
  run('showUpgrades()');
  assert.equal(run('state'),'upgrade');
  run('update(5)');
  assert.equal(run('huntContract.remaining'),19);
  nodes['buff-options'].children[0].onclick();
  assert.equal(run('wave'),3);
  assert.equal(run('huntContract.status'),'active');
  assert.equal(run('huntContract.duration'),38);
  run('openDetails();update(5)');
  assert.equal(run('huntContract.remaining'),38);
});

test('a timed hunt survives a final boss kill and grants an existing resource effect immediately',()=>{
  const {run}=gameRuntime();
  run("selectedRole='rifle';start();wave=4;spawnWave();hp=50;lootRandom=()=>0");
  assert.equal(run('typeof huntContract'),'object');
  assert.equal(run('huntContract.target.type'),'boss');
  run('enemies=[huntContract.target];huntContract.target.hp=1;strikeEnemy(huntContract.target,10)');
  assert.equal(run('huntContract.status'),'complete');
  assert.equal(run('huntContract.target.huntMarked'),false);
  assert.equal(run('hp'),68);
  assert.equal(run('loot.length'),0);
});

test('blade bounty rewards preserve role-specific coolant effects',()=>{
  const {run}=gameRuntime();
  run("selectedRole='blade';start();wave=1;spawnWave();hookCD=2.4;lootRandom=()=>.55");
  assert.equal(run('typeof huntContract'),'object');
  run('enemies=[huntContract.target];huntContract.target.hp=1;strikeEnemy(huntContract.target,10)');
  assert.equal(run('huntContract.status'),'complete');
  assert.ok(Math.abs(run('hookCD')-.9)<1e-9);
});

test('an expired target can still be defeated without receiving a late reward',()=>{
  const {run}=gameRuntime();
  run("selectedRole='rifle';start();wave=1;spawnWave();sectorEvent=null;enemies.forEach(e=>e.cool=99999);lootRandom=()=>0;update(24)");
  assert.equal(run('huntContract.status'),'expired');
  run('enemies=[huntContract.target];huntContract.target.hp=1;strikeEnemy(huntContract.target,10)');
  assert.equal(run('huntContract.status'),'expired');
  assert.equal(run('huntContract.target.huntMarked'),false);
  assert.equal(run('hp'),100);
  assert.match(run("document.getElementById('objective').textContent"),/目标已击败/);
});

test('the objective HUD names the marked target and shows its live deadline',()=>{
  const {run,nodes}=gameRuntime();
  run("selectedRole='rifle';start();wave=1;spawnWave()");
  assert.match(nodes.objective.textContent,/猎杀/);
  assert.match(nodes.objective.textContent,/\d+s/);
  run('update(1)');
  assert.match(nodes.objective.textContent,/23s/);
});


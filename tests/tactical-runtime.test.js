import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

test('wave two creates a tactical terminal and exposes a nearby interact button',()=>{
  const {run,nodes}=gameRuntime();
  run("selectedRole='rifle';start();wave=1;spawnWave();enemies.forEach(e=>e.cool=99999)");
  assert.equal(run('tacticalEvent.status'),'available');
  assert.equal(nodes['tactical-button'].hidden,false);
  assert.equal(nodes['tactical-panel'].hidden,false);
  assert.match(nodes['tactical-title'].textContent,/继电器/);
  assert.match(nodes['tactical-deadline'].textContent,/45s/);
  assert.match(nodes['tactical-reward'].textContent,/Q 冷却/);
  assert.doesNotMatch(nodes.objective.textContent,/终端/);
  run('player.x=tacticalEvent.x;player.z=tacticalEvent.z;sync()');
  assert.equal(nodes['tactical-button'].disabled,false);
  assert.match(nodes['tactical-button'].textContent,/F/);
});

test('tactical channel freezes while paused and rewards the active role once',()=>{
  const {run,nodes}=gameRuntime();
  run("selectedRole='rifle';start();wave=1;spawnWave();enemies.forEach(e=>e.cool=99999);player.x=tacticalEvent.x;player.z=tacticalEvent.z;interactTactical();update(1)");
  assert.equal(run('tacticalEvent.status'),'charging');
  assert.equal(run('tacticalEvent.progress'),1);
  run('pause();update(3)');
  assert.equal(run('tacticalEvent.progress'),1);
  run('resume();update(1.5)');
  assert.equal(run('tacticalEvent.status'),'complete');
  assert.equal(run('tacticalEvent.rewardClaimed'),true);
  assert.equal(run('tacticalEvent.reward'),'coolant');
  assert.equal(run('skillCD'),0);
  assert.match(nodes.notification.textContent,/终端奖励.*冷却芯/);
  run('interactTactical();update(3)');
  assert.equal(run('tacticalEvent.rewardClaimed'),true);
});

test('tactical completion uses blade coolant effect and restart clears the event',()=>{
  const {run,nodes}=gameRuntime();
  run("selectedRole='blade';start();wave=1;spawnWave();enemies.forEach(e=>e.cool=99999);hookCD=4.5;player.x=tacticalEvent.x;player.z=tacticalEvent.z");
  nodes['tactical-button'].onclick();
  run('update(2.5)');
  assert.equal(run('tacticalEvent.status'),'complete');
  assert.ok(Math.abs(run('hookCD')-.5)<1e-9);
  run('start()');
  assert.equal(run('tacticalEvent'),null);
  nodes.home.onclick();
  assert.equal(run('tacticalEvent'),null);
});

test('a shield terminal grants its full duration after cooldown updates and syncs immediately',()=>{
  const {run,nodes}=gameRuntime();
  run('wave=2;spawnWave();enemies.forEach(e=>e.cool=99999);player.x=tacticalEvent.x;player.z=tacticalEvent.z;interactTactical();update(2.5)');
  assert.equal(run('shield'),24);
  assert.equal(run('shieldTime'),5);
  assert.equal(nodes['tactical-button'].hidden,true);
  assert.match(nodes['tactical-status'].textContent,/已完成/);
  assert.match(nodes.notification.textContent,/护盾棱晶/);
});

test('F and the touch-friendly HUD share one action, cooldown rewards apply once',()=>{
  const {run,nodes,events}=gameRuntime();
  run('wave=1;spawnWave();enemies.forEach(e=>e.cool=99999);player.x=tacticalEvent.x;player.z=tacticalEvent.z;ammo=3;skillCD=9;sync()');
  events.keydown({code:'KeyF',repeat:false});
  assert.equal(run('tacticalEvent.status'),'charging');
  nodes['tactical-button'].onclick();
  run('update(2.5)');
  assert.equal(run('ammo'),7);
  assert.equal(run('skillCD'),4.5);
  run('interactTactical();update(.1)');
  assert.equal(run('ammo'),7);
});

test('all noncombat states freeze the terminal and menu clears a live event',()=>{
  const {run,nodes}=gameRuntime();
  run('wave=1;spawnWave();enemies.forEach(e=>e.cool=99999);player.x=tacticalEvent.x;player.z=tacticalEvent.z;interactTactical();update(.4)');
  const before=run('JSON.stringify(tacticalEvent)');
  run('openDetails();update(2)');
  assert.equal(run('JSON.stringify(tacticalEvent)'),before);
  run('closeDetails();showUpgrades();update(2)');
  assert.equal(run('JSON.stringify(tacticalEvent)'),before);
  run("state='playing';takeDamage(1000);update(2)");
  assert.equal(run('JSON.stringify(tacticalEvent)'),before);
  nodes.home.onclick();
  assert.equal(run('tacticalEvent'),null);
});

test('terminal positions stay on the deck and outside every cover across many waves',()=>{
  const {run}=gameRuntime();
  run('for(let i=0;i<40;i++){spawnWave();if(blocked(tacticalEvent.x,tacticalEvent.z,covers,.7))throw Error("blocked terminal")}');
});

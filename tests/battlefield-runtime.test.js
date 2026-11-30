import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

test('menu selection loads a real starting map and cannot switch an active run',()=>{
 const {run,nodes}=gameRuntime();nodes.home.onclick();
 run("selectSector('ice');start()");
 assert.equal(run('battlefield.sector.id'),'ice');
 assert.equal(run('wave'),1);
 assert.equal(run('covers[0].x'),-12);
 assert.equal(nodes['battlefield-name'].textContent,'冰晶采掘场');
 assert.equal(run('capacitors.length'),6);
 run("selectSector('garden')");assert.equal(run('battlefield.sector.id'),'ice');
});

test('switching menu sectors rebuilds preview enemies outside the new cover',()=>{
 const {run,nodes}=gameRuntime();nodes.home.onclick();run('frame(16)');
 assert.ok(run('enemies.some(e=>e.x===12&&e.z===21)'));
 for(const id of ['garden','rift','ice','ruins','dock']){
  run(`selectSector('${id}');frame(32)`);
  assert.ok(run('enemies.length>0'),id+' visible preview enemies');
  assert.ok(run('enemies.every(e=>!blocked(e.x,e.z,covers,.7))'),id+' clear preview placements');
 }
});

test('a sector transfer safely moves the player while keeping the run build and resources',()=>{
 const {run}=gameRuntime();
 run("player.x=-10;player.z=5;wave=3;applyBuff(stats,'damage');hp=55;ammo=15;reserve=40;kills=12;spawnWave()");
 assert.equal(run('wave'),4);assert.equal(run('battlefield.sector.id'),'reactor');
 assert.equal(run('player.x'),0);assert.equal(run('player.z'),-11);
 assert.equal(run('player.yaw'),0);assert.equal(run('player.pitch'),0);
 assert.equal(run('stats.chosen.length'),1);assert.equal(run('kills'),12);
 assert.equal(run('hp'),75);assert.equal(run('ammo'),30);assert.equal(run('reserve'),115);
 assert.ok(run('enemies.every(e=>!blocked(e.x,e.z,covers,e.scale*.7))'));
 assert.ok(run('capacitors.every(t=>!blocked(t.x,t.z,covers,.65))'));
 assert.ok(run('!blocked(tacticalEvent.x,tacticalEvent.z,covers,1)'));
});

test('waves within the same sector keep the player position; restart restores selected start',()=>{
 const {run,nodes}=gameRuntime();nodes.home.onclick();run("selectSector('garden');start();player.x=3;player.z=-5;spawnWave()");
 assert.equal(run('battlefield.sector.id'),'garden');assert.equal(run('player.x'),3);assert.equal(run('player.z'),-5);
 run('wave=3;spawnWave()');assert.equal(run('battlefield.sector.id'),'ruins');
 run('start()');assert.equal(run('battlefield.sector.id'),'garden');assert.equal(run('wave'),1);
 nodes.home.onclick();assert.equal(run('battlefield.sector.id'),'garden');
 assert.equal(nodes['sector-select'].value,'garden');assert.match(nodes['sector-description'].textContent,/培育舱/);
});

test('new cover blocks the actual gun ray and rebuilt navigation routes around it',()=>{
 const {run,nodes}=gameRuntime();nodes.home.onclick();run("selectSector('reactor');start();capacitors=[];player={x:0,z:10,yaw:0,pitch:0};enemies=[{...enemyStats('elite',2),x:0,z:25,hp:300,maxHp:300,cool:99999,phase:0}];fire()");
 assert.equal(run('enemies[0].hp'),300);
 assert.equal(run('chase(enemies[0],player).x===player.x&&chase(enemies[0],player).z===player.z'),false);
 run('player.pitch=-.2;launchHook()'); // rifle cannot hook or change the geometry
 assert.equal(run('grapple'),null);
});

test('upgrade summary announces the coming sector and all six maps support both roles',()=>{
 for(const role of ['rifle','blade'])for(const id of ['dock','reactor','rift','ice','garden','ruins']){
  const {run,nodes}=gameRuntime();nodes.home.onclick();run(`selectSector('${id}');selectedRole='${role}';start();update(.04);renderCombatInfo()`);
  assert.equal(run('state'),'playing');assert.equal(run('battlefield.sector.id'),id);
  assert.ok(run('enemies.length>0'));assert.ok(run('enemies.every(e=>!blocked(e.x,e.z,covers,e.scale*.7))'));
 }
 const {run,nodes}=gameRuntime();run('wave=3;showUpgrades()');assert.match(nodes['upgrade-wave'].textContent,/日冕反应堆/);
});

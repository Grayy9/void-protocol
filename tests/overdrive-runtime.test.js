import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

test('rifle fire cadence is shortened during overdrive without changing its damage',()=>{
  const {run}=gameRuntime();
  const base=run("selectedRole='rifle';start();stats.interval");
  const damage=run('stats.damage');
  run('overdriveState.active=6;shotCD=0;fire()');
  assert.ok(Math.abs(run('shotCD')-base*.75)<1e-9);
  assert.equal(run('stats.damage'),damage);
});

test('Phase Blade swing cadence is shortened during overdrive',()=>{
  const {run}=gameRuntime();
  const base=run("selectedRole='blade';start();.42*(stats.interval/.14)");
  run('overdriveState.active=6;shotCD=0;fire()');
  assert.ok(Math.abs(run('shotCD')-base*.75)<1e-9);
});

test('only real enemy deaths build the chain and E activates it once',()=>{
  const {run,events,nodes}=gameRuntime();
  run("enemies=[{...enemyStats('grunt',1),type:'grunt',x:3,z:2,hp:1,maxHp:1,cool:999}];strikeEnemy(enemies[0],100)");
  assert.equal(run('overdriveState.streak'),1);
  run('strikeEnemy(enemies[0],100)');
  assert.equal(run('overdriveState.streak'),1);
  run('overdriveState.streak=5;overdriveState.window=5');
  events.keydown({code:'KeyE',repeat:false,preventDefault(){}});
  assert.equal(run('overdriveState.active'),6);
  assert.equal(run('overdriveState.streak'),0);
  assert.match(nodes['overdrive-button'].textContent,/6/);
});

test('touch HUD shares the ready gate and overdrive timers freeze during wave breaks',()=>{
  const {run,nodes}=gameRuntime();
  assert.ok(nodes['overdrive-button'],'the overdrive action should be present in the HUD');
  assert.equal(typeof nodes['overdrive-button'].onclick,'function');
  nodes['overdrive-button'].onclick();
  assert.equal(run('overdriveState.active'),0);
  run('overdriveState.streak=5;overdriveState.window=5;sync()');
  assert.equal(nodes['overdrive-button'].disabled,false);
  nodes['overdrive-button'].onclick();
  assert.equal(run('overdriveState.active'),6);
  assert.equal(nodes['overdrive-button'].disabled,true);
  run("overdriveState={streak:3,window:4,active:6};state='upgrade';update(2)");
  assert.deepEqual({...run('overdriveState')},{streak:3,window:4,active:6});
  run("state='playing';spawnWave()");
  assert.deepEqual({...run('overdriveState')},{streak:3,window:4,active:6});
  run('start()');
  assert.deepEqual({...run('overdriveState')},{streak:0,window:0,active:0});
});

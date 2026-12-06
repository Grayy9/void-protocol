import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function armWaveFour(run){
  run("selectedRole='rifle';start();wave=3;player={x:0,z:-11,yaw:0,pitch:0};spawnWave();enemies.forEach(e=>e.cool=9999);update(5.1);enemies=[{...enemyStats('grunt',4),type:'grunt',x:0,z:-10,hp:100,maxHp:100,cool:9999,speed:0},{...enemyStats('grunt',4),type:'grunt',x:10,z:-10,hp:100,maxHp:100,cool:9999,speed:0}];hp=100;reserve=0;ammo=30;");
}

function nearRiftExpiry(){
  const runtime=gameRuntime();
  // stats.speed is a multiplier on the default 5 m/s walk.
  runtime.run(`enemies=[];bolts=[];covers=[];loot=[];capacitors=[];
    huntContract=null;tacticalEvent=null;sectorEvent=null;
    wave=4;player={x:0,z:0,yaw:0,pitch:0};stats.speed=1;
    riftWarnings=[];riftTimer=.005;hp=100;shield=0;combatHolds.holdKey("KeyW")`);
  return runtime;
}

function advanceAcrossRiftExpiry(){
  const whole=nearRiftExpiry().run,split=nearRiftExpiry().run;
  whole('advanceFrame(1/60)');
  split('advanceFrame(.005);advanceFrame(1/60-.005)');
  return {whole,split};
}

function assertNear(actual,expected,label){
  assert.ok(Math.abs(actual-expected)<1e-9,`${label}: expected ${expected}, got ${actual}`);
}

test('the first Rift warning locks at timer expiry in whole and split frames',()=>{
  const {whole,split}=advanceAcrossRiftExpiry();
  assertNear(whole('player.z'),split('player.z'),'frame-end player z');
  assertNear(whole('gameTime'),split('gameTime'),'frame-end time');
  for(const run of [whole,split]){
    assert.equal(run('riftWarnings.length'),1);
    assertNear(run('riftWarnings[0].target.z'),.025,'warning target z');
    assertNear(run('riftWarnings[0].remaining'),1.4-(1/60-.005),'warning time remaining');
  }
});

test('the same walk escapes the Rift blast after whole and split first frames',()=>{
  const {whole,split}=advanceAcrossRiftExpiry();
  for(const run of [whole,split]){
    run('for(let i=0;i<33;i++)advanceFrame(1/60);combatHolds.releaseKey("KeyW");for(let i=0;i<60;i++)advanceFrame(1/60)');
    assertNear(run('player.z'),2.833333333333333,'final player z');
    assert.equal(run('riftWarnings.length'),0);
  }
  assertNear(whole('gameTime'),split('gameTime'),'final time');
  assert.deepEqual([whole('hp'),split('hp')],[100,100],'health after whole and split first frames');
});

test('combat step previews the Rift boundary without changing runtime state',()=>{
  const {run}=nearRiftExpiry();
  const snapshot=()=>run('JSON.stringify({riftTimer,player,riftWarnings})');
  const player=run('player');
  const pendingWarnings=run('riftWarnings');
  const pending=snapshot();
  for(let i=0;i<2;i++)assert.equal(run('nextCombatStep(1/60)'),.005);
  assert.equal(snapshot(),pending);
  assert.equal(run('player'),player);
  assert.equal(run('riftWarnings'),pendingWarnings);

  run('riftWarnings=[createRiftWarning(player)];riftWarnings[0].remaining=.012');
  const activeWarnings=run('riftWarnings'),warning=run('riftWarnings[0]');
  const active=snapshot();
  for(let i=0;i<2;i++)assert.equal(run('nextCombatStep(1/60)'),.012);
  assert.equal(snapshot(),active);
  assert.equal(run('player'),player);
  assert.equal(run('riftWarnings'),activeWarnings);
  assert.equal(run('riftWarnings[0]'),warning);
});

for(const expired of [0,-.005])test(`a Rift timer at ${expired} expires without starving the frame`,()=>{
  const {run}=nearRiftExpiry();
  run(`riftTimer=${expired};const originalNext=nextCombatStep;let calls=0;
    nextCombatStep=dt=>{if(++calls>4)throw new Error('frame failed to advance');return originalNext(dt)};
    advanceFrame(1/60)`);
  assertNear(run('gameTime'),1/60,'frame-end time');
  assert.equal(run('riftWarnings.length'),1);
  assertNear(run('riftWarnings[0].target.z'),5e-8,'warning target z');
  assert.equal(run('riftTimer'),10);
});

test('the next Rift cooldown stays frozen while a warning is active',()=>{
  const {run}=nearRiftExpiry();
  run('advanceFrame(.005)');
  assert.equal(run('riftTimer'),10);
  run('advanceFrame(1/60)');
  assertNear(run('riftWarnings[0].remaining'),1.4-1/60,'warning time remaining');
  assert.equal(run('riftTimer'),10);
});

test('an ordinary wave ignores the Rift cooldown when selecting a combat step',()=>{
  const {run}=nearRiftExpiry();
  run('wave=5');
  assert.equal(run('nextCombatStep(1/60)'),1/60);
  run('advanceFrame(1/60)');
  assert.equal(run('riftWarnings.length'),0);
  assert.equal(run('riftTimer'),.005);
});

for(const [state,stop] of [['paused','pause()'],['dead','takeDamage(100)']]){
  test(`the Rift timer stays frozen when the run is ${state} before expiry`,()=>{
    const {run}=nearRiftExpiry();
    run('advanceFrame(.002)');
    assertNear(run('riftTimer'),.003,'time to expiry before stopping');
    run(stop);
    assert.equal(run('state'),state);
    run('advanceFrame(1/60)');
    assertNear(run('riftTimer'),.003,'time to expiry after stopping');
    assert.equal(run('gameTime'),.002);
    assert.equal(run('riftWarnings.length'),0);
  });
}

test('restarting clears the active Rift warning and its next cooldown',()=>{
  const {run,nodes}=nearRiftExpiry();
  run('advanceFrame(.005)');
  assert.equal(run('riftWarnings.length'),1);
  assert.equal(run('riftTimer'),10);
  nodes.restart.onclick();
  assert.equal(run('wave'),1);
  assert.equal(run('riftWarnings.length'),0);
  assert.equal(run('riftTimer'),0);
  assert.equal(nodes['rift-warning'].hidden,true);
});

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

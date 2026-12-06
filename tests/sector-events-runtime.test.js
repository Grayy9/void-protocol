import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

test('the first wave stays clear and later waves create a fresh event for their active sector',()=>{
 const {run}=gameRuntime();
 assert.equal(run('sectorEvent'),null);
 run('wave=1;spawnWave()');
 assert.equal(run('wave'),2);
 assert.equal(run('sectorEvent.sectorId'), 'dock');
 run('wave=3;spawnWave()');
 assert.equal(run('battlefield.sector.id'),'reactor');
 assert.equal(run('sectorEvent.sectorId'),'reactor');
 assert.equal(run('sectorEvent.phase'),'cooldown');
});

test('a warned strike damages a player in its lane while stepping clear avoids it',()=>{
 const exposed=gameRuntime();
 exposed.run("enemies=[];wave=1;spawnWave();player={x:0,z:-11,yaw:0,pitch:0};enemies=[];update(7.1)");
 assert.equal(exposed.run('sectorEvent.phase'),'warning');
 exposed.run('update(1.5)');
 assert.ok(exposed.run('hp')<100);
 assert.equal(exposed.run('sectorEvent.phase'),'active');
 const escaped=gameRuntime();
 escaped.run("enemies=[];wave=1;spawnWave();player={x:0,z:-11,yaw:0,pitch:0};enemies=[];update(7.1);player.z=-15;update(1.5)");
 assert.equal(escaped.run('hp'),100);
});

test('environment timing freezes in pause and upgrade states and resets on redeploy',()=>{
 const {run,nodes}=gameRuntime();
 run("enemies=[];wave=1;spawnWave();enemies=[];update(7.1)");
 assert.equal(run('sectorEvent.phase'),'warning');
 const before=run('sectorEvent.remaining');
 nodes.pauseButton.onclick();run('advanceFrame(4)');
 assert.equal(run('sectorEvent.remaining'),before);
 nodes.restart.onclick();
 assert.equal(run('sectorEvent'),null);
 run('wave=1;spawnWave();enemies=[];showUpgrades()');
 assert.equal(run('state'),'upgrade');
 const upgradeBefore=run('sectorEvent.remaining');
 run('advanceFrame(2)');
 assert.equal(run('sectorEvent.remaining'),upgradeBefore);
});

test('the on-screen sector warning follows countdown and reports the active counterplay',()=>{
 const {run,nodes}=gameRuntime();
 run("enemies=[];wave=1;spawnWave();enemies=[];update(7.1);renderCombatInfo()");
 assert.equal(nodes['sector-event'].hidden,false);
 assert.match(nodes['sector-event-title'].textContent,/装卸磁轨/);
 assert.match(nodes['sector-event-status'].textContent,/预警/);
 run('update(1.5);renderCombatInfo()');
 assert.equal(nodes['sector-event'].dataset.phase,'active');
 assert.match(nodes['sector-event-status'].textContent,/离开横线/);
 assert.match(nodes['sector-event-compact'].textContent,/掩体/);
});

test('cooldown hides the alert and reset clears an old warning immediately',()=>{
 const {run,nodes}=gameRuntime();
 run('wave=1;spawnWave();sync()');
 assert.equal(nodes['sector-event'].hidden,true);
 run('sectorEvent.phase="warning";sectorEvent.target={x:0,z:-11};sync()');
 assert.equal(nodes['sector-event'].hidden,false);
 nodes.restart.onclick();
 assert.equal(nodes['sector-event'].hidden,true);
});

test('the garden field slows player and enemy movement without trapping either',()=>{
 const base=gameRuntime(),field=gameRuntime();
 const setup="player={x:0,z:-10,yaw:0,pitch:0};enemies=[{...enemyStats('grunt',2),x:2,z:-7,hp:100,maxHp:100,cool:9999,speed:3,phase:0}];combatHolds.holdKey('KeyW')";
 base.run(setup);
 field.run(setup+";sectorEvent=createSectorEvent('garden',2,player);sectorEvent.phase='active';sectorEvent.target={x:0,z:-10}");
 const basePlayer=base.run('({x:player.x,z:player.z})'),baseEnemy=base.run('({x:enemies[0].x,z:enemies[0].z})');
 base.run('update(.1)');field.run('update(.1)');
 const playerBaseTravel=Math.hypot(base.run('player.x')-basePlayer.x,base.run('player.z')-basePlayer.z);
 const playerFieldTravel=Math.hypot(field.run('player.x'),field.run('player.z')+10);
 const enemyBaseTravel=Math.hypot(base.run('enemies[0].x')-baseEnemy.x,base.run('enemies[0].z')-baseEnemy.z);
 const enemyFieldTravel=Math.hypot(field.run('enemies[0].x')-baseEnemy.x,field.run('enemies[0].z')-baseEnemy.z);
 assert.ok(playerFieldTravel<playerBaseTravel);
 assert.ok(enemyFieldTravel<enemyBaseTravel);
 assert.ok(field.run('player.z')>-10);
});

test('the rift field pulls the player and enemies toward its center',()=>{
 const {run}=gameRuntime();
 run("player={x:0,z:-5,yaw:0,pitch:0};enemies=[{...enemyStats('grunt',2),x:3,z:-8,hp:100,maxHp:100,cool:9999,speed:0,phase:0}];sectorEvent=createSectorEvent('rift',2,player);sectorEvent.phase='active';sectorEvent.target={x:0,z:-8};const beforePlayer=Math.hypot(player.x,player.z+8),beforeEnemy=Math.hypot(enemies[0].x,enemies[0].z+8);update(.1)");
 assert.ok(run('Math.hypot(player.x,player.z+8)')<run('beforePlayer'));
 assert.ok(run('Math.hypot(enemies[0].x,enemies[0].z+8)')<run('beforeEnemy'));
});

test('a player who leaves the rail during the final simulation step avoids its impact',()=>{
 const {run}=gameRuntime();
 run("enemies=[];player={x:0,z:-11,yaw:0,pitch:0};sectorEvent=createSectorEvent('dock',2);sectorEvent.phase='warning';sectorEvent.target={x:0,z:-12.1};sectorEvent.remaining=.1;combatHolds.holdKey('KeyW');update(.1)");
 assert.ok(run('player.z')>-10.6);
 assert.equal(run('hp'),100);
});

test('environment impacts check phase protection at contact time including the dodge expiry boundary',()=>{
 for(const [phaseTime,expectedHp] of [[.05,77],[.1,77],[.15,100]]){
  const {run}=gameRuntime();
  run(`enemies=[];player={x:0,z:-11,yaw:0,pitch:0};sectorEvent=createSectorEvent('reactor',2);sectorEvent.phase='warning';sectorEvent.target={x:0,z:-11};sectorEvent.remaining=.1;activateDodge();dodgeState.remaining=${phaseTime};update(.1)`);
  assert.equal(run('hp'),expectedHp,'phase remaining '+phaseTime);
 }
});

test('an active field applies its final portion before its expiration and never after death',()=>{
 const {run}=gameRuntime();
 run("enemies=[];player={x:0,z:-5,yaw:0,pitch:0};sectorEvent=createSectorEvent('rift',2);sectorEvent.phase='active';sectorEvent.target={x:0,z:-8};sectorEvent.remaining=.1;update(.1)");
 assert.ok(Math.abs(run('player.z')+5.25)<1e-8);
 assert.equal(run('sectorEvent.phase'),'cooldown');
 run("sectorEvent=createSectorEvent('reactor',2);sectorEvent.phase='warning';sectorEvent.target={x:0,z:-5};sectorEvent.remaining=.1;hp=1;bolts=[{x:0,z:-4,y:1.5,vx:0,vz:-10,life:3,damage:20}];update(.2)");
 assert.equal(run('state'),'dead');
 assert.equal(run('sectorEvent.phase'),'warning');
});

test('an environmental kill uses real kill accounting once without weapon lifesteal',()=>{
 const {run}=gameRuntime();
 run("hp=50;stats.leech=1;stats.killheal=3;player={x:10,z:-11,yaw:0,pitch:0};enemies=[{...enemyStats('grunt',2),x:0,z:-8,hp:10,maxHp:100,speed:0,cool:9999}];sectorEvent=createSectorEvent('reactor',2);sectorEvent.phase='warning';sectorEvent.target={x:0,z:-8};sectorEvent.remaining=.1;update(.1)");
 assert.equal(run('hp'),53);
 assert.equal(run('kills'),1);
 assert.equal(run('report.damage'),10);
 assert.equal(run('report.kills.grunt'),1);
 assert.equal(run('state'),'upgrade');
});

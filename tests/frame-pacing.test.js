import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function quietRun(){
 const runtime=gameRuntime();
 runtime.run('capacitors=[];huntContract=null;tacticalEvent=null;enemies.forEach(e=>e.cool=999)');
 return runtime;
}

test('movement and cooldowns keep real time at 15, 20, 30 and 60 FPS',()=>{
 for(const fps of [15,20,30,60]){
  const {run}=quietRun();
  run('combatHolds.holdKey("KeyW");skillCD=5');
  for(let i=1;i<=fps*1.2;i++)run(`frame(${i*1000/fps})`);
  assert.ok(Math.abs(run('gameTime')-1.2)<1e-8,fps+' clock '+run('gameTime'));
  assert.ok(Math.abs(run('player.z')+5)<1e-8,fps+' travel '+run('player.z'));
  assert.ok(Math.abs(run('skillCD')-3.8)<1e-8,fps+' cooldown');
 }
});

test('held fire has the same real-time cadence across supported frame rates',()=>{
 for(const fps of [15,20,30,60]){
  const {run}=quietRun();
  run('combatHolds.setMouseFire(true);enemies=[{...enemyStats("grunt",1),x:20,z:40,hp:100000,maxHp:100000,cool:999,phase:0,flash:0}]');
  for(let i=1;i<=fps*1.2;i++)run(`frame(${i*1000/fps})`);
  assert.equal(run('ammo'),21,fps+' fire cadence');
 }
});

test('a long render stall is bounded and the next normal frame resumes cleanly',()=>{
 const {run}=quietRun();run('combatHolds.holdKey("KeyW");frame(2000)');
 assert.ok(Math.abs(run('gameTime')-.1)<1e-8);
 assert.ok(Math.abs(run('player.z')+10.5)<1e-8);
 run('frame(2020)');
 assert.ok(Math.abs(run('gameTime')-.12)<1e-8);
});

test('sprint into cover at low FPS stays outside it while simulation time advances',()=>{
 const {run}=quietRun();
 run('player={x:-8,z:0,yaw:0,pitch:0};stats.speed=3;combatHolds.holdKey("KeyW");combatHolds.holdKey("ShiftLeft")');
 for(let i=1;i<=20;i++)run(`frame(${i*50})`);
 assert.ok(run('player.z')<=1.1+1e-8);
 assert.equal(run('blocked(player.x,player.z,covers)'),false);
 assert.ok(Math.abs(run('gameTime')-1)<1e-8);
});

test('rendered frames freeze combat while paused and discard hidden-tab elapsed time',()=>{
 const {run,events}=quietRun();run('skillCD=4;pause();frame(1000);frame(2000)');
 assert.equal(run('gameTime'),0);assert.equal(run('skillCD'),4);
 run('performance.now=()=>2000;resume();frame(2020)');
 assert.ok(Math.abs(run('gameTime')-.02)<1e-8);
 events.blur();run('frame(8000)');
 assert.equal(run('state'),'paused');
 assert.ok(Math.abs(run('skillCD')-3.98)<1e-8);
});

for(const [name,leave,enter] of [
 ['resume','pause()','resume()'],
 ['close details','openDetails()','closeDetails()'],
 ['choose an upgrade','buffRandom=()=>.15;showUpgrades()','$("buff-options").children[0].onclick()'],
 ['redeploy','pause(true)','start()']
])test(name+' counts only time after returning when no paused RAF runs',()=>{
 const {run}=quietRun();run('buffRandom=()=>.15');
 run('frame(0);'+leave);
 run('performance.now=()=>8000;'+enter);
 run('capacitors=[];huntContract=null;tacticalEvent=null;enemies.forEach(e=>e.cool=999);skillCD=4;combatHolds.holdKey("KeyW");frame(8020)');
 assert.ok(Math.abs(run('gameTime')-.02)<1e-8,name+' clock '+run('gameTime'));
 assert.ok(Math.abs(run('skillCD')-3.98)<1e-8,name+' cooldown');
 assert.ok(Math.abs(run('player.z')+10.9)<1e-8,name+' travel');
 run('frame(8040)');
 assert.ok(Math.abs(run('gameTime')-.04)<1e-8,name+' next frame');
});

test('hidden details returns to pause before restarting the combat clock',()=>{
 const {run,events}=quietRun();
 run('frame(0);skillCD=4;openDetails()');events.blur();
 run('performance.now=()=>8000;closeDetails();frame(8020)');
 assert.equal(run('state'),'paused');
 assert.equal(run('gameTime'),0);assert.equal(run('skillCD'),4);
 run('performance.now=()=>9000;resume();frame(9020)');
 assert.ok(Math.abs(run('gameTime')-.02)<1e-8);
 assert.ok(Math.abs(run('skillCD')-3.98)<1e-8);
});

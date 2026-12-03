import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function prepareThreeGrunts(){
 const runtime=gameRuntime();
 runtime.run(`covers=[];capacitors=[];tacticalEvent=null;huntContract=null;player={x:0,z:-11,yaw:0,pitch:0};
 enemies=[-4,0,4].map(x=>({...enemyStats('grunt',1),x,z:-5,hp:60,maxHp:60,cool:0,speed:0,phase:0,flash:0}))`);
 return runtime;
}

test('regular enemies wait when two attack warnings are already active, then use a freed slot',()=>{
 const {run}=prepareThreeGrunts();
 run('update(.01)');
 assert.equal(run('enemies.filter(e=>e.attack).length'),2);
 assert.equal(run('Boolean(enemies[2].attack)'),false);
 run('enemies[0].attack.remaining=.005;update(.01)');
 assert.ok(run('enemies[2].attack'),'the waiting grunt starts as soon as a warning resolves');
 assert.equal(run('enemies.filter(e=>e.attack).length'),2);
});

test('a boss can begin its signature warning while regular warnings occupy both slots',()=>{
 const {run}=prepareThreeGrunts();
 run(`enemies.push({...enemyStats('boss',5),x:8,z:-5,hp:1100,maxHp:1100,cool:0,speed:0,phase:0,flash:0,attackIndex:0});update(.01)`);
 assert.equal(run('enemies.filter(e=>e.attack).length'),3);
 assert.equal(run('enemies[3].attack.kind'),'ring');
});

test('regular warning slots rotate through the eligible enemies instead of favoring list order',()=>{
 const {run}=prepareThreeGrunts();
 run('update(.01)');
 run('enemies.forEach(e=>{e.attack=null;e.cool=0});update(.01)');
 assert.equal(run('Boolean(enemies[0].attack)'),false);
 assert.equal(run('Boolean(enemies[1].attack)'),true);
 assert.equal(run('Boolean(enemies[2].attack)'),true);
});

test('a live sector warning reserves one of the two regular attack slots',()=>{
 const {run}=prepareThreeGrunts();
 run("sectorEvent={kind:'burst',phase:'warning',remaining:1.2,target:{x:0,z:-8}};updateStep(.01)");
 assert.equal(run('enemies.filter(e=>e.attack).length'),1);
});

test('a sector warning due in this simulation step reserves a slot before it appears',()=>{
 const {run}=prepareThreeGrunts();
 run("sectorEvent={kind:'burst',phase:'cooldown',remaining:.005,target:null};updateStep(.01);updateSectorEvent(.01)");
 assert.equal(run("sectorEvent.phase"),'warning');
 assert.equal(run('enemies.filter(e=>e.attack).length'),1);
});

test('a live Rift warning reserves one of the two regular attack slots',()=>{
 const {run}=prepareThreeGrunts();
 run('riftWarnings=[createRiftWarning(player)];updateStep(.01)');
 assert.equal(run('enemies.filter(e=>e.attack).length'),1);
});

test('a boss keeps its signature attack while an environmental warning is active',()=>{
 const {run}=prepareThreeGrunts();
 run("sectorEvent={kind:'burst',phase:'warning',remaining:1.2,target:{x:0,z:-8}};enemies.push({...enemyStats('boss',5),x:8,z:-5,hp:1100,maxHp:1100,cool:0,speed:0,phase:0,flash:0,attackIndex:0});updateStep(.01)");
 assert.equal(run('enemies.filter(e=>e.attack).length'),2);
 assert.equal(run('enemies[3].attack.kind'),'ring');
});

test('overlapping environmental warnings hold ready enemies until a slot opens without restarting their cooldown',()=>{
 const {run}=prepareThreeGrunts();
 run("sectorEvent=createSectorEvent('reactor',2);sectorEvent.phase='warning';sectorEvent.target={x:0,z:-8};riftWarnings=[createRiftWarning(player)];update(.01)");
 assert.equal(run('enemies.filter(e=>e.attack).length'),0);
 assert.ok(run('enemies.every(e=>e.cool<=0)'), 'waiting enemies remain ready');
 run("riftWarnings=[];update(.01)");
 assert.equal(run('enemies.filter(e=>e.attack).length'),1);
 run("sectorEvent.phase='active';update(.01)");
 assert.equal(run('enemies.filter(e=>e.attack).length'),2);
});

test('new environmental warnings never cancel attacks already winding up',()=>{
 const {run}=prepareThreeGrunts();
 run('update(.01);const started=enemies.filter(e=>e.attack).map(e=>e.attack);sectorEvent=createSectorEvent("reactor",2);sectorEvent.phase="warning";sectorEvent.target={x:0,z:-8};riftWarnings=[createRiftWarning(player)];update(.01)');
 assert.equal(run('enemies.filter(e=>e.attack).length'),2);
 assert.equal(run('started.every(attack=>enemies.some(e=>e.attack===attack))'),true);
 assert.ok(run('started.every(attack=>attack.remaining<attack.windup)'));
});

test('active environmental effects and distant cooldowns leave both regular warning slots available',()=>{
 for(const phase of ['active','cooldown']){
  const {run}=prepareThreeGrunts();
  run(`sectorEvent=createSectorEvent('reactor',2);sectorEvent.phase='${phase}';sectorEvent.target={x:0,z:20};sectorEvent.remaining=3;update(.01)`);
  assert.equal(run('enemies.filter(e=>e.attack).length'),2,phase);
 }
});

test('warning coordination works for both roles across all six sectors and freezes when paused',()=>{
 for(const role of ['rifle','blade'])for(const sector of ['dock','reactor','rift','ice','garden','ruins']){
  const {run,nodes}=prepareThreeGrunts();
  run(`role='${role}';sectorEvent=createSectorEvent('${sector}',2);sectorEvent.phase='warning';sectorEvent.target={x:0,z:20};update(.01)`);
  assert.equal(run('enemies.filter(e=>e.attack).length'),1,`${role}/${sector}`);
  const remaining=run('sectorEvent.remaining'),attackRemaining=run('enemies.find(e=>e.attack).attack.remaining');
  nodes.pauseButton.onclick();run('advanceFrame(1)');
  assert.equal(run('sectorEvent.remaining'),remaining);
  assert.equal(run('enemies.find(e=>e.attack).attack.remaining'),attackRemaining);
 }
});

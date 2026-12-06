import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

const pointer=(pointerId,target)=>({pointerId,target,preventDefault(){}});
const down=(events,code)=>events.keydown({code,repeat:false,preventDefault(){}});
function setup(){
 const game=gameRuntime();game.run('enemies=[];capacitors=[];tacticalEvent=null');
 return {...game,forward:game.keyButtons.find(b=>b.dataset.key==='KeyW')};
}

test('releasing a keyboard key preserves a held touch direction',()=>{
 const {run,events,forward}=setup();
 forward.onpointerdown(pointer(1,forward));down(events,'KeyW');events.keyup({code:'KeyW'});
 run('advanceFrame(.1)');assert.ok(Math.abs(run('player.z')+10.5)<1e-9);
 forward.onpointerup(pointer(1,forward));run('advanceFrame(.1)');
 assert.ok(Math.abs(run('player.z')+10.5)<1e-9);
});

test('releasing canceling or losing touch preserves a held keyboard direction',()=>{
 for(const release of ['onpointerup','onpointercancel','onlostpointercapture']){
  const {run,events,forward}=setup();down(events,'KeyW');
  forward.onpointerdown(pointer(1,forward));forward[release](pointer(1,forward));
  run('advanceFrame(.1)');assert.ok(Math.abs(run('player.z')+10.5)<1e-9,release);
  events.keyup({code:'KeyW'});run('advanceFrame(.1)');
  assert.ok(Math.abs(run('player.z')+10.5)<1e-9,release+' final release');
 }
});

test('touch sprint survives keyboard Shift release and ends with its own finger',()=>{
 const {run,events,keyButtons}=setup(),sprint=keyButtons.find(b=>b.dataset.key==='ShiftLeft');
 down(events,'KeyW');sprint.onpointerdown(pointer(1,sprint));down(events,'ShiftLeft');events.keyup({code:'ShiftLeft'});
 run('advanceFrame(.1)');assert.ok(Math.abs(run('player.z')+10.2)<1e-9);
 sprint.onpointerup(pointer(1,sprint));run('advanceFrame(.1)');
 assert.ok(Math.abs(run('player.z')+9.7)<1e-9);
});

test('touch attacks survive mouse release or leaving the canvas',()=>{
 for(const release of ['mouseup','canvas:mouseleave']){
  const {run,events,nodes}=setup(),b=nodes.touchFire;b.onpointerdown(pointer(1,b));
  events[release]({button:0});run('advanceFrame(.2)');assert.equal(run('ammo'),28,release);
  b.onpointerup(pointer(1,b));run('advanceFrame(.2)');assert.equal(run('ammo'),28,release+' final release');
 }
});

test('mouse attack survives touch release cancellation or capture loss',()=>{
 for(const release of ['onpointerup','onpointercancel','onlostpointercapture']){
  const {run,events,nodes}=setup(),b=nodes.touchFire;
  events['canvas:mousedown']({button:0});b.onpointerdown(pointer(1,b));b[release](pointer(1,b));
  run('advanceFrame(.2)');assert.equal(run('ammo'),28,release);
  events.mouseup({button:0});run('advanceFrame(.2)');assert.equal(run('ammo'),28,release+' final release');
 }
});

test('interruptions clear all keyboard mouse and touch sources before resuming',()=>{
 for(const transition of ['pause();resume()','openDetails();closeDetails()','showUpgrades();$("buff-options").children[0].onclick()','start()','pause(true);start()','$("home").onclick();start()']){
  const {run,events,nodes,forward}=setup(),b=nodes.touchFire;
  down(events,'KeyW');forward.onpointerdown(pointer(1,forward));
  events['canvas:mousedown']({button:0});b.onpointerdown(pointer(2,b));run(transition);
  run('enemies=[];capacitors=[];tacticalEvent=null');
  const z=run('player.z'),ammo=run('ammo');run('advanceFrame(.2)');
  assert.equal(run('player.z'),z,transition);assert.equal(run('ammo'),ammo,transition);
  forward.onpointerdown(pointer(3,forward));b.onpointerdown(pointer(4,b));
  events.keyup({code:'KeyW'});events.mouseup({button:0});run('advanceFrame(.2)');
  assert.ok(run('player.z')>z,transition+' new touch movement');
  assert.ok(run('ammo')<ammo,transition+' new touch attack');
 }
});

test('native form keyup cannot cancel a held touch key',()=>{
 const {run,events,forward}=setup();forward.onpointerdown(pointer(1,forward));
 events.keyup({code:'KeyW',target:{matches:()=>true}});run('advanceFrame(.1)');
 assert.ok(Math.abs(run('player.z')+10.5)<1e-9);
});

const transitions=[
 ['pause/resume',({nodes})=>{nodes.pauseButton.click();nodes.resume.click()}],
 ['details/close',({events})=>{down(events,'Tab');down(events,'Tab')}],
 ['upgrade/card',({run,nodes})=>{run('showUpgrades()');nodes['buff-options'].children[0].click()}],
 ['restart',({nodes})=>nodes.restart.click()],
 ['death/redeploy',({run,nodes})=>{run('takeDamage(1000)');assert.equal(run('state'),'dead');nodes.restart.click()}],
 ['home/start',({nodes})=>{nodes.home.click();nodes.start.click()}],
];
for(const role of ['rifle','blade'])for(const [name,transition] of transitions){
 test(`${role} ${name} clears mixed holds and ignores old releases after reacquisition`,()=>{
  const game=setup(),{run,events,nodes,forward}=game,fire=nodes.touchFire;
  run(`selectedRole='${role}';start();enemies=[];capacitors=[];tacticalEvent=null;stats.dodge=0`);
  down(events,'KeyW');forward.onpointerdown(pointer(11,forward));
  events['canvas:mousedown']({button:0});fire.onpointerdown(pointer(12,fire));
  assert.equal(run('combatHolds.keys.KeyW'),true);assert.equal(run('combatHolds.shooting'),true);
  transition(game);assert.equal(run('state'),'playing');
  run('enemies=[];capacitors=[];tacticalEvent=null');
  const metric=role==='rifle'?'ammo':'comboStage',before=run(metric),z=run('player.z');
  run('advanceFrame(.6)');
  assert.equal(run('player.z'),z);assert.equal(run(metric),before);
  assert.equal(!!run('combatHolds.keys.KeyW'),false);assert.equal(run('combatHolds.shooting'),false);
  forward.onpointerdown(pointer(21,forward));fire.onpointerdown(pointer(22,fire));
  assert.equal(run(metric),role==='rifle'?before-1:(before+1)%3);
  forward.onpointerup(pointer(11,forward));fire.onpointercancel(pointer(12,fire));
  forward.onlostpointercapture(pointer(11,forward));fire.onlostpointercapture(pointer(12,fire));
  events.keyup({code:'KeyW'});events.mouseup({button:0});
  run('advanceFrame(.1)');
  assert.ok(Math.abs(run('player.z')-z-.5)<1e-9);
  assert.equal(run('combatHolds.shooting'),true);
  forward.onpointerup(pointer(21,forward));fire.onpointerup(pointer(22,fire));
  const stopped=run(metric),stoppedZ=run('player.z');run('advanceFrame(.6)');
  assert.equal(run('player.z'),stoppedZ);assert.equal(run(metric),stopped);
 });
}

for(const role of ['rifle','blade'])for(const source of ['mouse','touch']){
 test(`${role} ${source} performs one immediate attack and preserves continuous cadence`,()=>{
  const {run,events,nodes}=setup();
  run(`selectedRole='${role}';start();enemies=[];capacitors=[];tacticalEvent=null`);
  if(source==='mouse')events['canvas:mousedown']({button:0});
  else nodes.touchFire.onpointerdown(pointer(1,nodes.touchFire));
  assert.equal(run('ammo'),role==='rifle'?29:30);
  assert.equal(run('comboStage'),role==='blade'?0:-1);
  assert.ok(Math.abs(run('shotCD')-(role==='rifle'?.14:.42))<1e-9);
  run('advanceFrame(.28)');
  assert.equal(run('ammo'),role==='rifle'?27:30);assert.equal(run('comboStage'),role==='blade'?0:-1);
  run('advanceFrame(.14)');
  assert.equal(run('ammo'),role==='rifle'?26:30);assert.equal(run('comboStage'),role==='blade'?1:-1);
  if(source==='mouse')events.mouseup({button:0});
  else nodes.touchFire.onpointerup(pointer(1,nodes.touchFire));
  const ammo=run('ammo'),combo=run('comboStage');run('advanceFrame(.6)');
  assert.equal(run('ammo'),ammo);assert.equal(run('comboStage'),combo);
 });
}

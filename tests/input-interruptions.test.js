import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

const finger=(identifier,clientX,clientY=100)=>({identifier,clientX,clientY});
const touch=(events,type,...changedTouches)=>events['canvas:'+type]?.({changedTouches,preventDefault(){}});
const key=(events,repeat)=>events.keydown({code:'Escape',repeat,preventDefault(){}});
const nearEdge=nodes=>({movementX:0,movementY:0,clientX:1279,clientY:360,target:nodes.world});

test('holding Escape cannot repeatedly resume or reopen the pause overlay',()=>{
 const {run,events}=gameRuntime();
 key(events,false);assert.equal(run('state'),'paused');
 for(let i=0;i<5;i++)key(events,true);
 assert.equal(run('state'),'paused');
 key(events,false);assert.equal(run('state'),'playing');
 key(events,true);assert.equal(run('state'),'playing');
 run('openDetails()');key(events,true);assert.equal(run('state'),'details');
 key(events,false);assert.equal(run('state'),'playing');
});

test('leaving the canvas releases edge turning without changing the centered reticle',()=>{
 const {run,events,nodes}=gameRuntime();
 events.mousemove({movementX:0,movementY:0,clientX:1279,clientY:360,target:nodes.world});
 events['canvas:mouseleave']();run('advanceFrame(1/60)');
 assert.equal(run('player.yaw'),0);
 assert.equal(run('aim.x'),.5);assert.equal(run('aim.y'),.5);
 events.mousemove({movementX:10,movementY:0,clientX:600,clientY:360,target:nodes.world});
 assert.ok(Math.abs(run('player.yaw')-.024)<1e-9,'normal mouse look still works');
});

test('a second finger on the canvas cannot steal the active look gesture',()=>{
 const {run,events}=gameRuntime();
 touch(events,'touchstart',finger(1,100));touch(events,'touchstart',finger(2,200));
 touch(events,'touchmove',finger(2,250));assert.equal(run('player.yaw'),0);
 touch(events,'touchmove',finger(1,110));
 assert.ok(Math.abs(run('player.yaw')-.06)<1e-9);
});

test('canvas touch start is passive and touch move can prevent scrolling',()=>{
 const {canvasListenerOptions}=gameRuntime();
 assert.equal(canvasListenerOptions.touchstart.passive,true);
 assert.equal(canvasListenerOptions.touchmove.passive,false);
});

test('releasing a different finger preserves the active look gesture',()=>{
 const {run,events}=gameRuntime();
 touch(events,'touchstart',finger(1,100));touch(events,'touchend',finger(2,200));
 touch(events,'touchmove',finger(1,110));
 assert.ok(Math.abs(run('player.yaw')-.06)<1e-9);
});

test('canceling the look finger releases it and a fresh gesture starts from its own position',()=>{
 const {run,events}=gameRuntime();
 touch(events,'touchstart',finger(1,100));touch(events,'touchcancel',finger(1,100));
 touch(events,'touchmove',finger(1,200));assert.equal(run('player.yaw'),0);
 touch(events,'touchstart',finger(3,300));touch(events,'touchmove',finger(3,310));
 assert.ok(Math.abs(run('player.yaw')-.06)<1e-9);
});

test('canceling a different finger does not cancel the active look gesture',()=>{
 const {run,events}=gameRuntime();
 touch(events,'touchstart',finger(1,100));touch(events,'touchcancel',finger(2,200));
 touch(events,'touchmove',finger(1,110));
 assert.ok(Math.abs(run('player.yaw')-.06)<1e-9);
});

test('pause details upgrades death redeploy and home discard look gestures from the previous state',()=>{
 for(const role of ['rifle','blade'])for(const transition of [
  'pause();resume()',
  'openDetails();closeDetails()',
  'showUpgrades();$("buff-options").children[0].onclick()',
  'pause(true);start()',
  'start()',
  'pause();$("home").onclick();start()'
 ]){
  const {run,events}=gameRuntime();run(`selectedRole='${role}';start()`);
  touch(events,'touchstart',finger(1,100));run(transition);
  const before=run('player.yaw');
  touch(events,'touchmove',finger(1,200));assert.equal(run('player.yaw'),before,role+' '+transition);
  touch(events,'touchstart',finger(2,300));touch(events,'touchmove',finger(2,310));
  assert.ok(Math.abs(run('player.yaw')-before-.06)<1e-9,role+' fresh gesture '+transition);
 }
});

test('movement pressed on a noncombat screen cannot survive a later blur and resume',()=>{
 for(const screen of ['pause()','openDetails()','showUpgrades()']){
  const {run,events}=gameRuntime();run(screen);
  events.keydown({code:'KeyW',repeat:false,preventDefault(){}});
  events.blur();
  if(run('state')==='details')run('closeDetails()');
  if(run('state')==='upgrade')run('$("buff-options").children[0].onclick()');
  else run('resume()');
  run('capacitors=[];tacticalEvent=null;huntContract=null;enemies.forEach(e=>e.cool=999)');
  const before=run('player.z');run('advanceFrame(.1)');
  assert.equal(run('player.z'),before,screen);
 }
});

test('fresh look events update the new player after redeployment',()=>{
 const {run,events,nodes}=gameRuntime();
 events.mousemove({...nearEdge(nodes),movementX:100,movementY:50});
 run('const previousLookPlayer=player;start()');
 assert.equal(run('player.yaw'),0);
 assert.equal(run('player.pitch'),0);
 run('aim={x:.3,y:.7}');
 touch(events,'touchstart',finger(1,100));
 touch(events,'touchmove',finger(1,110,105));
 assert.ok(Math.abs(run('player.yaw')-.06)<1e-9);
 assert.ok(Math.abs(run('player.pitch')+.02)<1e-9);
 assert.equal(run('aim.x'),.3);
 assert.equal(run('aim.y'),.7);
 events.mousemove(nearEdge(nodes));
 assert.equal(run('aim.x'),.5);
 assert.equal(run('aim.y'),.5);
 events.mousemove({...nearEdge(nodes),movementX:20,movementY:-20});
 assert.ok(Math.abs(run('player.yaw')-.108)<1e-9);
 assert.ok(Math.abs(run('player.pitch')-.02)<1e-9);
 assert.ok(Math.abs(run('previousLookPlayer.yaw')-.24)<1e-9);
 assert.ok(Math.abs(run('previousLookPlayer.pitch')+.1)<1e-9);
});

for(const trigger of ['blur','visibilitychange']){
 test(`${trigger} interrupts both edge turning and the active look gesture`,()=>{
  const {run,events,nodes}=gameRuntime();
  events.mousemove(nearEdge(nodes));
  touch(events,'touchstart',finger(1,100));
  assert.ok(run('lookStep(.1).yaw')>0);
  if(trigger==='blur')events.blur();
  else {
   run('document.hidden=true');
   events['document:visibilitychange']();
  }
  assert.equal(run('state'),'paused');
  assert.equal(run('lookStep(.1).yaw'),0);
  nodes.resume.click();
  touch(events,'touchmove',finger(1,150));
  assert.equal(run('player.yaw'),0);
  touch(events,'touchstart',finger(2,200));
  touch(events,'touchmove',finger(2,210));
  assert.ok(Math.abs(run('player.yaw')-.06)<1e-9);
 });
}

test('a coarse canvas press clears edge turning while preserving the active look gesture',()=>{
 const {run,events,nodes}=gameRuntime(undefined,null,{coarse:true});
 let lockRequests=0;
 nodes.world.requestPointerLock=()=>{lockRequests++};
 events.mousemove(nearEdge(nodes));
 touch(events,'touchstart',finger(1,100));
 assert.ok(run('lookStep(.1).yaw')>0);
 events['canvas:mousedown']({button:0,target:nodes.world});
 events.mouseup({button:0});
 assert.equal(lockRequests,0);
 run('advanceFrame(1/60)');
 assert.equal(run('player.yaw'),0);
 touch(events,'touchmove',finger(1,110));
 assert.ok(Math.abs(run('player.yaw')-.06)<1e-9);
});

test('a rejected pause clears the edge before its guard and keeps the look gesture',()=>{
 const {run,events,nodes}=gameRuntime();
 events.mousemove(nearEdge(nodes));
 touch(events,'touchstart',finger(1,100));
 // Reach the pause guard with pending input, without a transition that clears it first.
 run("state='paused'");
 assert.ok(run('lookStep(.1).yaw')>0);
 nodes.pauseButton.click();
 assert.equal(run('state'),'paused');
 assert.equal(run('lookStep(.1).yaw'),0);
 nodes.resume.click();
 touch(events,'touchmove',finger(1,110));
 assert.ok(Math.abs(run('player.yaw')-.06)<1e-9);
});

for(const role of ['rifle','blade'])for(const trigger of ['blur','hidden']){
 test(`${role} ${trigger} clears every held combat source before resume`,()=>{
  const {run,events,nodes,keyButtons}=gameRuntime(),forward=keyButtons.find(b=>b.dataset.key==='KeyW'),fire=nodes.touchFire;
  run(`selectedRole='${role}';start();enemies=[];capacitors=[];tacticalEvent=null`);
  events.keydown({code:'KeyW',repeat:false,preventDefault(){}});
  forward.onpointerdown({pointerId:1,preventDefault(){}});
  events['canvas:mousedown']({button:0});
  fire.onpointerdown({pointerId:2,preventDefault(){}});
  if(trigger==='blur')events.blur();
  else {run('document.hidden=true');events['document:visibilitychange']()}
  assert.equal(run('state'),'paused');nodes.resume.click();
  const z=run('player.z'),metric=role==='rifle'?'ammo':'comboStage',before=run(metric);
  run('advanceFrame(.6)');assert.equal(run('player.z'),z);assert.equal(run(metric),before);
  forward.onpointerdown({pointerId:3,preventDefault(){}});
  fire.onpointerdown({pointerId:4,preventDefault(){}});
  events.keyup({code:'KeyW'});events.mouseup({button:0});
  forward.onpointercancel({pointerId:1});fire.onlostpointercapture({pointerId:2});
  run('advanceFrame(.1)');
  assert.ok(Math.abs(run('player.z')-z-.5)<1e-9);
  assert.equal(run('combatHolds.shooting'),true);
  assert.equal(run(metric),role==='rifle'?before-1:(before+1)%3);
 });
}

test('registered keyboard actions cannot acquire holds after opening details pause or selecting an upgrade',()=>{
 const {run,events,nodes}=gameRuntime();
 const press=code=>events.keydown({code,repeat:false,preventDefault(){}});
 press('KeyW');press('Tab');assert.equal(run('state'),'details');
 assert.equal(Object.values(run('combatHolds.keys')).some(Boolean),false);
 press('Tab');press('KeyW');press('Escape');assert.equal(run('state'),'paused');
 assert.equal(Object.values(run('combatHolds.keys')).some(Boolean),false);
 nodes.resume.click();run('showUpgrades()');press('Digit1');
 assert.equal(run('state'),'playing');assert.equal(!!run('combatHolds.keys.Digit1'),false);
 assert.equal(Object.values(run('combatHolds.keys')).some(Boolean),false);
});

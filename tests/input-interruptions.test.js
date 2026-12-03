import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

const finger=(identifier,clientX,clientY=100)=>({identifier,clientX,clientY});
const touch=(events,type,...changedTouches)=>events['canvas:'+type]?.({changedTouches,preventDefault(){}});
const key=(events,repeat)=>events.keydown({code:'Escape',repeat,preventDefault(){}});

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

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

const pointer=(pointerId,target)=>({pointerId,target,preventDefault(){}});
function controls(role='rifle'){
 const game=gameRuntime();
 game.run(`selectedRole='${role}';start();enemies=[];capacitors=[];tacticalEvent=null`);
 return {...game,button:key=>game.keyButtons.find(b=>b.dataset.key===key)};
}

test('losing capture of a movement or sprint button releases its held input',()=>{
 for(const key of ['KeyW','KeyA','KeyS','KeyD','ShiftLeft']){
  const {run,button}=controls(),b=button(key);
  b.onpointerdown(pointer(1,b));
  assert.equal(run(`keys.${key}`),true,key+' held');
  b.onlostpointercapture?.(pointer(1,b));
  assert.equal(!!run(`keys.${key}`),false,key+' released');
  const before=run('JSON.stringify(player)');run('advanceFrame(.1)');
  assert.equal(run('JSON.stringify(player)'),before,key+' no residual motion');
 }
});

test('unrelated pointer release cancel or capture loss cannot stop held movement',()=>{
 for(const release of ['onpointerup','onpointercancel','onlostpointercapture']){
  const {run,button}=controls(),b=button('KeyW');
  b.onpointerdown(pointer(1,b));b[release]?.(pointer(2,b));
  run('advanceFrame(.1)');
  assert.ok(Math.abs(run('player.z')+10.5)<1e-9,release);
  b.onpointerup(pointer(1,b));run('advanceFrame(.1)');
  assert.ok(Math.abs(run('player.z')+10.5)<1e-9,release+' owner release');
 }
});

test('a second pointer on the same movement button cannot replace its owner',()=>{
 const {run,button}=controls(),b=button('KeyW');
 b.onpointerdown(pointer(1,b));b.onpointerdown(pointer(2,b));
 b.onpointerup(pointer(1,b));run('advanceFrame(.1)');
 assert.equal(run('player.z'),-11);
 b.onpointerdown(pointer(3,b));b.onlostpointercapture?.(pointer(1,b));
 run('advanceFrame(.1)');assert.ok(Math.abs(run('player.z')+10.5)<1e-9);
});

test('movement buttons own separate gestures and canceling one preserves the other',()=>{
 const {run,button}=controls(),forward=button('KeyW'),right=button('KeyD');
 forward.onpointerdown(pointer(1,forward));right.onpointerdown(pointer(2,right));
 forward.onpointercancel(pointer(1,forward));run('advanceFrame(.1)');
 assert.equal(run('player.z'),-11);assert.ok(Math.abs(run('player.x')-.5)<1e-9);
 right.onlostpointercapture?.(pointer(2,right));run('advanceFrame(.1)');
 assert.ok(Math.abs(run('player.x')-.5)<1e-9);
});

test('lost fire capture stops continuous attacks for both roles',()=>{
 for(const role of ['rifle','blade']){
  const {run,nodes}=controls(role),b=nodes.touchFire;
  const metric=role==='rifle'?'ammo':'comboStage';
  b.onpointerdown(pointer(1,b));assert.equal(run(metric),role==='rifle'?29:0);
  b.onlostpointercapture?.(pointer(1,b));run('advanceFrame(.6)');
  assert.equal(run(metric),role==='rifle'?29:0,role);
  b.onpointerdown(pointer(2,b));assert.equal(run(metric),role==='rifle'?28:1,role+' fresh attack');
 }
});

test('other fire touches cannot cancel or replace the original held attack',()=>{
 for(const release of ['onpointerup','onpointercancel','onlostpointercapture']){
  const {run,nodes}=controls(),b=nodes.touchFire;
  b.onpointerdown(pointer(1,b));b.onpointerdown(pointer(2,b));b[release]?.(pointer(2,b));
  const ammo=run('ammo');run('advanceFrame(.2)');
  assert.ok(run('ammo')<ammo,release);
  b.onpointerup(pointer(1,b));const stopped=run('ammo');run('advanceFrame(.2)');
  assert.equal(run('ammo'),stopped,release+' owner release');
 }
});

test('noncombat screens reject held touch buttons even if their old DOM remains reachable',()=>{
 for(const screen of ['pause()','openDetails()','showUpgrades()','pause(true)','$("home").onclick()']){
  const {run,button,nodes}=controls(),b=button('KeyW');run(screen);
  b.onpointerdown(pointer(1,b));nodes.touchFire.onpointerdown(pointer(2,nodes.touchFire));
  assert.equal(!!run('keys.KeyW'),false,screen);assert.equal(run('shooting'),false,screen);
 }
});

test('state interruption resets touch ownership so new controls work and stale releases are harmless',()=>{
 for(const transition of ['pause();resume()','openDetails();closeDetails()','showUpgrades();$("buff-options").children[0].onclick()','start()','pause(true);start()','$("home").onclick();start()']){
  const {run,button,nodes}=controls(),b=button('KeyW'),fire=nodes.touchFire;
  b.onpointerdown(pointer(1,b));fire.onpointerdown(pointer(2,fire));run(transition);
  run('enemies=[];capacitors=[];tacticalEvent=null');
  b.onpointerdown(pointer(3,b));fire.onpointerdown(pointer(4,fire));
  b.onpointerup(pointer(1,b));fire.onpointercancel(pointer(2,fire));
  const z=run('player.z');run('advanceFrame(.1)');
  assert.ok(run('player.z')>z,transition);assert.equal(run('shooting'),true,transition);
  b.onpointerup(pointer(3,b));fire.onpointerup(pointer(4,fire));
  assert.equal(!!run('keys.KeyW'),false,transition);assert.equal(run('shooting'),false,transition);
 }
});

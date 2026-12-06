import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

const target=kind=>({matches:selector=>selector.split(',').includes(kind)});
function key(events,code,kind,options={}){let prevented=false;events.keydown({code,target:target(kind),...options,preventDefault(){prevented=true}});return prevented}

test('range arrows and action keys stay with the focused form control',()=>{
 const {run,events}=gameRuntime();run('pause()');
 assert.equal(key(events,'ArrowRight','input'),false);
 assert.equal(run('!!combatHolds.keys.ArrowRight'),false);
 assert.equal(key(events,'Tab','input'),false);
 assert.equal(run('state'),'paused');
 run('resume()');key(events,'KeyQ','input');
 assert.equal(run('skillCD'),0);
 assert.equal(run('ammo'),30);
});

test('Tab can navigate menu and paused controls without opening build details',()=>{
 const {run,events,nodes}=gameRuntime();
 run('pause()');assert.equal(key(events,'Tab','button'),false);assert.equal(run('state'),'paused');
 nodes.home.onclick();assert.equal(key(events,'Tab','button'),false);assert.equal(run('state'),'menu');
});

test('space on a button retains native activation while world keys keep combat bindings',()=>{
 const {run,events}=gameRuntime();
 assert.equal(key(events,'Space','button'),false);
 assert.equal(run('dodgeState.cooldown'),0);
 assert.equal(key(events,'Space','canvas'),true);
 assert.equal(run('dodgeState.cooldown'),4);
 assert.equal(key(events,'Tab','canvas'),true);assert.equal(run('state'),'details');
});

test('Escape still closes or resumes combat when a settings input owns focus',()=>{
 const {run,events}=gameRuntime();run('pause()');key(events,'Escape','input');
 assert.equal(run('state'),'playing');key(events,'Escape','input');assert.equal(run('state'),'paused');
});

for(const [screen,transition] of [['dead','pause(true)'],['upgrade','showUpgrades()']]){
 for(const shiftKey of [false,true])test(`${screen} keeps ${shiftKey?'Shift+Tab':'Tab'} native without changing the run`,()=>{
  const {run,events}=gameRuntime();run(transition);
  const before=run('JSON.stringify({state,wave,hp,ammo,chosen:stats.chosen,keys:combatHolds.keys,holds:Object.keys(combatHolds.keys).filter(code=>combatHolds.keys[code])})');
  assert.equal(key(events,'Tab','button',{shiftKey}),false);
  assert.equal(run('JSON.stringify({state,wave,hp,ammo,chosen:stats.chosen,keys:combatHolds.keys,holds:Object.keys(combatHolds.keys).filter(code=>combatHolds.keys[code])})'),before);
 });
}

for(const transition of ['pause()','pause(true)','showUpgrades()','openDetails()','$("home").onclick()']){
 test(`${transition} keeps ArrowDown native and records no keyboard hold`,()=>{
  const {run,events}=gameRuntime();run(transition);const before=run('state');
  assert.equal(key(events,'ArrowDown','section'),false);
  assert.equal(run('state'),before);
  assert.equal(run('!!combatHolds.keys["ArrowDown"]'),false);
  assert.equal(run('!!combatHolds.keys.ArrowDown'),false);
 });
}

test('playing still prevents ArrowDown and holds it until release',()=>{
 const {run,events}=gameRuntime();
 assert.equal(key(events,'ArrowDown','canvas'),true);
 assert.equal(run('!!combatHolds.keys["ArrowDown"]'),true);
 assert.equal(run('combatHolds.keys.ArrowDown'),true);
 events.keyup({code:'ArrowDown'});
 assert.equal(run('!!combatHolds.keys["ArrowDown"]'),false);
 assert.equal(run('combatHolds.keys.ArrowDown'),false);
});

test('upgrade digits activate the actual card once and start only the next wave without a digit hold',()=>{
 for(const [code,index] of [['Digit1',0],['Digit2',1],['Digit3',2]]){
  const {run,events,nodes}=gameRuntime();run('showUpgrades()');
  const selected=run(`currentOffers[${index}].id`),wave=run('wave');
  assert.equal(run('stats.chosen.length'),0);
  key(events,code,'section');
  assert.equal(run('state'),'playing');assert.equal(run('wave'),wave+1);
  assert.equal(run('stats.chosen.length'),1);assert.equal(run('stats.chosen[0]'),selected);
  assert.equal(nodes.upgrade.hidden,true);assert.ok(run('enemies.length')>0);
  assert.equal(run(`!!combatHolds.keys['${code}']`),false);
  key(events,code,'section',{repeat:true});
  assert.equal(run('stats.chosen.length'),1);assert.equal(run('wave'),wave+1);
 }
});

test('a missing upgrade card and invalid digit leave the upgrade run unchanged',()=>{
 const {run,events,nodes}=gameRuntime();run('showUpgrades()');nodes['buff-options'].children.pop();
 const wave=run('wave');key(events,'Digit3','section');key(events,'Digit4','section');
 assert.equal(run('state'),'upgrade');assert.equal(run('wave'),wave);
 assert.equal(run('stats.chosen.length'),0);assert.equal(run('Object.values(combatHolds.keys).filter(Boolean).length'),0);
});

test('Escape cannot resume a dead or upgrade run',()=>{
 for(const transition of ['pause(true)','showUpgrades()']){
  const {run,events}=gameRuntime();run(transition);const before=run('state');
  key(events,'Escape','input');key(events,'Escape','input',{repeat:true});
  assert.equal(run('state'),before);assert.equal(run('Object.values(combatHolds.keys).filter(Boolean).length'),0);
 }
});

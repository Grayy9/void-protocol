import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

const target=kind=>({matches:selector=>selector.split(',').includes(kind)});
function key(events,code,kind){let prevented=false;events.keydown({code,target:target(kind),preventDefault(){prevented=true}});return prevented}

test('range arrows and action keys stay with the focused form control',()=>{
 const {run,events}=gameRuntime();run('pause()');
 assert.equal(key(events,'ArrowRight','input'),false);
 assert.equal(run('!!keys.ArrowRight'),false);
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

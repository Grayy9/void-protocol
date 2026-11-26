import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gameRuntime} from './game-runtime.js';

const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');

test('look sensitivity is labeled in the menu and pause dialog',()=>{
 assert.match(html,/<label[^>]*for="look-sensitivity"[^>]*>[^<]*视角灵敏度/);
 assert.match(html,/<input[^>]*id="look-sensitivity"[^>]*type="range"[^>]*min="0\.5"[^>]*max="2"[^>]*step="0\.1"/);
 assert.match(html,/<label[^>]*for="look-sensitivity-pause"[^>]*>[^<]*视角灵敏度/);
 assert.match(html,/<input[^>]*id="look-sensitivity-pause"[^>]*type="range"[^>]*min="0\.5"[^>]*max="2"[^>]*step="0\.1"/);
});

test('mouse and touch look use the same selected sensitivity and preserve centered aim',()=>{
 const{run,events,nodes}=gameRuntime();
 assert.equal(run('lookSensitivity'),1);
 nodes['look-sensitivity'].value='1.5';
 nodes['look-sensitivity'].oninput();
 assert.equal(run('lookSensitivity'),1.5);
 assert.equal(nodes['look-sensitivity-pause'].value,'1.5');

 run('document.pointerLockElement=canvas');
 events.mousemove({target:nodes.world,movementX:100,movementY:50});
 assert.ok(Math.abs(run('player.yaw')-.36)<1e-9);
 assert.ok(Math.abs(run('player.pitch')+.15)<1e-9);
 assert.equal(run('aim.x'),.5);
 assert.equal(run('aim.y'),.5);

 events['canvas:touchstart']({changedTouches:[{identifier:7,clientX:10,clientY:20}]});
 events['canvas:touchmove']({changedTouches:[{identifier:7,clientX:30,clientY:10}],preventDefault(){}});
 assert.ok(Math.abs(run('player.yaw')-.54)<1e-9);
 assert.ok(Math.abs(run('player.pitch')+.09)<1e-9);
});

test('sensitivity persists across runs and stays within supported limits',()=>{
 const storedValues=new Map();
 const first=gameRuntime(storedValues);
 first.nodes['look-sensitivity-pause'].value='2.4';
 first.nodes['look-sensitivity-pause'].oninput();
 assert.equal(first.run('lookSensitivity'),2);
 assert.equal(first.nodes['look-sensitivity'].value,'2.0');
 assert.equal(storedValues.get('void-protocol-look-sensitivity'),'2.0');

 const next=gameRuntime(storedValues);
 assert.equal(next.run('lookSensitivity'),2);
 assert.equal(next.nodes['look-sensitivity-pause'].value,'2.0');
});

test('edge look speed follows the selected sensitivity',()=>{
 const{run,events,nodes}=gameRuntime();
 nodes['look-sensitivity'].value='2';
 nodes['look-sensitivity'].oninput();
 events.mousemove({target:nodes.world,movementX:0,movementY:0,clientX:1260,clientY:360});
 run('update(.1)');
 assert.ok(Math.abs(run('player.yaw')-.21)<1e-9);
});

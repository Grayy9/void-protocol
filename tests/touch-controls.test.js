import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

test('touch sprint follows pointer hold and clears on release or cancellation',()=>{
 const {run,keyButtons}=gameRuntime();
 const sprint=keyButtons.find(button=>button.dataset.key==='ShiftLeft');
 assert.ok(sprint,'touch layout exposes a sprint button');
 let prevented=false;
 sprint.onpointerdown({preventDefault(){prevented=true},pointerId:7});
 assert.equal(prevented,true);
 assert.equal(sprint.capturedPointer,7);
 assert.equal(run('combatHolds.keys.ShiftLeft'),true);
 sprint.onpointerup({pointerId:7});
 assert.equal(run('combatHolds.keys.ShiftLeft'),false);
 sprint.onpointerdown({preventDefault(){},pointerId:8});
 assert.equal(run('combatHolds.keys.ShiftLeft'),true);
 sprint.onpointercancel({pointerId:8});
 assert.equal(run('combatHolds.keys.ShiftLeft'),false);
});

test('touch sprint and direction retain numerical speed and dodge heading across source releases',()=>{
 const {run,events,keyButtons}=gameRuntime();
 run('enemies=[];capacitors=[];tacticalEvent=null');
 const forward=keyButtons.find(b=>b.dataset.key==='KeyW'),sprint=keyButtons.find(b=>b.dataset.key==='ShiftLeft');
 forward.onpointerdown({pointerId:1,preventDefault(){}});
 sprint.onpointerdown({pointerId:2,preventDefault(){}});
 for(const code of ['KeyW','ShiftLeft']){
  events.keydown({code,repeat:false,preventDefault(){}});events.keyup({code});
 }
 run('advanceFrame(.1)');assert.ok(Math.abs(run('player.z')+10.2)<1e-9);
 sprint.onpointerup({pointerId:2});run('advanceFrame(.1)');
 assert.ok(Math.abs(run('player.z')+9.7)<1e-9);
 events.keydown({code:'Space',repeat:false,preventDefault(){}});
 forward.onpointercancel({pointerId:1});run('advanceFrame(.18)');
 assert.ok(Math.abs(run('player.z')+6.1)<1e-8);
 assert.equal(run('player.x'),0);
});

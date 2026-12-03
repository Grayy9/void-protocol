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
 assert.equal(run('keys.ShiftLeft'),true);
 sprint.onpointerup({pointerId:7});
 assert.equal(run('keys.ShiftLeft'),false);
 sprint.onpointerdown({preventDefault(){},pointerId:8});
 assert.equal(run('keys.ShiftLeft'),true);
 sprint.onpointercancel({pointerId:8});
 assert.equal(run('keys.ShiftLeft'),false);
});

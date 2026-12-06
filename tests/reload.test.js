import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createReload,clearReload,beginReload,reloadView,attemptReload,advanceReload} from '../dist/reload.js';

test('reload instances own independent timing and clear every field',()=>{
 const a=createReload(),b=createReload();
 assert.deepEqual(a,{remaining:0,duration:0,attempted:false});
 assert.deepEqual(reloadView(a),{progress:0,phase:'ready'});
 assert.equal(advanceReload(a,1),'idle');
 assert.equal(attemptReload(a),'ignored');
 beginReload(a,.4);attemptReload(a);
 assert.deepEqual(b,{remaining:0,duration:0,attempted:false});
 clearReload(a);
 assert.deepEqual(a,{remaining:0,duration:0,attempted:false});
});

test('begin captures duration and refuses an active restart without writes',()=>{
 const state=createReload();let duration=.4;
 assert.equal(beginReload(state,duration),true);duration=1.45;
 assert.equal(advanceReload(state,.2),'pending');
 assert.deepEqual(state,{remaining:.2,duration:.4,attempted:false});
 const before={...state};
 assert.equal(beginReload(Object.freeze(state),duration),false);
 assert.deepEqual(state,before);
 assert.deepEqual(reloadView(state),{progress:.5,phase:'window'});
});

test('view is read only, clamps progress and gives spent attempts priority',()=>{
 for(const [state,want] of [
  [{remaining:2,duration:1,attempted:false},{progress:0,phase:'waiting'}],
  [{remaining:-1,duration:1,attempted:false},{progress:1,phase:'ready'}],
  [{remaining:1,duration:0,attempted:false},{progress:0,phase:'waiting'}],
  [{remaining:.5,duration:1,attempted:true},{progress:.5,phase:'missed'}],
  [{remaining:0,duration:1,attempted:true},{progress:1,phase:'ready'}],
 ]){
  const frozen=Object.freeze(state),before={...state};
  assert.deepEqual(reloadView(frozen),want);assert.deepEqual(state,before);
 }
});

for(const [progress,phase] of [
 [.45,'window'],[.65,'window'],
 [.45-.5e-9,'window'],[.65+.5e-9,'window'],
 [.45-2e-9,'waiting'],[.65+2e-9,'waiting'],
]){
 test(`view and attempt agree at progress ${progress}`,()=>{
  const state=createReload();beginReload(state,1);
  advanceReload(state,progress);
  assert.equal(reloadView(Object.freeze({...state})).phase,phase);
  assert.equal(attemptReload(state),phase==='window'?'precision':'missed');
  assert.deepEqual(state,phase==='window'?{remaining:0,duration:0,attempted:false}:{remaining:1-progress,duration:1,attempted:true});
 });
}

for(const progress of [.2,.8]){
 test(`attempt at ${progress} consumes only one opportunity and keeps the deadline`,()=>{
  const state=createReload();beginReload(state,1);advanceReload(state,progress);
  const remaining=state.remaining;
  assert.equal(attemptReload(state),'missed');
  assert.deepEqual(state,{remaining,duration:1,attempted:true});
  if(progress===.2)advanceReload(state,.3);
  const before={...state};
  assert.equal(reloadView(state).phase,'missed');
  assert.equal(attemptReload(Object.freeze(state)),'ignored');
  assert.deepEqual(state,before);
 });
}

test('normal completion clears timing and emits completion only once',()=>{
 const state=createReload();beginReload(state,.4);attemptReload(state);
 assert.equal(advanceReload(state,.39),'pending');
 assert.equal(advanceReload(state,.02),'complete');
 assert.deepEqual(state,{remaining:0,duration:0,attempted:false});
 assert.equal(advanceReload(Object.freeze(state),1),'idle');
 assert.equal(attemptReload(state),'ignored');
});

test('precision completion clears timing and permits a later independent reload',()=>{
 const state=createReload();beginReload(state,.4);advanceReload(state,.2);
 assert.equal(attemptReload(state),'precision');
 assert.deepEqual(state,{remaining:0,duration:0,attempted:false});
 assert.equal(attemptReload(state),'ignored');
 assert.equal(advanceReload(state,1),'idle');
 assert.equal(beginReload(state,1.45),true);
 assert.deepEqual(state,{remaining:1.45,duration:1.45,attempted:false});
});

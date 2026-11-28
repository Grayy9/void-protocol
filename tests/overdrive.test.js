import {test} from 'node:test';
import assert from 'node:assert/strict';

const overdrive=await import('../dist/overdrive.js').catch(()=>null);

test('kill chains build to five, refresh their window, then expire cleanly',()=>{
  assert.ok(overdrive,'overdrive rules should be available');
  const state=overdrive.createOverdrive();
  for(let i=0;i<4;i++)assert.equal(overdrive.registerOverdriveKill(state),false);
  assert.equal(state.streak,4);
  assert.equal(state.window,5);
  overdrive.advanceOverdrive(state,4.9);
  assert.equal(overdrive.registerOverdriveKill(state),true);
  assert.equal(state.streak,5);
  assert.equal(overdrive.registerOverdriveKill(state),true);
  assert.equal(state.streak,5);
  overdrive.advanceOverdrive(state,5);
  assert.equal(state.streak,0);
  assert.equal(state.window,0);
});

test('overdrive requires a full chain, consumes it once and lasts six seconds',()=>{
  assert.ok(overdrive,'overdrive rules should be available');
  const state=overdrive.createOverdrive();
  assert.equal(overdrive.activateOverdrive(state),false);
  for(let i=0;i<5;i++)overdrive.registerOverdriveKill(state);
  assert.equal(overdrive.activateOverdrive(state),true);
  assert.deepEqual(state,{streak:0,window:0,active:6});
  assert.equal(overdrive.activateOverdrive(state),false);
  assert.equal(overdrive.registerOverdriveKill(state),false);
  overdrive.advanceOverdrive(state,5.99);
  assert.ok(Math.abs(state.active-.01)<1e-9);
  overdrive.advanceOverdrive(state,.1);
  assert.equal(state.active,0);
});

test('each role receives the same bounded cadence boost only during overdrive',()=>{
  assert.ok(overdrive,'overdrive rules should be available');
  const state=overdrive.createOverdrive();
  assert.equal(overdrive.overdriveIntervalScale(state),1);
  state.active=6;
  assert.equal(overdrive.overdriveIntervalScale(state),.75);
});

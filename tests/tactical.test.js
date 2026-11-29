import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTacticalEvent,beginTacticalEvent,advanceTacticalEvent,tacticalDistance,tacticalLabel} from '../dist/tactical.js';

test('tactical terminals start from wave two with rotating rewards',()=>{
  assert.equal(createTacticalEvent(1,0,0),null);
  const a=createTacticalEvent(2,4,8);
  const b=createTacticalEvent(3,4,8);
  const c=createTacticalEvent(4,4,8);
  assert.equal(a.status,'available');
  assert.equal(a.reward,'coolant');
  assert.equal(b.reward,'shield');
  assert.equal(c.reward,'repair');
  assert.equal(a.remaining,45);
  assert.equal(a.channel,2.5);
});

test('tactical terminal requires proximity, channels while nearby and completes once',()=>{
  const event=createTacticalEvent(2,0,0);
  const far={x:4,z:0};
  assert.equal(tacticalDistance(event,far),4);
  assert.equal(beginTacticalEvent(event,far),false);
  assert.equal(beginTacticalEvent(event,{x:1,z:0}),true);
  assert.equal(event.status,'charging');
  let result=advanceTacticalEvent(event,{x:1,z:0},1);
  assert.equal(result.completed,false);
  assert.equal(event.progress,1);
  result=advanceTacticalEvent(event,{x:1,z:0},1.5);
  assert.equal(result.completed,true);
  assert.equal(event.status,'complete');
  assert.equal(beginTacticalEvent(event,{x:0,z:0}),false);
  assert.match(tacticalLabel(event,{x:0,z:0}),/已完成/);
});

test('leaving the terminal rolls back channel progress and expiry is terminal',()=>{
  const event=createTacticalEvent(2,0,0);
  beginTacticalEvent(event,{x:0,z:0});
  advanceTacticalEvent(event,{x:0,z:0},1.2);
  advanceTacticalEvent(event,{x:6,z:0},.5);
  assert.ok(Math.abs(event.progress-.3)<1e-9);
  advanceTacticalEvent(event,{x:6,z:0},45);
  assert.equal(event.status,'expired');
  assert.equal(advanceTacticalEvent(event,{x:0,z:0},2).expired,false);
  assert.match(tacticalLabel(event,{x:0,z:0}),/失效/);
});

test('finishing exactly at the deadline succeeds but time after expiry cannot charge',()=>{
  const event=createTacticalEvent(2,0,0);
  beginTacticalEvent(event,{x:0,z:0});
  event.remaining=.5;
  event.progress=2;
  assert.equal(advanceTacticalEvent(event,{x:0,z:0},.7).completed,true);
  assert.equal(event.status,'complete');
  const late=createTacticalEvent(2,0,0);
  beginTacticalEvent(late,{x:0,z:0});
  late.remaining=.4;
  late.progress=2;
  assert.equal(advanceTacticalEvent(late,{x:0,z:0},1).expired,true);
  assert.equal(late.status,'expired');
});

test('channel prompt asks an out-of-range player to return instead of claiming progress',()=>{
  const event=createTacticalEvent(2,0,0);
  beginTacticalEvent(event,{x:0,z:0});
  assert.match(tacticalLabel(event,{x:5,z:0}),/返回/);
  assert.match(tacticalLabel(event,{x:0,z:0}),/启动中/);
});


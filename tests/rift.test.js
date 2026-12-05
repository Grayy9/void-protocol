import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as expansion from '../dist/expansion.js';
import {nextRiftBoundary} from '../dist/expansion.js';

test('rift alert waves start at wave four and recur every fourth wave',()=>{
  assert.equal(typeof expansion.isRiftAlertWave,'function');
  for(const wave of [4,8,12,20])assert.equal(expansion.isRiftAlertWave(wave),true);
  for(const wave of [0,1,3,5,7,9])assert.equal(expansion.isRiftAlertWave(wave),false);
});

test('the Rift boundary uses the cooldown only on an alert wave with no warning',()=>{
  for(const wave of [4,8])assert.equal(nextRiftBoundary(wave,[],.005),.005);
  for(const wave of [0,1,5])assert.equal(nextRiftBoundary(wave,[],.005),Infinity);
  for(const cooldown of [Infinity,-Infinity,NaN])assert.equal(nextRiftBoundary(4,[],cooldown),Infinity);
});

test('the earliest finite active Rift warning takes precedence over the cooldown',()=>{
  const warnings=Object.freeze([
    Object.freeze({remaining:.125,target:Object.freeze({x:0,z:0})}),
    Object.freeze({remaining:Infinity,target:Object.freeze({x:1,z:2})}),
    Object.freeze({remaining:.025,target:Object.freeze({x:2,z:3})}),
    Object.freeze({remaining:NaN,target:Object.freeze({x:3,z:4})})
  ]);
  for(const wave of [4,5]){
    assert.equal(nextRiftBoundary(wave,warnings,.005),.025);
    assert.equal(nextRiftBoundary(wave,warnings,.005),.025);
  }
});

test('active Rift warnings with no finite expiry do not fall back to the cooldown',()=>{
  const warnings=[{remaining:NaN},{remaining:Infinity},{remaining:-Infinity}];
  assert.equal(nextRiftBoundary(4,warnings,.005),Infinity);
});

test('the Rift boundary preserves zero and negative seconds for the step selector',()=>{
  for(const remaining of [0,-.005]){
    assert.equal(nextRiftBoundary(8,[],remaining),remaining);
    assert.equal(nextRiftBoundary(8,[{remaining}],.005),remaining);
  }
});

test('a rift warning snapshots the player position for a readable dodge window',()=>{
  assert.equal(typeof expansion.createRiftWarning,'function');
  const player={x:2,z:-7};
  const warning=expansion.createRiftWarning(player);
  player.x=9;
  player.z=4;
  assert.deepEqual(warning.target,{x:2,z:-7});
  assert.ok(warning.windup>=1.2);
  assert.equal(warning.remaining,warning.windup);
});

test('a rift warning detonates once only after its countdown expires',()=>{
  assert.equal(typeof expansion.advanceRiftWarnings,'function');
  let step=expansion.advanceRiftWarnings([expansion.createRiftWarning({x:0,z:0})],1.39);
  assert.equal(step.active.length,1);
  assert.equal(step.detonated.length,0);
  step=expansion.advanceRiftWarnings(step.active,.02);
  assert.equal(step.active.length,0);
  assert.equal(step.detonated.length,1);
  step=expansion.advanceRiftWarnings(step.active,1);
  assert.equal(step.detonated.length,0);
});

test('rift splash includes the player and live enemies inside the radius only',()=>{
  assert.equal(typeof expansion.riftBlastTargets,'function');
  const warning=expansion.createRiftWarning({x:0,z:0});
  const enemies=[
    {id:'center',x:0,z:0,hp:40},
    {id:'edge',x:warning.radius,z:0,hp:40},
    {id:'outside',x:warning.radius+.01,z:0,hp:40},
    {id:'dead',x:0,z:0,hp:0}
  ];
  const targets=expansion.riftBlastTargets(warning,{x:0,z:warning.radius},enemies);
  assert.equal(targets.playerHit,true);
  assert.deepEqual(targets.enemies.map(enemy=>enemy.id),['center','edge']);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lootTypes, chooseLoot, lootChance, lootEffect,lootContact} from '../dist/loot.js';

test('loot tables expose three readable resource types and enemy-scaled chances',()=>{
  assert.deepEqual(Object.keys(lootTypes),['repair','coolant','shield']);
  assert.equal(lootChance('grunt'),.14);
  assert.equal(lootChance('drone'),.20);
  assert.equal(lootChance('elite'),.32);
  assert.equal(lootChance('mini'),.55);
  assert.equal(lootChance('boss'),1);
});

test('loot selection is deterministic at chance and weighted thresholds',()=>{
  assert.equal(chooseLoot(()=>.13,'grunt'),'repair');
  assert.equal(chooseLoot(()=>.14,'grunt'),null);
  const rolls=[.1,.1,.1,.55,.1,.9];
  assert.equal(chooseLoot(()=>rolls.shift(),'boss'),'repair');
  assert.equal(chooseLoot(()=>rolls.shift(),'boss'),'coolant');
  assert.equal(chooseLoot(()=>rolls.shift(),'boss'),'shield');
});

test('loot effects adapt to the active role',()=>{
  assert.deepEqual(lootEffect('repair','rifle'),{heal:18});
  assert.deepEqual(lootEffect('coolant','rifle'),{skillCooldown:-2,ammo:4});
  assert.deepEqual(lootEffect('coolant','blade'),{hookCooldown:-1.5});
  assert.deepEqual(lootEffect('shield','blade'),{shield:24,shieldTime:5});
});

test('loot contact shares the 1.35 radius for stationary positions',()=>{
 const item=Object.freeze({x:0,z:0});
 assert.equal(lootContact(item,{x:1.35,z:0},{x:1.35,z:0}),0);
 assert.equal(lootContact(item,{x:1.3501,z:0},{x:1.3501,z:0}),Infinity);
});

test('loot contact returns a crossed path fraction without changing frozen input',()=>{
 const item=Object.freeze({x:0,z:0}),from=Object.freeze({x:-2,z:0}),to=Object.freeze({x:2,z:0});
 assert.ok(Math.abs(lootContact(item,from,to)-.1625)<1e-12);
 assert.equal(lootContact(item,{x:-2,z:2},{x:2,z:2}),Infinity);
 assert.deepEqual([item,from,to],[{x:0,z:0},{x:-2,z:0},{x:2,z:0}]);
});

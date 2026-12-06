import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCombatHolds} from '../dist/platform/combat-holds.js';

for(const keyboardFirst of [true,false]){
 test(`direction survives either source release: keyboard first ${keyboardFirst}`,()=>{
  const holds=createCombatHolds(),source={};
  holds.holdKey('KeyW');assert.equal(holds.beginTouch(source,1,{key:'KeyW'}),true);
  if(keyboardFirst)holds.releaseKey('KeyW');else holds.endTouch(source,1);
  assert.equal(holds.keys.KeyW,true);
  if(keyboardFirst)holds.endTouch(source,1);else holds.releaseKey('KeyW');
  assert.equal(!!holds.keys.KeyW,false);
 });
 test(`fire survives either source release: mouse first ${keyboardFirst}`,()=>{
  const holds=createCombatHolds(),source={};
  holds.setMouseFire(true);holds.beginTouch(source,1,{fire:true});
  if(keyboardFirst)holds.setMouseFire(false);else holds.endTouch(source,1);
  assert.equal(holds.shooting,true);
  if(keyboardFirst)holds.endTouch(source,1);else holds.setMouseFire(false);
  assert.equal(holds.shooting,false);
 });
}

test('separate opaque buttons own the same direction independently',()=>{
 const holds=createCombatHolds(),a={},b={};
 holds.beginTouch(a,1,{key:'KeyD'});holds.beginTouch(b,2,{key:'KeyD'});
 holds.endTouch(a,1);assert.equal(holds.keys.KeyD,true);
 holds.endTouch(b,2);assert.equal(!!holds.keys.KeyD,false);
});

test('separate fire sources remain held until the final touch ends',()=>{
 const holds=createCombatHolds(),a={},b={};
 holds.beginTouch(a,1,{fire:true});holds.beginTouch(b,2,{fire:true});
 holds.setMouseFire(true);holds.endTouch(a,1);holds.setMouseFire(false);
 assert.equal(holds.shooting,true);
 holds.endTouch(b,2);assert.equal(holds.shooting,false);
});

test('sprint merges independently from movement and fire',()=>{
 const holds=createCombatHolds(),sprint={},fire={},move={};
 holds.holdKey('ShiftLeft');holds.beginTouch(sprint,1,{key:'ShiftLeft'});
 holds.beginTouch(move,2,{key:'KeyW'});holds.beginTouch(fire,3,{fire:true});
 holds.releaseKey('ShiftLeft');assert.equal(holds.keys.ShiftLeft,true);
 holds.endTouch(move,2);assert.equal(!!holds.keys.KeyW,false);
 assert.equal(holds.keys.ShiftLeft,true);assert.equal(holds.shooting,true);
 holds.endTouch(fire,3);assert.equal(holds.shooting,false);
 assert.equal(holds.keys.ShiftLeft,true);
 holds.endTouch(sprint,1);assert.equal(!!holds.keys.ShiftLeft,false);
});

test('duplicate begin and wrong pointer cannot replace a captured binding or owner',()=>{
 const holds=createCombatHolds(),source={},binding={key:'KeyW'};
 assert.equal(holds.beginTouch(source,1,binding),true);binding.key='KeyA';
 assert.equal(holds.beginTouch(source,2,{fire:true}),false);
 assert.equal(holds.endTouch(source,2),false);
 assert.equal(holds.keys.KeyW,true);assert.equal(!!holds.keys.KeyA,false);
 assert.equal(holds.shooting,false);
 assert.equal(holds.endTouch(source,1),true);assert.equal(holds.endTouch(source,1),false);
 assert.equal(holds.beginTouch(source,3,{fire:true}),true);
 assert.equal(holds.endTouch(source,1),false);assert.equal(holds.shooting,true);
 assert.equal(holds.endTouch(source,3),true);assert.equal(holds.shooting,false);
});

test('clear resets every source before returning old captures exactly once',()=>{
 const holds=createCombatHolds(),move={},fire={};
 holds.holdKey('KeyW');holds.setMouseFire(true);
 holds.beginTouch(move,1,{key:'KeyW'});holds.beginTouch(fire,2,{fire:true});
 const previous=holds.keys,records=holds.clear();
 assert.deepEqual(records,[[move,1],[fire,2]]);
 assert.deepEqual(holds.keys,{});assert.notEqual(holds.keys,previous);
 assert.equal(holds.shooting,false);assert.deepEqual(holds.clear(),[]);
 holds.beginTouch(move,3,{key:'KeyW'});holds.beginTouch(fire,4,{fire:true});
 for(const [source,id] of records)assert.equal(holds.endTouch(source,id),false);
 assert.equal(holds.keys.KeyW,true);assert.equal(holds.shooting,true);
 holds.endTouch(move,3);holds.endTouch(fire,4);
 assert.equal(!!holds.keys.KeyW,false);assert.equal(holds.shooting,false);
});

test('instances do not share keyboard mouse or touch ownership',()=>{
 const a=createCombatHolds(),b=createCombatHolds(),source={};
 a.holdKey('KeyW');a.setMouseFire(true);a.beginTouch(source,1,{key:'ShiftLeft'});
 assert.deepEqual(b.keys,{});assert.equal(b.shooting,false);
 assert.equal(b.beginTouch(source,2,{fire:true}),true);a.clear();
 assert.equal(b.shooting,true);assert.equal(b.endTouch(source,2),true);
});

test('repeated getter reads leave state and captured sources intact',()=>{
 const holds=createCombatHolds(),source={};
 holds.holdKey('KeyW');holds.beginTouch(source,1,{fire:true});
 const keys=holds.keys;
 for(let i=0;i<5;i++){
  assert.equal(holds.keys,keys);assert.deepEqual(holds.keys,{KeyW:true});
  assert.equal(holds.shooting,true);
 }
 assert.deepEqual(holds.clear(),[[source,1]]);
 assert.equal(Object.getOwnPropertyDescriptor(holds,'keys').set,undefined);
 assert.equal(Object.getOwnPropertyDescriptor(holds,'shooting').set,undefined);
});

test('codes are not filtered and source properties are never inspected',()=>{
 const source={get dataset(){throw new Error('opaque dataset inspected')},get id(){throw new Error('opaque id inspected')}};
 const holds=createCombatHolds();
 holds.holdKey('UnlistedCode');assert.equal(holds.keys.UnlistedCode,true);
 holds.beginTouch(source,17,{key:'OtherCode'});
 assert.equal(holds.keys.OtherCode,true);
 holds.releaseKey('UnlistedCode');assert.equal(!!holds.keys.UnlistedCode,false);
 assert.equal(holds.endTouch(source,17),true);assert.equal(!!holds.keys.OtherCode,false);
});

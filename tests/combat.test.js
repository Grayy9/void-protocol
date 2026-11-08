import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blocked, rayBox, targetOnRay, reload} from '../dist/combat.js';
test('cover and station boundaries block movement',()=>{assert.equal(blocked(0,0,[{x:0,z:0,w:2,d:2}]),true);assert.equal(blocked(4,4,[]),false);assert.equal(blocked(30,0,[]),true)});
test('ray intersection handles parallel rays and cover behind shooter',()=>{assert.equal(rayBox(0,0,0,1,{x:0,z:4,w:2,d:2}),3);assert.equal(rayBox(0,0,0,1,{x:3,z:4,w:2,d:2}),Infinity);assert.equal(rayBox(0,0,0,1,{x:0,z:-4,w:2,d:2}),Infinity)});
test('laser selects nearest live alien and cover occludes it',()=>{let a={x:0,z:8,hp:100},b={x:0,z:4,hp:100};assert.equal(targetOnRay(0,0,0,1,[a,b],[]),b);assert.equal(targetOnRay(0,0,0,1,[a,b],[{x:0,z:2,w:2,d:1}]),null);b.hp=0;assert.equal(targetOnRay(0,0,0,1,[a,b],[]),a)});
test('reload uses available reserve and respects capacity',()=>{assert.deepEqual(reload(10,8),{ammo:18,reserve:0});assert.deepEqual(reload(30,90),{ammo:30,reserve:90})});

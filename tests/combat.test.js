import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blocked, rayBox, targetOnRay, reload, aimRay} from '../dist/combat.js';
test('crosshair position maps to the rendered shooting ray',()=>{let a=aimRay(.5,.5,1280,720,612,0,0);assert.ok(Math.abs(a.dx)<1e-10);assert.equal(a.dz,1);assert.equal(a.slope,0);a=aimRay(.75,.3,1280,720,612,.6,.2);const cy=a.slope*Math.cos(.2)-(a.dx*Math.sin(.6)+a.dz*Math.cos(.6))*Math.sin(.2),cz=(a.dx*Math.sin(.6)+a.dz*Math.cos(.6))*Math.cos(.2)+a.slope*Math.sin(.2),cx=a.dx*Math.cos(.6)-a.dz*Math.sin(.6);assert.ok(Math.abs((640+cx/cz*612)/1280-.75)<1e-10);assert.ok(Math.abs((720*.5-cy/cz*612)/720-.3)<1e-10)});
test('cover and station boundaries block movement',()=>{assert.equal(blocked(0,0,[{x:0,z:0,w:2,d:2}]),true);assert.equal(blocked(4,4,[]),false);assert.equal(blocked(30,0,[]),true)});
test('ray intersection handles parallel rays and cover behind shooter',()=>{assert.equal(rayBox(0,0,0,1,{x:0,z:4,w:2,d:2}),3);assert.equal(rayBox(0,0,0,1,{x:3,z:4,w:2,d:2}),Infinity);assert.equal(rayBox(0,0,0,1,{x:0,z:-4,w:2,d:2}),Infinity)});
test('laser selects nearest live alien and cover occludes it',()=>{let a={x:0,z:8,hp:100},b={x:0,z:4,hp:100};assert.equal(targetOnRay(0,0,0,1,[a,b],[]),b);assert.equal(targetOnRay(0,0,0,1,[a,b],[{x:0,z:2,w:2,d:1}]),null);b.hp=0;assert.equal(targetOnRay(0,0,0,1,[a,b],[]),a)});
test('reload uses available reserve and respects capacity',()=>{assert.deepEqual(reload(10,8),{ammo:18,reserve:0});assert.deepEqual(reload(30,90),{ammo:30,reserve:90})});
test('aiming above a foreground grunt hits the exposed boss in either list order',()=>{const grunt={x:0,z:4,hp:60,scale:1},boss={x:0,z:8,hp:1100,scale:2.3};for(const list of [[grunt,boss],[boss,grunt]]){assert.equal(targetOnRay(0,0,0,1,list,[],.4),boss);assert.equal(targetOnRay(0,0,0,1,list,[],0),grunt);assert.equal(targetOnRay(0,0,0,1,list,[],1),null)}assert.equal(targetOnRay(0,0,0,1,[grunt,boss],[{x:0,z:6,w:2,d:2}],.4),boss)});

test('exposed boss above cover can be hit, descending rays still collide',()=>{const b={x:0,z:4,w:2,d:2},boss={x:0,z:9,hp:100,scale:2.3};assert.equal(rayBox(0,0,0,1,b,.5),Infinity);assert.equal(targetOnRay(0,0,0,1,[boss],[b],.5),boss);assert.notEqual(rayBox(0,0,0,1,b,-.5,4),Infinity)});

test("laser target detection matches 90 metre visual range",()=>{assert.equal(targetOnRay(0,0,0,1,[{x:0,z:95,hp:100}],[],0),null);assert.ok(targetOnRay(0,0,0,1,[{x:0,z:89,hp:100}],[],0))});

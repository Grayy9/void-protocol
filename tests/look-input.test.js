import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLookInput} from '../dist/platform/look.js';

const viewport={width:128,height:128};
const origin=Object.freeze({yaw:0,pitch:0});
const mouse=options=>({movementX:0,movementY:0,clientX:64,clientY:64,...options});
const finger=(identifier,clientX,clientY)=>({identifier,clientX,clientY});

function inputFixture(){
 const canvas={},current={state:'playing',locked:false,sensitivity:1,angles:origin};
 const writes=[];
 const input=createLookInput({
  canvas,getState:()=>current.state,isPointerLocked:()=>current.locked,
  getSensitivity:()=>current.sensitivity,readAngles:()=>current.angles,
  writeAngles(angles,{centerAim}){current.angles=angles;writes.push({angles,centerAim})},
 });
 let prevented=0;
 const touch=(event,...changedTouches)=>input[event]({changedTouches,preventDefault(){prevented++}});
 return {input,canvas,current,writes,touch,prevented:()=>prevented};
}

function assertAngles(angles,yaw,pitch){
 assert.ok(Math.abs(angles.yaw-yaw)<1e-12,`yaw ${angles.yaw}, expected ${yaw}`);
 assert.ok(Math.abs(angles.pitch-pitch)<1e-12,`pitch ${angles.pitch}, expected ${pitch}`);
}

test('mouse look immediately writes scaled angles and centers aim even for zero movement',()=>{
 const {input,canvas,current,writes}=inputFixture();
 input.mousemove(mouse({target:canvas,movementX:100,movementY:50}));
 assertAngles(current.angles,.24,-.1);
 current.sensitivity=1.5;
 input.mousemove(mouse({movementX:-100,movementY:-50}));
 assertAngles(current.angles,-.12,.05);
 input.mousemove(mouse({movementY:1000}));
 assert.equal(current.angles.pitch,-.8);
 input.mousemove(mouse({movementY:-1000}));
 assert.equal(current.angles.pitch,.8);
 const before=current.angles;
 input.mousemove(mouse());
 assert.deepEqual(current.angles,before);
 assert.deepEqual(writes.map(write=>write.centerAim),[true,true,true,true,true]);
});

test('mouse ignores nonplaying events and clears the edge for another unlocked target',()=>{
 const {input,canvas,current,writes}=inputFixture();
 input.mousemove(mouse({target:canvas,clientX:0}));
 current.state='paused';
 input.mousemove(mouse({target:{},movementX:100}));
 assert.equal(writes.length,1);
 assertAngles(input.previewAngles(origin,.25,viewport),-.45,0);
 current.state='playing';
 input.mousemove(mouse({target:{},movementX:100}));
 assert.equal(writes.length,1);
 assert.deepEqual(input.previewAngles(origin,.25,viewport),origin);
});

test('mouse edge coordinates require two finite values, while raw deltas drive immediate angles',()=>{
 const {input,current}=inputFixture();
 for(const coords of [{clientX:Infinity},{clientY:NaN},{clientX:'0'},{clientY:undefined}]){
  input.mousemove(mouse({clientX:0}));
  input.mousemove(mouse({movementX:10,movementY:-10,...coords}));
  assert.deepEqual(input.previewAngles(origin,.25,viewport),origin);
 }
 assertAngles(current.angles,.096,.08);
 input.mousemove(mouse({clientX:0,movementX:undefined,movementY:Infinity}));
 assert.equal(current.angles.yaw,NaN);
 assert.equal(current.angles.pitch,-.8);
 assertAngles(input.previewAngles(origin,.25,viewport),-.45,0);
 input.mousemove(mouse({movementX:Infinity,movementY:undefined}));
 assert.equal(current.angles.pitch,NaN);
 const infinite=inputFixture();
 infinite.input.mousemove(mouse({movementX:Infinity,movementY:-Infinity}));
 assert.equal(infinite.current.angles.yaw,Infinity);
 assert.equal(infinite.current.angles.pitch,.8);
});

test('a truthy pointer lock suppresses edge projection and accepts mouse movement from another target',()=>{
 const {input,current,writes}=inputFixture();
 const angles=Object.freeze({yaw:.3,pitch:1});
 input.mousemove(mouse({clientX:0}));
 current.locked={};
 assert.deepEqual(input.previewAngles(angles,.25,viewport),angles);
 current.locked=false;
 assertAngles(input.previewAngles(origin,.25,viewport),-.45,0);
 current.locked={};
 input.mousemove(mouse({target:{},clientX:0,movementX:10}));
 assertAngles(current.angles,.024,0);
 assert.equal(writes.at(-1).centerAim,true);
 current.locked=false;
 assert.deepEqual(input.previewAngles(angles,.25,viewport),angles);
});

test('touch look uses only its first finger, live sensitivity and the last accepted position',()=>{
 const {current,writes,touch,prevented}=inputFixture();
 current.state='menu';
 touch('touchstart',finger(0,20,30));
 current.state='playing';
 touch('touchmove',finger(0,40,50));
 touch('touchstart');
 touch('touchstart',finger(1,10,20),finger(2,100,200));
 touch('touchstart',finger(2,100,200));
 touch('touchmove',finger(2,300,400));
 touch('touchend',finger(2,300,400));
 assert.equal(prevented(),0);
 assert.equal(writes.length,0);
 touch('touchmove',finger(2,300,400),finger(1,30,10));
 assertAngles(current.angles,.12,.04);
 current.sensitivity=.5;
 current.state='paused';
 touch('touchmove',finger(1,50,50));
 current.state='playing';
 touch('touchmove',finger(1,20,30));
 assertAngles(current.angles,.09,0);
 touch('touchmove',finger(1,20,1000));
 assert.equal(current.angles.pitch,-.8);
 touch('touchmove',finger(1,20,-1000));
 assert.equal(current.angles.pitch,.8);
 assert.equal(prevented(),4);
 assert.deepEqual(writes.map(write=>write.centerAim),[false,false,false,false]);
});

test('a matching touch release works while paused and the next start gets a fresh origin',()=>{
 const {current,touch,prevented}=inputFixture();
 touch('touchstart',finger(1,10,20));
 touch('touchstart',finger(2,40,50));
 current.state='paused';
 touch('touchend',finger(2,40,50),finger(1,10,20));
 current.state='playing';
 touch('touchmove',finger(1,20,20),finger(2,50,50));
 assert.equal(prevented(),0);
 assert.deepEqual(current.angles,origin);
 touch('touchstart',finger(2,100,100));
 touch('touchmove',finger(2,110,90));
 assert.equal(prevented(),1);
 assertAngles(current.angles,.06,.04);
});

test('clearEdge preserves the touch gesture and clear discards both inputs',()=>{
 const {input,current,touch,prevented}=inputFixture();
 input.mousemove(mouse({clientX:0}));
 touch('touchstart',finger(1,10,10));
 input.clearEdge();
 assert.deepEqual(input.previewAngles(origin,.25,viewport),origin);
 touch('touchmove',finger(1,20,20));
 assertAngles(current.angles,.06,-.04);
 input.mousemove(mouse({clientX:0}));
 input.clear();
 assert.deepEqual(input.previewAngles(origin,.25,viewport),origin);
 touch('touchmove',finger(1,30,30));
 assertAngles(current.angles,.06,-.04);
 assert.equal(prevented(),1);
});

test('look instances keep separate edge positions and touch gestures',()=>{
 const one=inputFixture(),two=inputFixture();
 one.input.mousemove(mouse({clientX:0}));
 one.touch('touchstart',finger(1,10,10));
 two.touch('touchmove',finger(1,60,60));
 assert.deepEqual(two.input.previewAngles(origin,.25,viewport),origin);
 assert.equal(two.prevented(),0);
 two.input.mousemove(mouse({clientX:128}));
 two.touch('touchstart',finger(1,50,50));
 one.input.clear();
 two.touch('touchmove',finger(1,60,60));
 assertAngles(two.current.angles,.06,-.04);
 assertAngles(two.input.previewAngles(origin,.25,viewport),.45,0);
 assert.deepEqual(one.input.previewAngles(origin,.25,viewport),origin);
});

test('edge projection follows the 48 CSS pixel bands with signed, saturated speeds',()=>{
 const {input,current}=inputFixture();
 for(const [x,y,yaw,pitch] of [
  [48,80,0,0], [80,48,0,0],
  [24,24,-.225,.1625], [104,104,.225,-.1625],
  [-70,200,-.45,-.325], [200,-70,.45,.325],
 ]){
  input.mousemove(mouse({clientX:x,clientY:y}));
  assertAngles(input.previewAngles(origin,.25,viewport),yaw,pitch);
 }
 current.sensitivity=2;
 assertAngles(input.previewAngles({yaw:.1,pitch:.7},.25,viewport),1,.8);
 input.mousemove(mouse({clientY:200}));
 assertAngles(input.previewAngles({yaw:.1,pitch:-.7},.25,viewport),.1,-.8);
});

test('edge projection uses each current viewport dimension and prioritizes the leading band',()=>{
 const {input}=inputFixture();
 input.mousemove(mouse({clientX:104,clientY:104}));
 assertAngles(input.previewAngles(origin,.25,{width:152,height:128}),0,-.1625);
 assertAngles(input.previewAngles(origin,.25,{width:128,height:152}),.225,0);
 input.mousemove(mouse({clientX:24,clientY:24}));
 assertAngles(input.previewAngles(origin,.25,{width:0,height:64}),-.225,.1625);
 input.mousemove(mouse({clientX:48,clientY:48}));
 assertAngles(input.previewAngles(origin,.25,{width:64,height:0}),.3,-.325);
});

test('varied previews leave frozen angles, touch origin and the next projection intact',()=>{
 const {input,current,writes,touch}=inputFixture();
 const angles=Object.freeze({yaw:2,pitch:.1});
 const untouched=input.previewAngles(angles,.25,viewport);
 assert.deepEqual(untouched,angles);
 assert.notEqual(untouched,angles);
 input.mousemove(mouse({clientX:104,clientY:24}));
 touch('touchstart',finger(1,20,30));
 const direct=input.previewAngles(angles,.25,viewport);
 for(const dt of [0,.9,.01,.9,.1])input.previewAngles(angles,dt,viewport);
 assert.deepEqual(input.previewAngles(angles,.25,viewport),direct);
 assertAngles(direct,2.225,.2625);
 assert.deepEqual(angles,{yaw:2,pitch:.1});
 assert.equal(writes.length,1);
 touch('touchmove',finger(1,30,20));
 assertAngles(current.angles,.06,.04);
});

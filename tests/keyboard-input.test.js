import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createKeyboardInput} from '../dist/platform/keyboard.js';

const target=kind=>({matches:selector=>selector.split(',').includes(kind)});
function setup(initial='playing',effects={}){
 let state=initial;
 const calls=[],held=new Set();
 const actions=Object.fromEntries(['details','escape','upgrade','dodge','skill','overdrive','tactical','reload'].map(name=>[name,(...args)=>{
  calls.push([name,...args]);effects[name]?.({setState:value=>state=value});
 }]));
 const input=createKeyboardInput({getState:()=>state,actions,hold:code=>{calls.push(['hold',code]);held.add(code)},release:code=>{calls.push(['release',code]);held.delete(code)}});
 return {...input,calls,held,setState:value=>state=value};
}
function press(input,code,options={}){
 let prevented=false;
 input.keydown({code,repeat:false,target:target('canvas'),...options,preventDefault(){prevented=true}});
 return prevented;
}

test('factory construction needs no browser and installs no input behavior',()=>{
 const input=setup();
 assert.equal(typeof input.keydown,'function');assert.equal(typeof input.keyup,'function');
 assert.deepEqual(input.calls,[]);
});

test('Tab and Shift+Tab invoke details once only on playing and details',()=>{
 for(const state of ['playing','details'])for(const shiftKey of [false,true]){
  const input=setup(state);
  assert.equal(press(input,'Tab',{shiftKey}),true);
  assert.equal(press(input,'Tab',{shiftKey,repeat:true}),true);
  assert.deepEqual(input.calls,[['details']],state);
 }
 for(const state of ['menu','paused','dead','upgrade'])for(const shiftKey of [false,true]){
  const input=setup(state);
  assert.equal(press(input,'Tab',{shiftKey}),false);
  assert.deepEqual(input.calls,[],state);
 }
});

test('Escape invokes its action only in playing paused and details and ignores repeats',()=>{
 for(const state of ['playing','paused','details']){
  const input=setup(state);
  assert.equal(press(input,'Escape',{target:target('input')}),false);
  press(input,'Escape',{repeat:true});assert.deepEqual(input.calls,[['escape']],state);
 }
 for(const state of ['menu','dead','upgrade']){
  const input=setup(state);press(input,'Escape');assert.deepEqual(input.calls,[],state);
 }
});

test('upgrade digits select their zero based card and return before a new playing hold',()=>{
 for(const [code,index] of [['Digit1',0],['Digit2',1],['Digit3',2]]){
  const input=setup('upgrade',{upgrade:({setState})=>setState('playing')});
  assert.equal(press(input,code),false);
  assert.deepEqual(input.calls,[['upgrade',index]]);
  assert.equal(input.held.size,0);
  press(input,code,{repeat:true});
  assert.deepEqual(input.calls,[['upgrade',index],['hold',code]]);
 }
 for(const code of ['Digit0','Digit4','Digit9']){
  const input=setup('upgrade');assert.equal(press(input,code),false);assert.deepEqual(input.calls,[]);
 }
});

for(const [code,action,prevented] of [['Space','dodge',true],['KeyQ','skill',false],['KeyE','overdrive',false],['KeyF','tactical',false],['KeyR','reload',false]]){
 test(`${code} invokes ${action} before holding and repeats only maintain the hold`,()=>{
  const input=setup();assert.equal(press(input,code),prevented);
  assert.deepEqual(input.calls,[[action],['hold',code]]);
  assert.equal(press(input,code,{repeat:true}),prevented);
  assert.deepEqual(input.calls,[[action],['hold',code],['hold',code]]);
 });
}

test('all movement defaults are prevented only during playing',()=>{
 for(const code of ['KeyW','KeyA','KeyS','KeyD','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']){
  const input=setup();assert.equal(press(input,code),true,code);assert.equal(input.held.has(code),true,code);
 }
 for(const state of ['menu','paused','dead','upgrade','details']){
  const input=setup(state);
  for(const code of ['KeyW','KeyA','KeyS','KeyD','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','KeyQ','KeyE','KeyF','KeyR','KeyZ']){
   assert.equal(press(input,code),false,`${state} ${code}`);
  }
  assert.deepEqual(input.calls,[],state);
 }
});

test('Shift and unknown keys preserve playing holds and existing modifier behavior',()=>{
 const input=setup();
 for(const code of ['ShiftLeft','ShiftRight','KeyZ'])assert.equal(press(input,code),false);
 assert.equal(press(input,'KeyW',{ctrlKey:true,altKey:true,metaKey:true}),true);
 assert.deepEqual(input.calls,[['hold','ShiftLeft'],['hold','ShiftRight'],['hold','KeyZ'],['hold','KeyW']]);
});

test('inputs selects and textareas retain all non Escape keys in every state',()=>{
 for(const state of ['playing','paused','menu','dead','upgrade','details'])for(const kind of ['input','select','textarea']){
  const input=setup(state);
  for(const code of ['Tab','ArrowDown','Space','Enter','KeyQ','KeyE','KeyF','KeyR','Digit1','ShiftLeft','KeyZ']){
   assert.equal(press(input,code,{target:target(kind)}),false,`${state} ${kind} ${code}`);
  }
  assert.deepEqual(input.calls,[],`${state} ${kind}`);
 }
});

test('buttons retain Space and Enter while other combat shortcuts keep their behavior',()=>{
 const input=setup();
 assert.equal(press(input,'Space',{target:target('button')}),false);
 assert.equal(press(input,'Enter',{target:target('button')}),false);
 assert.deepEqual(input.calls,[]);
 press(input,'KeyQ',{target:target('button')});
 assert.deepEqual(input.calls,[['skill'],['hold','KeyQ']]);
});

test('each event reads current state and actions cannot leave a stale playing hold',()=>{
 const input=setup('menu',{skill:({setState})=>setState('paused')});
 press(input,'KeyW');input.setState('playing');press(input,'KeyW');
 press(input,'KeyQ');press(input,'KeyE');
 assert.deepEqual(input.calls,[['hold','KeyW'],['skill']]);
 assert.equal(input.held.has('KeyQ'),false);
});

test('keyup always releases after a state change even when a form owns focus',()=>{
 for(const state of ['menu','paused','dead','upgrade','details'])for(const kind of ['input','select','textarea','button']){
  const input=setup();press(input,'KeyW');input.setState(state);
  input.keyup({code:'KeyW',target:target(kind),repeat:true});
  input.keyup({code:'KeyZ',target:target(kind)});
  assert.equal(input.held.has('KeyW'),false);
  assert.deepEqual(input.calls,[['hold','KeyW'],['release','KeyW'],['release','KeyZ']]);
 }
});

test('factories retain independent injected states actions and hold owners',()=>{
 const first=setup(),second=setup('paused');
 press(first,'KeyW');press(second,'KeyQ');second.keyup({code:'KeyW'});
 assert.equal(first.held.has('KeyW'),true);assert.deepEqual(first.calls,[['hold','KeyW']]);
 second.setState('playing');press(second,'KeyQ');
 assert.deepEqual(second.calls,[['release','KeyW'],['skill'],['hold','KeyQ']]);
 assert.equal(first.held.has('KeyQ'),false);
});

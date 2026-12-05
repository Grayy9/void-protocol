import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {gameRuntime} from './game-runtime.js';
import {RecordingAudioContext} from './audio-runtime.js';

function soundRuntime(){
 const context=new RecordingAudioContext();
 const runtime=gameRuntime(undefined,undefined,{
  AudioContext:class {constructor(){return context}},
 });
 return {...runtime,context};
}

test('deployment loses its path to the destination when the sound button is clicked after 20 ms',()=>{
 const {run,nodes,context}=soundRuntime();
 assert.equal(run('state'),'playing');
 const [deploy]=context.oscillators;
 assert.deepEqual(deploy.frequency.events,[['set',180,2],['ramp',600,2.4]]);
 assert.deepEqual(deploy.stops,[2.4]);
 const outputs=context.gains.filter(gain=>gain.connections.has(context.destination));
 assert.equal(outputs.length,1);

 context.currentTime=2.02;
 nodes.sound.click();
 assert.equal(nodes.sound.textContent,'声音 OFF');
 assert.deepEqual(outputs[0].disconnects,[2.02]);
 assert.equal(outputs[0].connections.size,0);
 assert.deepEqual(deploy.stops,[2.4]);

 nodes.sound.click();
 assert.equal(outputs[0].connections.size,0);
 assert.equal(context.oscillators.length,1);
});

test('HTML exposes the initial sound button name, text and pressed state',()=>{
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const [,attrs,label]=html.match(/<button\b([^>]*\bid="sound"[^>]*)>([^<]*)<\/button>/);
 assert.equal(label,'声音 ON');
 assert.match(attrs,/\baria-label="切换声音"/);
 assert.match(attrs,/\baria-pressed="true"/);
});

test('the sound click handler keeps its text and pressed state in sync both ways',()=>{
 const {nodes,context}=soundRuntime();
 nodes.sound.click();
 assert.equal(nodes.sound.textContent,'声音 OFF');
 assert.equal(nodes.sound['aria-pressed'],'false');
 nodes.sound.click();
 assert.equal(nodes.sound.textContent,'声音 ON');
 assert.equal(nodes.sound['aria-pressed'],'true');
 assert.equal(context.oscillators.length,1);
});

test('a rejected resume during actual deployment stays handled and play can continue',()=>{
 const gameRuntimeUrl=new URL('./game-runtime.js',import.meta.url);
 const audioRuntimeUrl=new URL('./audio-runtime.js',import.meta.url);
 const result=spawnSync(process.execPath,['--unhandled-rejections=strict','--input-type=module','-e',`
  import assert from 'node:assert/strict';
  import {setImmediate} from 'node:timers/promises';
  import {gameRuntime} from ${JSON.stringify(gameRuntimeUrl.href)};
  import {RecordingAudioContext} from ${JSON.stringify(audioRuntimeUrl.href)};
  let context;
  class AudioContext extends RecordingAudioContext {
   constructor(){super();context=this}
   state='suspended';
   resume(){return Promise.reject(new Error('resume refused'))}
  }
  const {run,events}=gameRuntime(undefined,undefined,{AudioContext});
  assert.equal(run('state'),'playing');
  const [deploy]=context.oscillators;
  const [deployEnvelope]=deploy.connections;
  const [output]=deployEnvelope.connections;
  await setImmediate();
  context.resume=RecordingAudioContext.prototype.resume;
  run('enemies=[];capacitors=[]');
  events['canvas:mousedown']({button:0});
  assert.equal(run('ammo'),29);
  const [,rifle]=context.oscillators;
  assert.deepEqual(rifle.starts,[2]);
  const [rifleEnvelope]=rifle.connections;
  assert.equal(deploy.connections.size,0);
  assert.equal(deployEnvelope.connections.size,0);
  assert.deepEqual([...rifleEnvelope.connections],[output]);
  assert.deepEqual([...output.connections],[context.destination]);
 `],{encoding:'utf8'});
 assert.ifError(result.error);
 assert.equal(result.status,0,result.stderr);
});

test('live mouse attacks select rifle fire, rifle hit and blade sounds',()=>{
 const {run,nodes,events,context}=soundRuntime();
 run("enemies=[{...enemyStats('grunt',1),x:0,z:-8,hp:100,maxHp:100}]");
 events['canvas:mousedown']({button:0});
 assert.equal(run('ammo'),29);
 assert.equal(run('enemies[0].hp'),70);
 assert.deepEqual(context.oscillators.map(o=>o.frequency.events[0][1]),[180,880,480]);

 nodes.pauseButton.click();
 nodes.home.click();
 nodes['role-blade'].click();
 nodes.start.click();
 events['canvas:mousedown']({button:0});
 assert.equal(run('role'),'blade');
 assert.equal(run('ammo'),30);
 assert.deepEqual(context.oscillators.map(o=>o.frequency.events[0][1]),[180,880,480,180,440]);
});

test('the page keeps mute through pause, resume, death, restart and returning to the menu',()=>{
 const {run,nodes,events,context}=soundRuntime();
 nodes.sound.click();
 const gains=context.gains.length;
 const assertMuted=state=>{
  assert.equal(run('state'),state);
  assert.equal(nodes.sound.textContent,'声音 OFF');
  assert.equal(nodes.sound['aria-pressed'],'false');
  assert.equal(context.oscillators.length,1);
  assert.equal(context.gains.length,gains);
 };
 nodes.pauseButton.click();
 assertMuted('paused');
 nodes.resume.click();
 events['canvas:mousedown']({button:0});
 assertMuted('playing');
 run("stats.dodge=0;takeDamage(200,'test')");
 assertMuted('dead');
 nodes.restart.click();
 assertMuted('playing');
 nodes.pauseButton.click();
 nodes.home.click();
 assertMuted('menu');
 nodes.start.click();
 assertMuted('playing');

 nodes.sound.click();
 assert.equal(nodes.sound.textContent,'声音 ON');
 assert.equal(nodes.sound['aria-pressed'],'true');
 events['canvas:mousedown']({button:0});
 assert.equal(context.oscillators[1].frequency.events[0][1],880);
});

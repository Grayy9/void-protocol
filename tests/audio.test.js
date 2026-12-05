import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';
import {createSoundPlayer} from '../dist/platform/audio.js';
import {RecordingAudioContext} from './audio-runtime.js';

const cues=[
 ['overdrive',760,.22,'triangle',.04,1300],
 ['dodge',550,.12,'triangle',.025,180],
 ['capacitorArm',520,.1,'triangle',.025,920],
 ['pulse',110,.22,'triangle',.035,40],
 ['sectorWarning',520,.12,'triangle',.02,780],
 ['sectorRing',180,.15,'triangle',.018,540],
 ['sectorPulse',180,.15,'triangle',.018,90],
 ['dodgeEvade',850,.1,'triangle',.025,1200],
 ['damage',70,.2,'sawtooth',.06,30],
 ['counter',960,.12,'triangle',.035,360],
 ['slash',440,.15,'sawtooth',.05,110],
 ['parry',950,.07,'triangle',.03,500],
 ['hook',700,.15,'triangle',.04,250],
 ['deploy',180,.4,'sine',.05,600],
 ['precisionReload',880,.08,'triangle',.03,1200],
 ['reloadFinish',550,.08,'triangle',.03,800],
 ['reloadStart',220,.2,'triangle',.025,500],
 ['skill',240,.25,'sawtooth',.05,900],
 ['rifleFire',880,.12,'sawtooth',.035,90],
 ['rifleHit',480,.06,'triangle',.03,180],
 ['riftWarning',330,.18,'triangle',.025,880],
 ['enemyAttack',130,.12,'triangle',.012,50],
];

function soundPlayer(context=new RecordingAudioContext()){
 return {context,player:createSoundPlayer({createContext:()=>context})};
}

for(const [cue,frequency,duration,type,volume,end] of cues){
 test(`${cue} keeps its original waveform, envelope and timing`,()=>{
  const {context,player}=soundPlayer();
  player.play(cue);

  assert.equal(context.oscillators.length,1);
  assert.equal(context.gains.length,2);
  const [oscillator]=context.oscillators;
  const [envelope]=oscillator.connections;
  const [output]=envelope.connections;
  const finish=2+duration;
  assert.equal(oscillator.type,type);
  assert.deepEqual(oscillator.frequency.events,[['set',frequency,2],['ramp',end,finish]]);
  assert.deepEqual(envelope.gain.events,[['set',volume,2],['ramp',.001,finish]]);
  assert.deepEqual(oscillator.starts,[2]);
  assert.deepEqual(oscillator.stops,[finish]);
  assert.equal(output.gain.value,1);
  assert.deepEqual(output.gain.events,[]);
  assert.deepEqual([...output.connections],[context.destination]);
 });
}

test('unknown cues and boolean-normalized toggles stay lazy and disabled play stays silent',()=>{
 const context=new RecordingAudioContext();
 let constructions=0;
 const player=createSoundPlayer({createContext:()=>{constructions++;return context}});
 assert.equal(player.enabled,true);
 assert.throws(()=>{player.enabled=false},TypeError);
 player.play('missing');
 player.play('toString');
 player.play('__proto__');
 assert.equal(player.setEnabled(0),false);
 assert.equal(player.enabled,false);
 player.play('deploy');
 assert.equal(player.setEnabled('sound on'),true);
 assert.equal(player.enabled,true);
 assert.equal(constructions,0);
 player.play('dodge');
 player.play('dodge');
 assert.equal(constructions,1);
 assert.equal(context.oscillators.length,2);
});

test('overlapping voices use independent envelopes and share one output',()=>{
 const {context,player}=soundPlayer();
 player.play('deploy');
 context.currentTime=2.02;
 player.play('rifleFire');
 player.play('rifleHit');

 const [deploy,fire,hit]=context.oscillators;
 const [deployEnvelope,fireEnvelope,hitEnvelope]=context.oscillators.map(node=>[...node.connections][0]);
 assert.equal(new Set([deployEnvelope,fireEnvelope,hitEnvelope]).size,3);
 const [output]=deployEnvelope.connections;
 assert.deepEqual([...fireEnvelope.connections],[output]);
 assert.deepEqual([...hitEnvelope.connections],[output]);
 assert.deepEqual(fire.starts,[2.02]);
 assert.deepEqual(hit.starts,[2.02]);
 assert.deepEqual(deploy.stops,[2.4]);
 assert.deepEqual(deploy.disconnects,[]);
 assert.equal(context.gains.length,4);
});

test('mute at 20 ms disconnects the old output permanently and unmute waits for the next cue',()=>{
 const {context,player}=soundPlayer();
 player.play('deploy');
 const [deploy]=context.oscillators;
 const [envelope]=deploy.connections;
 const [output]=envelope.connections;
 context.currentTime=2.02;
 assert.equal(player.setEnabled(false),false);
 assert.equal(player.setEnabled(false),false);
 assert.deepEqual(output.disconnects,[2.02]);
 assert.equal(output.connections.size,0);
 assert.deepEqual(deploy.stops,[2.4]);
 player.play('dodge');
 assert.equal(player.setEnabled(true),true);
 assert.equal(player.setEnabled(true),true);
 assert.equal(context.oscillators.length,1);
 assert.equal(context.gains.length,2);
 assert.equal(output.connections.size,0);

 player.play('dodge');
 assert.equal(context.oscillators.length,2);
 assert.equal(context.gains.length,4);
 const [nextEnvelope]=context.oscillators[1].connections;
 const [nextOutput]=nextEnvelope.connections;
 assert.notEqual(nextOutput,output);
 assert.deepEqual([...nextOutput.connections],[context.destination]);
 player.setEnabled(true);
 assert.deepEqual(nextOutput.disconnects,[]);
 assert.equal(output.connections.size,0);
});

test('different players own separate contexts, mute choices and outputs',()=>{
 const first=soundPlayer(),second=soundPlayer();
 first.player.play('deploy');
 second.player.play('dodge');
 first.player.setEnabled(false);
 second.player.play('rifleFire');
 assert.equal(first.player.enabled,false);
 assert.equal(second.player.enabled,true);
 assert.equal(first.context.gains.filter(gain=>gain.connections.has(first.context.destination)).length,0);
 assert.equal(second.context.gains.filter(gain=>gain.connections.has(second.context.destination)).length,1);
 assert.equal(first.context.oscillators.length,1);
 assert.equal(second.context.oscillators.length,2);
});

test('onended disconnects only its own oscillator and envelope after an output switch',()=>{
 const {context,player}=soundPlayer();
 player.play('deploy');
 const [deploy]=context.oscillators;
 const [envelope]=deploy.connections;
 player.setEnabled(false);
 player.setEnabled(true);
 context.currentTime=2.3;
 player.play('dodge');
 const [,dodge]=context.oscillators;
 const [nextEnvelope]=dodge.connections;
 const [nextOutput]=nextEnvelope.connections;

 context.currentTime=2.4;
 deploy.onended();
 assert.deepEqual(deploy.disconnects,[2.4]);
 assert.deepEqual(envelope.disconnects,[2.4]);
 assert.equal(deploy.connections.size,0);
 assert.equal(envelope.connections.size,0);
 assert.deepEqual([...dodge.connections],[nextEnvelope]);
 assert.deepEqual([...nextEnvelope.connections],[nextOutput]);
 assert.deepEqual([...nextOutput.connections],[context.destination]);
});

test('onended still disconnects the envelope if oscillator cleanup fails',()=>{
 const {context,player}=soundPlayer();
 player.play('deploy');
 const [deploy]=context.oscillators;
 const [envelope]=deploy.connections;
 deploy.disconnect=()=>{throw new Error('oscillator disconnect failed')};
 assert.doesNotThrow(()=>deploy.onended());
 assert.equal(envelope.connections.size,0);
});

test('mute discards an output whose disconnect throws',()=>{
 const {context,player}=soundPlayer();
 player.play('deploy');
 const [envelope]=context.oscillators[0].connections;
 const [output]=envelope.connections;
 output.disconnect=()=>{throw new Error('output disconnect failed')};
 assert.equal(player.setEnabled(false),false);
 player.play('deploy');
 assert.equal(context.oscillators.length,1);
 assert.equal(player.setEnabled(true),true);
 player.play('dodge');
 const [nextEnvelope]=context.oscillators[1].connections;
 const [nextOutput]=nextEnvelope.connections;
 assert.notEqual(nextOutput,output);
 assert.deepEqual([...nextOutput.connections],[context.destination]);
});

test('a failed context factory can be retried without changing enabled',()=>{
 const context=new RecordingAudioContext();
 let attempts=0;
 const player=createSoundPlayer({createContext:()=>{
  if(++attempts===1)throw new Error('device unavailable');
  return context;
 }});
 assert.doesNotThrow(()=>player.play('deploy'));
 assert.equal(player.enabled,true);
 assert.equal(context.oscillators.length,0);
 player.play('dodge');
 assert.equal(attempts,2);
 assert.deepEqual(context.oscillators[0].starts,[2]);
});

test('a failed master connection is cleaned up before the next cue retries',()=>{
 class FailingOutputContext extends RecordingAudioContext {
  createGain(){
   const gain=super.createGain();
   if(this.gains.length===1)gain.connect=destination=>{
    gain.connections.add(destination);
    throw new Error('output connect failed');
   };
   return gain;
  }
 }
 const {context,player}=soundPlayer(new FailingOutputContext());
 assert.doesNotThrow(()=>player.play('deploy'));
 assert.equal(context.oscillators.length,0);
 assert.equal(context.gains[0].connections.size,0);
 player.play('dodge');
 const [envelope]=context.oscillators[0].connections;
 assert.deepEqual([...envelope.connections],[context.gains[1]]);
 assert.deepEqual([...context.gains[1].connections],[context.destination]);
});

test('a failed voice construction releases the partial voice and preserves other voices',()=>{
 class FailingGainContext extends RecordingAudioContext {
  createGain(){
   if(this.oscillators.length===2)throw new Error('envelope unavailable');
   return super.createGain();
  }
 }
 const {context,player}=soundPlayer(new FailingGainContext());
 player.play('deploy');
 assert.doesNotThrow(()=>player.play('rifleFire'));
 const [deploy,failed]=context.oscillators;
 assert.deepEqual(failed.disconnects,[2]);
 assert.deepEqual(failed.starts,[]);
 assert.deepEqual(deploy.disconnects,[]);
 player.play('dodge');
 assert.deepEqual(context.oscillators[2].starts,[2]);
});

test('a failed stop schedule disconnects the partial voice and tries to stop its oscillator',()=>{
 class FailingStopContext extends RecordingAudioContext {
  createOscillator(){
   const oscillator=super.createOscillator();
   if(this.oscillators.length===2){
    const stop=oscillator.stop.bind(oscillator);
    oscillator.stop=time=>{
     if(time!==undefined)throw new Error('stop scheduling failed');
     stop();
    };
   }
   return oscillator;
  }
 }
 const {context,player}=soundPlayer(new FailingStopContext());
 player.play('deploy');
 context.currentTime=2.02;
 assert.doesNotThrow(()=>player.play('rifleFire'));
 const [deploy,failed]=context.oscillators;
 assert.deepEqual(failed.starts,[2.02]);
 assert.deepEqual(failed.stops,[0]);
 assert.deepEqual(failed.disconnects,[2.02]);
 assert.deepEqual(context.gains[2].disconnects,[2.02]);
 assert.equal(context.gains[2].connections.size,0);
 assert.deepEqual(deploy.stops,[2.4]);
 assert.deepEqual(deploy.disconnects,[]);
 player.play('dodge');
 assert.deepEqual(context.oscillators[2].starts,[2.02]);
});

test('play replaces a closed context and establishes a separate output',()=>{
 const initial=new RecordingAudioContext(),replacement=new RecordingAudioContext();
 const contexts=[initial,replacement];
 const player=createSoundPlayer({createContext:()=>contexts.shift()});
 player.play('deploy');
 initial.state='closed';
 replacement.currentTime=8;
 player.play('rifleFire');
 player.play('rifleHit');
 assert.equal(initial.oscillators.length,1);
 assert.deepEqual(replacement.oscillators.map(voice=>voice.starts),[[8],[8]]);
 const [envelope]=replacement.oscillators[0].connections;
 const [output]=envelope.connections;
 assert.deepEqual([...output.connections],[replacement.destination]);
 assert.equal(contexts.length,0);
});

test('a synchronous resume failure is isolated and retried at the next cue',()=>{
 const {context,player}=soundPlayer();
 context.state='suspended';
 context.resume=()=>{throw new Error('resume failed synchronously')};
 assert.doesNotThrow(()=>player.play('deploy'));
 assert.equal(player.enabled,true);
 assert.equal(context.oscillators.length,0);
 context.resume=RecordingAudioContext.prototype.resume;
 player.play('dodge');
 assert.equal(context.state,'running');
 assert.deepEqual(context.oscillators[0].starts,[2]);
});

test('resume rejection discards the failed cue before the next cue at the same audio time',async()=>{
 const {context,player}=soundPlayer();
 context.state='suspended';
 let attempts=0;
 context.resume=()=>{
  if(++attempts===1)return Promise.reject(new Error('resume refused'));
  return RecordingAudioContext.prototype.resume.call(context);
 };
 player.play('deploy');
 const [deploy]=context.oscillators;
 assert.deepEqual(deploy.starts,[2]);
 const [deployEnvelope]=deploy.connections;
 const [output]=deployEnvelope.connections;
 await setImmediate();

 assert.equal(player.enabled,true);
 player.play('dodge');
 assert.equal(attempts,2);
 const [,dodge]=context.oscillators;
 assert.deepEqual(dodge.starts,[2]);
 assert.deepEqual(dodge.frequency.events,[['set',550,2],['ramp',180,2.12]]);
 const [dodgeEnvelope]=dodge.connections;
 assert.equal(deploy.connections.size,0);
 assert.equal(deployEnvelope.connections.size,0);
 assert.deepEqual([...dodgeEnvelope.connections],[output]);
 assert.deepEqual([...output.connections],[context.destination]);
});

test('late rejection after mute and unmute cleans only its own voice',async()=>{
 const {context,player}=soundPlayer();
 let reject;
 const resume=new Promise((resolve,fail)=>{reject=fail});
 context.state='suspended';
 context.resume=()=>resume;
 player.play('deploy');
 const [deploy]=context.oscillators;
 const [deployEnvelope]=deploy.connections;
 const [previousOutput]=deployEnvelope.connections;

 player.setEnabled(false);
 player.setEnabled(true);
 context.state='running';
 player.play('dodge');
 const [,dodge]=context.oscillators;
 const [dodgeEnvelope]=dodge.connections;
 const [output]=dodgeEnvelope.connections;
 reject(new Error('resume refused'));
 await setImmediate();

 assert.equal(deploy.connections.size,0);
 assert.equal(deployEnvelope.connections.size,0);
 assert.equal(previousOutput.connections.size,0);
 assert.deepEqual([...dodgeEnvelope.connections],[output]);
 assert.deepEqual([...output.connections],[context.destination]);
});

test('a pending resume schedules synchronously and does not replay after mute and unmute',async()=>{
 const {context,player}=soundPlayer();
 let resolve;
 const promise=new Promise(done=>{resolve=done});
 context.state='suspended';
 context.resume=()=>promise;
 player.play('deploy');
 const [deploy]=context.oscillators;
 assert.deepEqual(deploy.starts,[2]);
 const [envelope]=deploy.connections;
 const [output]=envelope.connections;
 context.currentTime=2.02;
 player.setEnabled(false);
 player.setEnabled(true);
 context.state='running';
 resolve();
 await setImmediate();

 assert.equal(context.oscillators.length,1);
 assert.equal(context.gains.length,2);
 assert.deepEqual(output.disconnects,[2.02]);
 assert.equal(output.connections.size,0);
 player.play('rifleFire');
 assert.equal(context.oscillators.length,2);
 assert.equal(output.connections.size,0);
});

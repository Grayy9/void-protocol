const cues={
 overdrive:[760,.22,'triangle',.04,1300],
 dodge:[550,.12,'triangle',.025,180],
 capacitorArm:[520,.1,'triangle',.025,920],
 pulse:[110,.22,'triangle',.035,40],
 sectorWarning:[520,.12,'triangle',.02,780],
 sectorRing:[180,.15,'triangle',.018,540],
 sectorPulse:[180,.15,'triangle',.018,90],
 dodgeEvade:[850,.1,'triangle',.025,1200],
 damage:[70,.2,'sawtooth',.06,30],
 counter:[960,.12,'triangle',.035,360],
 slash:[440,.15,'sawtooth',.05,110],
 parry:[950,.07,'triangle',.03,500],
 hook:[700,.15,'triangle',.04,250],
 deploy:[180,.4,'sine',.05,600],
 precisionReload:[880,.08,'triangle',.03,1200],
 reloadFinish:[550,.08,'triangle',.03,800],
 reloadStart:[220,.2,'triangle',.025,500],
 skill:[240,.25,'sawtooth',.05,900],
 rifleFire:[880,.12,'sawtooth',.035,90],
 rifleHit:[480,.06,'triangle',.03,180],
 riftWarning:[330,.18,'triangle',.025,880],
 enemyAttack:[130,.12,'triangle',.012,50],
};

function disconnect(node){
 try{node?.disconnect()}catch{}
}

function createOutput(context){
 const gain=context.createGain();
 try{
  gain.gain.value=1;
  gain.connect(context.destination);
  return gain;
 }catch(error){
  disconnect(gain);
  throw error;
 }
}

function playVoice(context,output,[frequency,duration,type,volume,end]){
 let oscillator,envelope,started=false;
 const cleanup=()=>{
  disconnect(oscillator);
  disconnect(envelope);
  oscillator=undefined;
  envelope=undefined;
 };
 const discard=()=>{
  const voice=oscillator;
  cleanup();
  if(started){try{voice?.stop()}catch{}}
 };
 try{
  oscillator=context.createOscillator();
  envelope=context.createGain();
  const startAt=context.currentTime,stopAt=startAt+duration;
  oscillator.type=type;
  oscillator.frequency.setValueAtTime(frequency,startAt);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20,end),stopAt);
  envelope.gain.setValueAtTime(volume,startAt);
  envelope.gain.exponentialRampToValueAtTime(.001,stopAt);
  oscillator.connect(envelope);
  envelope.connect(output);
  oscillator.start(startAt);
  started=true;
  oscillator.stop(stopAt);
  oscillator.onended=cleanup;
  return discard;
 }catch{
  discard();
 }
}

export function createSoundPlayer({createContext}){
 let enabled=true,context,output;

 function play(cue){
  if(!enabled||typeof cue!=='string'||!Object.hasOwn(cues,cue))return;
  try{
   if(context?.state==='closed'){
    context=undefined;
    output=undefined;
   }
   if(!context)context=createContext();
   let discardVoice;
   if(context.state==='suspended')Promise.resolve(context.resume()).catch(()=>discardVoice?.());
   output??=createOutput(context);
   discardVoice=playVoice(context,output,cues[cue]);
  }catch{}
 }

 function setEnabled(value){
  const next=Boolean(value);
  if(next===enabled)return enabled;
  enabled=next;
  if(!enabled){
   const previousOutput=output;
   output=undefined;
   disconnect(previousOutput);
  }
  return enabled;
 }

 return {play,setEnabled,get enabled(){return enabled}};
}

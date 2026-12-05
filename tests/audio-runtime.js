function parameter(){
 const events=[];
 return {
  value:1,
  events,
  setValueAtTime(value,time){events.push(['set',value,time])},
  exponentialRampToValueAtTime(value,time){events.push(['ramp',value,time])},
 };
}

export class RecordingAudioContext {
 state='running';
 currentTime=2;
 destination={};
 oscillators=[];
 gains=[];

 node(){
  const connections=new Set(),disconnects=[];
  return {
   connections,
   disconnects,
   connect(target){connections.add(target)},
   disconnect:()=>{disconnects.push(this.currentTime);connections.clear()},
  };
 }

 createGain(){
  const gain={...this.node(),gain:parameter()};
  this.gains.push(gain);
  return gain;
 }

 createOscillator(){
  const oscillator={
   ...this.node(),
   frequency:parameter(),
   onended:null,
   starts:[],
   stops:[],
   start(time){this.starts.push(time??0)},
   stop(time){this.stops.push(time??0)},
  };
  this.oscillators.push(oscillator);
  return oscillator;
 }

 resume(){
  this.state='running';
  return Promise.resolve();
 }
}

const tacticalKinds=[
 {id:'relay',name:'跃迁继电器',reward:'coolant',prompt:'靠近并按 F 启动',color:'#8ecbff'},
 {id:'stabilizer',name:'裂隙稳压器',reward:'shield',prompt:'靠近并按 F 启动',color:'#d6a8ff'},
 {id:'salvage',name:'应急补给舱',reward:'repair',prompt:'靠近并按 F 启动',color:'#93ffe6'}
];
export const TACTICAL_RADIUS=2.8;
export const TACTICAL_CHANNEL=2.5;
export const TACTICAL_DURATION=45;

export function createTacticalEvent(wave,x,z){
 if(wave<2)return null;
 const kind=tacticalKinds[(wave-2)%tacticalKinds.length];
 return{...kind,wave,x,z,radius:TACTICAL_RADIUS,channel:TACTICAL_CHANNEL,progress:0,remaining:TACTICAL_DURATION,status:'available',rewardClaimed:false};
}

export function tacticalDistance(event,player){
 if(!event||!player)return Infinity;
 return Math.hypot(event.x-player.x,event.z-player.z);
}

export function beginTacticalEvent(event,player){
 if(!event||event.status!=='available'||tacticalDistance(event,player)>event.radius)return false;
 event.status='charging';
 return true;
}

export function advanceTacticalEvent(event,player,dt){
 if(!event||event.status==='complete'||event.status==='expired')return{completed:false,expired:false};
 const elapsed=Math.min(event.remaining,Math.max(0,Number(dt)||0));
 event.remaining=Math.max(0,event.remaining-elapsed);
 if(event.status==='charging'){
  if(tacticalDistance(event,player)<=event.radius)event.progress=Math.min(event.channel,event.progress+elapsed);
  else event.progress=Math.max(0,event.progress-elapsed*1.8);
  if(event.progress>=event.channel){event.status='complete';event.progress=event.channel;return{completed:true,expired:false}}
 }
 if(event.remaining<=0){event.status='expired';event.progress=0;return{completed:false,expired:true}}
 return{completed:false,expired:false};
}

export function tacticalLabel(event,player){
 if(!event)return'';
 if(event.status==='complete')return '已完成 · 补给已接入';
 if(event.status==='expired')return '已失效 · 继续清场';
 const distance=tacticalDistance(event,player);
 if(event.status==='charging')return distance>event.radius?'返回范围 · 进度回退':'启动中 '+Math.max(0,event.channel-event.progress).toFixed(1)+'s';
 return distance<=event.radius?event.prompt:'距终端 '+distance.toFixed(1)+'m';
}

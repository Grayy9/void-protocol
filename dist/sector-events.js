import {blocked,hasSight} from './combat.js';

const events={
 dock:{kind:'lane',name:'装卸磁轨',cue:'横扫磁轨预警',counterplay:'离开黄色横线，或躲到货箱后',color:'#ffd16f',damage:18,width:1.25},
 reactor:{kind:'burst',name:'冷却阀喷发',cue:'热排口即将喷发',counterplay:'离开橙色圆区，或躲到掩体后',color:'#ff9c58',damage:23,radius:4.2},
 rift:{kind:'pull',name:'裂隙引力潮',cue:'引力潮即将增强',counterplay:'离开紫色力场，掩体可截断牵引',color:'#c79bff',radius:4.1,duration:1.6,force:2.5},
 ice:{kind:'shards',name:'晶簇坠击',cue:'上方晶簇锁定落点',counterplay:'穿过三枚晶体的间隙，或借采掘设备遮挡',color:'#9deaff',damage:24,radius:1.05},
 garden:{kind:'slow',name:'孢子云扩散',cue:'绿色孢子云即将扩散',counterplay:'离开绿雾；范围内敌我都会减速',color:'#beef8d',radius:3.8,duration:3.6},
 ruins:{kind:'ring',name:'星仪共鸣环',cue:'共鸣脉冲即将扩散',counterplay:'离开金色环带，或躲到石台后',color:'#f5d090',damage:22,radius:4.2,thickness:.95}
};
export const SECTOR_EVENT_WARNING=1.4;
const FIRST_DELAY=7,REPEAT_DELAY=11.5;

export function createSectorEvent(sectorId,wave){
 const definition=events[sectorId];
 if(!definition||!Number.isFinite(wave)||wave<2)return null;
 const damage=definition.damage?Math.min(40,definition.damage+Math.min(16,Math.floor(wave-2)*.8)):0;
 return{...definition,sectorId,wave,phase:'cooldown',remaining:FIRST_DELAY,damage,target:null,cycle:0};
}

export function advanceSectorEvent(event,dt,player){
 if(!event)return{warning:false,impact:false,finished:false};
 event.remaining=Math.max(0,event.remaining-Math.max(0,Number(dt)||0));
 if(event.remaining>1e-8)return{warning:false,impact:false,finished:false};
 if(event.phase==='cooldown'){
  if(event.kind==='lane')event.target={x:0,z:player.z};
  else if(event.kind==='ring'){
   const yaw=Number.isFinite(player.yaw)?player.yaw:0;
   event.target={x:player.x+Math.sin(yaw)*event.radius,z:player.z+Math.cos(yaw)*event.radius};
  }else event.target={x:player.x,z:player.z};
  if(event.kind==='shards')event.target.x=Math.max(-18,Math.min(18,event.target.x));
  event.phase='warning';event.remaining=SECTOR_EVENT_WARNING;
  return{warning:true,impact:false,finished:false};
 }
 if(event.phase==='warning'){
  event.phase='active';event.remaining=event.duration||.48;
  return{warning:false,impact:true,finished:false};
 }
 event.phase='cooldown';event.remaining=REPEAT_DELAY;event.target=null;event.cycle++;
 return{warning:false,impact:false,finished:true};
}

export function sectorEventAffects(event,actor,covers=[]){
 if(!event||!actor||!event.target||!['warning','active'].includes(event.phase))return false;
 let inArea=false,visible=false;
 if(event.kind==='lane'){
  inArea=Math.abs(actor.z-event.target.z)<=event.width;
  visible=hasSight({x:-23.2,z:event.target.z},actor,covers);
 }else{
  if(event.kind==='shards'){
   for(const offset of [-2.4,0,2.4]){
    const point={x:event.target.x+offset,z:event.target.z},distance=Math.hypot(actor.x-point.x,actor.z-point.z);
    if(distance<=event.radius&&hasSight(point,actor,covers)){inArea=true;visible=true;break}
   }
  }else{
   const distance=Math.hypot(actor.x-event.target.x,actor.z-event.target.z);
   inArea=event.kind==='ring'?Math.abs(distance-event.radius)<=event.thickness:distance<=event.radius;
   visible=hasSight(event.target,actor,covers);
  }
 }
 return inArea&&visible;
}

export function sectorEventMoveScale(event,actor,covers=[]){
 return event?.kind==='slow'&&event.phase==='active'&&sectorEventAffects(event,actor,covers) ? .58 : 1;
}

export function pullFromSectorEvent(event,actor,dt,covers=[]){
 if(event?.kind!=='pull'||event.phase!=='active'||!sectorEventAffects(event,actor,covers))return{x:actor.x,z:actor.z};
 const dx=event.target.x-actor.x,dz=event.target.z-actor.z,distance=Math.hypot(dx,dz)||1,step=Math.min(distance,event.force*Math.max(0,Number(dt)||0));
 const x=actor.x+dx/distance*step,z=actor.z+dz/distance*step;
 return blocked(x,z,covers,.65)?{x:actor.x,z:actor.z}:{x,z};
}

export function drawSectorEvent(event,{line,polygon,groundRing},time=0){
 if(!event?.target||!['warning','active'].includes(event.phase))return;
 const warning=event.phase==='warning',color=event.color,pulse=.92+Math.sin(time*8)*.08;
 if(event.kind==='lane'){
  const z=event.target.z,w=event.width;
  polygon([[-23.2,.09,z-w],[23.2,.09,z-w],[23.2,.09,z+w],[-23.2,.09,z+w]],warning?color+'30':color+'50');
  line([-23.2,.11,z-w], [23.2,.11,z-w],color,warning?2:4,true);
  line([-23.2,.11,z+w], [23.2,.11,z+w],color,warning?2:4,true);
  line([-23.2,.12,z],[23.2,.12,z],warning?'#fff7d9':color,1,true);
  for(let x=-20;x<23;x+=4){line([x-.6,.14,z-.4],[x,.14,z],color,2,true);line([x,.14,z],[x-.6,.14,z+.4],color,2,true)}
  return;
 }
 if(event.kind==='ring'){
  groundRing(event.target.x,event.target.z,event.radius+event.thickness,color,warning?2:4);
  groundRing(event.target.x,event.target.z,event.radius-event.thickness,color,warning?1:2);
  groundRing(event.target.x,event.target.z,event.radius,warning?color:'#fff1bd',warning?1:3);
  return;
 }
 if(event.kind==='shards'){
  for(const offset of [-2.4,0,2.4]){
   const x=event.target.x+offset;
   groundRing(x,event.target.z,event.radius,color,warning?2:4);
   line([x,.1,event.target.z],[x,warning?8:4,event.target.z],warning?color:'#fff',warning?3:8,true);
   const h=warning?3:1.2;
   polygon([[x-.25,h,event.target.z],[x,h+.9,event.target.z],[x+.25,h,event.target.z],[x,h-.6,event.target.z]],color,true);
  }
  return;
 }
 groundRing(event.target.x,event.target.z,event.radius,color,warning?2:4);
 groundRing(event.target.x,event.target.z,.55*(warning?pulse:1),warning?'#fff':color,2);
 for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
  const r=event.radius*.78;
  line([event.target.x+Math.sin(angle)*r,.1,event.target.z+Math.cos(angle)*r],[event.target.x+Math.sin(angle)*(r+.5),.1,event.target.z+Math.cos(angle)*(r+.5)],color,2,true);
 }
 if(!warning){
  if(event.kind==='burst')line([event.target.x,.1,event.target.z],[event.target.x,6,event.target.z],'#fff0c0',12,true);
  for(let i=0;i<8;i++){
   const angle=i*Math.PI/4+time*.6,r=event.radius*(event.kind==='pull'?.8:.65),x=event.target.x+Math.sin(angle)*r,z=event.target.z+Math.cos(angle)*r;
   if(event.kind==='pull')line([x,.25,z],[event.target.x+Math.sin(angle-.4)*r*.3,.8,event.target.z+Math.cos(angle-.4)*r*.3],color,2,true);
   else if(event.kind==='slow'){
    const y=.6+Math.sin(time*2+i)*.25;
    polygon([[x-.15,y,z],[x,y+.22,z],[x+.15,y,z],[x,y-.22,z]],color+'99',true);
   }
  }
 }
}

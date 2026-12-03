import {blocked,rayBox,sweepMovingCircle,hasSight} from './combat.js';

export function advanceCharge(enemy,player,dt,covers,playerFrom=player,drift={x:0,z:0}){
 // Environmental drift is a displacement over dt, concurrent with the charge.
 const dash=enemy.dash,elapsed=Math.min(dt,dash.remaining);
 const vx=dash.dx*18+(dt>0?drift.x/dt:0),vz=dash.dz*18+(dt>0?drift.z/dt:0),speed=Math.hypot(vx,vz);
 const dx=speed>0?vx/speed:0,dz=speed>0?vz/speed:0,distance=elapsed*speed;
 const wall=Math.min(Infinity,...covers.map(b=>rayBox(enemy.x,enemy.z,dx,dz,{...b,w:b.w+1.4,d:b.d+1.4})));
 const edgeX=dx>1e-8?(23.2-enemy.x)/dx:dx< -1e-8?(-23.2-enemy.x)/dx:Infinity;
 const edgeZ=dz>1e-8?(48-enemy.z)/dz:dz< -1e-8?(-17-enemy.z)/dz:Infinity;
 const limit=blocked(enemy.x,enemy.z,covers,.7)?0:Math.max(0,Math.min(wall,edgeX,edgeZ));
 const collided=limit<=distance,travel=collided?Math.max(0,limit-1e-6):distance;
 const x=enemy.x+dx*travel,z=enemy.z+dz*travel;
 // Only the simultaneous paths before the charge stops can cause contact.
 const duration=speed>0?Math.min(elapsed,limit/speed):elapsed,portion=dt>0?duration/dt:0;
 const target={x:playerFrom.x+(player.x-playerFrom.x)*portion,z:playerFrom.z+(player.z-playerFrom.z)*portion};
 const fraction=sweepMovingCircle(enemy.x,enemy.z,enemy.x+vx*duration,enemy.z+vz*duration,playerFrom,target,1.4);
 const contactTime=fraction*duration,at=dt>0?contactTime/dt:0;
 const contactPlayer={x:playerFrom.x+(player.x-playerFrom.x)*at,z:playerFrom.z+(player.z-playerFrom.z)*at};
 const contact={x:enemy.x+vx*contactTime,z:enemy.z+vz*contactTime};
 const hit=!dash.hit&&Number.isFinite(fraction)&&hasSight(contact,contactPlayer,covers);
 return{x,z,hit,contactTime:hit?contactTime:0,contact:hit?contact:null,done:collided||elapsed>=dash.remaining};
}

export function planAttack(e,player){const index=e.attackIndex||0;e.attackIndex=index+1;const rage=e.type==='boss'&&e.hp<e.maxHp*.5;const distance=Math.hypot(player.x-e.x,player.z-e.z);let kind=(e.type==='grunt'||e.type==='weaver')?'burst':e.type==='elite'?['snipe','dash'][index%2]:e.type==='drone'?['rocket','fan'][index%2]:e.type==='mini'?['fan','burst','bombard'][index%3]:['ring','bombard','fan','rocket'][index%4];if(distance<2.6)kind='melee';const configs={rocket:['追踪导弹',1.25,'#75e5ff',0],burst:['三连点射',.45,'#ff7299',0],snipe:['狙击锁定',1.1,'#ffe78b',0],dash:['相位冲锋',.9,'#ff9c56',1.1],fan:['扇形弹幕',.85,'#d68aff',0],ring:['星环弹幕',1.2,'#ff7dce',0],bombard:['轨道轰炸',1.65,'#ff5a68',3.1],melee:['近身震击',.65,'#ffb464',2.8]};const [name,windup,color,radius]=configs[kind];return{kind,name,windup,remaining:windup,color,radius,rage,target:{x:kind==='melee'?e.x:player.x,z:kind==='melee'?e.z:player.z},origin:{x:e.x,z:e.z}}}
export function attackOrder(enemies,cursor=0){const count=enemies.length;if(!count)return[];const start=((cursor%count)+count)%count;return Array.from({length:count},(_,offset)=>(start+offset)%count)}
export function releaseAttack(e,a){const angle=Math.atan2(a.target.x-e.x,a.target.z-e.z),shots=[],count=a.kind==='rocket'?(a.rage?4:2):a.kind==='burst'?3:a.kind==='snipe'?1:a.kind==='fan'?(a.rage?9:5):a.kind==='ring'?(a.rage?22:14):0,speed=a.kind==='rocket'?7:a.kind==='snipe'?26:a.kind==='ring'?8:12;for(let i=0;i<count;i++){const heading=a.kind==='ring'?i*Math.PI*2/count:angle+(a.kind==='fan'||a.kind==='rocket'?(i-(count-1)/2)*.16:0);shots.push({x:e.x,y:1.5,z:e.z,vx:Math.sin(heading)*speed,vz:Math.cos(heading)*speed,source:a.name,homing:a.kind==='rocket',damage:e.damage*(a.kind==='burst'?.65:a.kind==='snipe'?1.4:1),life:7,delay:a.kind==='burst'?i*.16:0,color:a.color})}return shots}

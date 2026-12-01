import {blocked,rayBox} from './combat.js';

const DODGE_DURATION=.18,DODGE_DISTANCE=3.6,DODGE_COOLDOWN=4;

export function createDodge(){return{remaining:0,cooldown:0,dx:0,dz:0,evaded:false,counterUntil:0}}
export function clearDodge(dodge){Object.assign(dodge,createDodge())}

export function registerDodgeEvade(dodge,hitAt){
 if(dodge.evaded)return false;
 dodge.evaded=true;dodge.counterUntil=hitAt+3;
 return true;
}
export function dodgeCounterRemaining(dodge,now){const remaining=dodge.counterUntil-now;return remaining>1e-8?remaining:0}
export function consumeDodgeCounter(dodge,now){const scale=dodgeCounterRemaining(dodge,now)>0?1.5:1;dodge.counterUntil=0;return scale}

export function beginDodge(dodge,player,forward=0,strafe=0){
 if(dodge.remaining>0||dodge.cooldown>1e-8)return false;
 if(!forward&&!strafe)forward=1;
 const length=Math.hypot(forward,strafe);
 dodge.dx=(Math.sin(player.yaw)*forward+Math.cos(player.yaw)*strafe)/length;
 dodge.dz=(Math.cos(player.yaw)*forward-Math.sin(player.yaw)*strafe)/length;
 dodge.remaining=DODGE_DURATION;dodge.cooldown=DODGE_COOLDOWN;dodge.evaded=false;
 return true;
}

export function advanceDodge(dodge,player,dt,covers){
 const elapsed=Number.isFinite(dt)?Math.max(0,dt):0;
 dodge.cooldown=Math.max(0,dodge.cooldown-elapsed);
 const phaseTime=Math.min(dodge.remaining,elapsed),speed=DODGE_DISTANCE/DODGE_DURATION,distance=phaseTime*speed;
 if(distance<=0)return{x:player.x,z:player.z,phaseTime:0};
 // Sweep against the player's padded cover bounds, including corners between samples.
 const wall=Math.min(Infinity,...covers.map(b=>rayBox(player.x,player.z,dodge.dx,dodge.dz,{...b,w:b.w+.8,d:b.d+.8})));
 const edgeX=dodge.dx>1e-8?(23.2-player.x)/dodge.dx:dodge.dx< -1e-8?(-23.2-player.x)/dodge.dx:Infinity;
 const edgeZ=dodge.dz>1e-8?(48-player.z)/dodge.dz:dodge.dz< -1e-8?(-17-player.z)/dodge.dz:Infinity;
 const limit=blocked(player.x,player.z,covers)?0:Math.max(0,Math.min(wall,edgeX,edgeZ));
 const collided=limit<=distance,travel=collided?Math.max(0,limit-1e-6):distance;
 dodge.remaining=collided?0:Math.max(0,dodge.remaining-elapsed);
 if(dodge.remaining<1e-8)dodge.remaining=0;
 return{x:player.x+dodge.dx*travel,z:player.z+dodge.dz*travel,phaseTime:Math.min(phaseTime,limit/speed)};
}

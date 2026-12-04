import {blocked} from './combat.js';
import {advanceDodge} from './dodge.js';
import {hookStep} from './blade.js';
import {sectorEventMoveScale,pullFromSectorEvent} from './sector-events.js';

// Preserve axis sliding, but clip the entire segment rather than its endpoint.
function walkAxis(player,axis,delta,covers){
 const other=axis==='x'?'z':'x',size=axis==='x'?'w':'d',cross=axis==='x'?'d':'w';
 const start=player[axis],low=axis==='x'?-23.2:-17,high=axis==='x'?23.2:48;
 let end=Math.max(low,Math.min(high,start+delta));
 for(const cover of covers){
  if(Math.abs(player[other]-cover[other])>=cover[cross]/2+.4)continue;
  const near=cover[axis]-cover[size]/2-.4,far=cover[axis]+cover[size]/2+.4;
  if(delta>0&&start<=near&&end>=near)end=Math.max(start,near-1e-8);
  else if(delta<0&&start>=far&&end<=far)end=Math.min(start,far+1e-8);
 }
 // Keep the existing recovery rule for an actor already inside an obstacle.
 return blocked(axis==='x'?end:player.x,axis==='z'?end:player.z,covers)?start:end;
}

// Shared by contact prediction and simulation; previews never mutate live state.
export function playerMovement(player,keys,speedScale,event,covers,dodge,grapple,dt){
 const next={...player},nextDodge={...dodge};
 if(keys.ArrowLeft)next.yaw-=dt*1.8;
 if(keys.ArrowRight)next.yaw+=dt*1.8;
 const forward=Number(!!(keys.KeyW||keys.ArrowUp))-Number(!!(keys.KeyS||keys.ArrowDown));
 const strafe=Number(!!keys.KeyD)-Number(!!keys.KeyA),length=Math.hypot(forward,strafe)||1;
 const speed=(keys.ShiftLeft?8:5)*speedScale*sectorEventMoveScale(event,next,covers)*dt/length;
 const vx=(Math.sin(next.yaw)*forward+Math.cos(next.yaw)*strafe)*speed;
 const vz=(Math.cos(next.yaw)*forward-Math.sin(next.yaw)*strafe)*speed;
 let walkTime=Infinity;
 const wasDodging=nextDodge.remaining>0,phase=advanceDodge(nextDodge,next,dt,covers);
 if(wasDodging){next.x=phase.x;next.z=phase.z}
 else{
  for(const [axis,delta] of [['x',vx],['z',vz]]){
   const end=walkAxis(next,axis,delta,covers),travel=Math.abs(end-next[axis]);
   if(end!==next[axis]+delta&&travel>0&&travel<Math.abs(delta))walkTime=Math.min(walkTime,dt*travel/Math.abs(delta));
   next[axis]=end;
  }
 }
 if(event?.kind==='pull'&&event.phase==='active')Object.assign(next,pullFromSectorEvent(event,next,dt,covers));
 let nextGrapple=grapple;
 if(grapple){const hook=hookStep(next,grapple,dt,covers);next.x=hook.x;next.z=hook.z;if(hook.done)nextGrapple=null}
 return{player:next,dodge:nextDodge,grapple:nextGrapple,wasDodging,phaseTime:phase.phaseTime,walkTime,walk:forward||strafe?dt*(keys.ShiftLeft?14:9):0};
}

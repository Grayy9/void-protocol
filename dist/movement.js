import {blocked} from './combat.js';
import {advanceDodge} from './dodge.js';
import {hookStep} from './blade.js';
import {sectorEventMoveScale,pullFromSectorEvent} from './sector-events.js';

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
 const wasDodging=nextDodge.remaining>0,phase=advanceDodge(nextDodge,next,dt,covers);
 if(wasDodging){next.x=phase.x;next.z=phase.z}
 else{
  if(!blocked(next.x+vx,next.z,covers))next.x+=vx;
  if(!blocked(next.x,next.z+vz,covers))next.z+=vz;
 }
 if(event?.kind==='pull'&&event.phase==='active')Object.assign(next,pullFromSectorEvent(event,next,dt,covers));
 let nextGrapple=grapple;
 if(grapple){const hook=hookStep(next,grapple,dt,covers);next.x=hook.x;next.z=hook.z;if(hook.done)nextGrapple=null}
 return{player:next,dodge:nextDodge,grapple:nextGrapple,wasDodging,phaseTime:phase.phaseTime,walk:forward||strafe?dt*(keys.ShiftLeft?14:9):0};
}

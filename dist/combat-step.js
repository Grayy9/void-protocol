import {rayBox,sweepMovingCircle} from './combat.js';
import {sweepSlash} from './blade.js';
import {steerRocket} from './expansion.js';
import {advanceTacticalEvent} from './tactical.js';
import {lootContact} from './loot.js';

export function forecastCombatStep(maxSeconds,snapshot,projectMovement,projectCharge){
 const {player,role,shooting,shotCD,reloading,dodgeRemaining,slashTime,slashRange,sectorEvent,capacitors,riftBoundarySeconds,enemies,tacticalEvent,loot,bolts,covers}=snapshot;
 let step=maxSeconds;
 const boundary=seconds=>{if(Number.isFinite(seconds))step=Math.min(step,Math.max(1e-8,seconds))};
 const previewMovement=()=>{
  while(true){
   const motion=projectMovement(step);
   const contact=Math.min(motion.wasDodging?motion.phaseTime:Infinity,motion.walkTime);
   if(contact>=step||step<=1e-8)return motion;
   boundary(contact);
  }
 };
 if(shooting&&shotCD>0)boundary(shotCD);
 if(shooting&&reloading>0)boundary(reloading);
 if(dodgeRemaining>0)boundary(dodgeRemaining);
 if(role==='blade'&&slashTime>0)boundary(slashTime);
 // Attraction curves both paths; resolve its short active phase more finely.
 if(sectorEvent?.kind==='pull'&&sectorEvent.phase==='active')boundary(1/240);
 for(const tank of capacitors)if(tank.status==='arming')boundary(tank.remaining);if(sectorEvent)boundary(sectorEvent.remaining);
 boundary(riftBoundarySeconds);
 previewMovement();
 for(const e of enemies){
  if(e.hp<=0)continue;
  if(e.attack)boundary(e.attack.remaining);
  if(e.dash){
   boundary(e.dash.remaining);
   if(!e.dash.hit){
    const motion=previewMovement(),charge=projectCharge(e,motion.player,step,player);
    if(charge.hit)boundary(charge.contactTime);
   }
  }
 }
 if(tacticalEvent&&['available','charging'].includes(tacticalEvent.status)){
  boundary(tacticalEvent.remaining);
  const motion=previewMovement(),result=advanceTacticalEvent({...tacticalEvent},motion.player,step,player);
  if(result.completed)boundary(result.completedAt);
 }
 for(const item of loot){
  if(item.life<=0)continue;
  boundary(item.life);const motion=previewMovement(),duration=step;
  boundary(lootContact(item,player,motion.player)*duration);
 }
 for(const b of bolts){
  if(b.life<=0)continue;
  if(b.delay>0){boundary(b.delay);continue}
  boundary(b.life);
  const motion=previewMovement(),duration=step;
  const velocity=b.homing&&b.life>4?steerRocket(b,motion.player,step):b,speed=Math.hypot(velocity.vx,velocity.vz);
  boundary(sweepMovingCircle(b.x,b.z,b.x+velocity.vx*duration,b.z+velocity.vz*duration,player,motion.player)*duration);
  if(role==='blade'&&slashTime>0)boundary(sweepSlash(player,motion.player,b,{x:b.x+velocity.vx*duration,z:b.z+velocity.vz*duration},covers,slashRange)*duration);
  if(speed>0){
   for(const cover of covers)boundary(rayBox(b.x,b.z,velocity.vx/speed,velocity.vz/speed,cover)/speed);
  }
 }
 return step;
}

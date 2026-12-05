export {sectors,sectorForWave} from './battlefields.js';
export function steerRocket(b,target,dt){const speed=Math.hypot(b.vx,b.vz),current=Math.atan2(b.vx,b.vz),desired=Math.atan2(target.x-b.x,target.z-b.z),delta=Math.atan2(Math.sin(desired-current),Math.cos(desired-current)),a=current+Math.max(-dt*.75,Math.min(dt*.75,delta));return{vx:Math.sin(a)*speed,vz:Math.cos(a)*speed}}
export {drawSector} from './scenery.js';

export function isRiftAlertWave(wave){return wave>=4&&wave%4===0}
export function nextRiftBoundary(wave,warnings,cooldownSeconds){
 if(!warnings.length)return isRiftAlertWave(wave)&&Number.isFinite(cooldownSeconds)?cooldownSeconds:Infinity;
 let next=Infinity;
 for(const {remaining} of warnings)if(Number.isFinite(remaining))next=Math.min(next,remaining);
 return next;
}
export function createRiftWarning(player){const windup=1.4;return{kind:'rift',target:{x:player.x,z:player.z},radius:2.8,windup,remaining:windup,playerDamage:24,enemyDamage:38,color:'#c79bff'}}
export function advanceRiftWarnings(warnings,dt){const active=[],detonated=[];for(const warning of warnings){warning.remaining-=dt;if(warning.remaining<=0)detonated.push(warning);else active.push(warning)}return{active,detonated}}
export function riftBlastTargets(warning,player,enemies){const inside=target=>Math.hypot(target.x-warning.target.x,target.z-warning.target.z)<=warning.radius;return{playerHit:inside(player),enemies:enemies.filter(enemy=>enemy.hp>0&&inside(enemy))}}

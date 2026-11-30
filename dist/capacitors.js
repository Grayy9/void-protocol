import {blocked,rayBox,LASER_RANGE} from './combat.js';

const placements=[[-4,5],[0,9],[3,22],[7,25],[-12,28],[-16,25]];
export const PULSE_RADIUS=6.5;
export const PULSE_FUSE=.55;
export const CHAIN_FUSE=.18;

export function createCapacitors(wave,covers,positions=placements){
 return positions.filter(([x,z])=>!blocked(x,z,covers,.6)).map(([x,z],id)=>({id,type:'capacitor',name:'脉冲能量罐',x,z,scale:.7,hp:1,maxHp:1,status:'idle',remaining:0,fuse:PULSE_FUSE,radius:PULSE_RADIUS,damage:Math.min(280,120+8*wave)}));
}
export function armCapacitor(tank,delay=PULSE_FUSE){
 if(!tank||tank.status!=='idle')return false;
 tank.status='arming';tank.remaining=delay;tank.fuse=delay;return true;
}
export function capacitorBlastReaches(tank,target,covers){
 const dx=target.x-tank.x,dz=target.z-tank.z,distance=Math.hypot(dx,dz),height=target.y===undefined?0:target.y-1;
 if(distance*distance+height*height>tank.radius*tank.radius+1e-9)return false;
 if(distance<1e-8)return true;
 return !covers.some(b=>rayBox(tank.x,tank.z,dx/distance,dz/distance,b,height/distance,1)<distance);
}
export function advanceCapacitors(tanks,dt,covers){
 let remaining=Number.isFinite(dt)?Math.max(0,dt):0;
 const detonations=[];
 while(remaining>1e-9){
  const active=tanks.filter(t=>t.status==='arming');if(!active.length)break;
  const step=Math.min(remaining,...active.map(t=>Math.max(0,t.remaining)));
  for(const t of active)t.remaining=Math.max(0,t.remaining-step);
  remaining=Math.max(0,remaining-step);
  const ready=active.filter(t=>t.remaining<=1e-9);if(!ready.length)break;
  for(const t of ready){t.status='spent';t.hp=0;detonations.push({...t,at:dt-remaining})}
  for(const t of ready)for(const other of tanks)if(other.status==='idle'&&capacitorBlastReaches(t,other,covers))armCapacitor(other,CHAIN_FUSE);
 }
 return detonations;
}

// Props use their low box mesh rather than the enemy-shaped aiming tolerance.
export function capacitorRayTarget(player,ray,tanks,covers,eye=1.7,limit=LASER_RANGE){
 let nearest=Math.min(limit,LASER_RANGE,...covers.map(b=>rayBox(player.x,player.z,ray.dx,ray.dz,b,ray.slope,eye))),hit=null;
 for(const t of tanks){
  if(t.status==='spent')continue;
  let lo=0,hi=Infinity;
  for(const [origin,direction,center,size] of [[player.x,ray.dx,t.x,1.1],[player.z,ray.dz,t.z,1.1],[eye,ray.slope,.95,1.9]]){
   if(Math.abs(direction)<1e-8){if(Math.abs(origin-center)>size/2){hi=-1;break}continue}
   let a=(center-size/2-origin)/direction,b=(center+size/2-origin)/direction;
   if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);
   if(hi<lo)break;
  }
  if(hi>=lo&&hi>0&&lo<nearest){nearest=lo;hit={target:t,distance:lo}}
 }
 return hit;
}

export function drawCapacitor(t,{box,line,groundRing},time){
 if(t.status==='spent')return;
 const armed=t.status==='arming',glow=armed?'#ffe49c':'#8eeaff';
 box(t.x,0,t.z,1.1,.18,1.1,'#40566a');box(t.x,.18,t.z,.98,1.58,.98,'#142f44');
 box(t.x,.34,t.z,.62,1.14,.62,armed?'#a97c35':'#286174',glow);
 for(const side of [-1,1])for(const front of [-1,1])box(t.x+side*.46,.2,t.z+front*.46,.16,1.5,.16,'#4f687c');
 box(t.x,1.76,t.z,1.08,.14,1.08,'#527085',glow);
 for(const front of [-1,1]){
  box(t.x,.45,t.z+front*.51,.28,.78,.06,glow);
  line([t.x-.21,1.39,t.z+front*.54],[t.x+.21,1.39,t.z+front*.54],glow,3,true);
 }
 groundRing(t.x,t.z,.7,glow,1);
 if(armed){
  groundRing(t.x,t.z,t.radius,'#ffe49c',1);
  groundRing(t.x,t.z,t.radius*(1-t.remaining/t.fuse),glow,2);
  line([t.x,1.9,t.z],[t.x,2.25+Math.sin(time*16)*.06,t.z],glow,3,true);
 }
}

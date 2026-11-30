import {hasSight} from './combat.js';

export const REFRACTION={radius:8,multiplier:.65,color:'#77cfff'};

// Resolve on demand: an earlier kill in the same attack must break its links.
export function refractionSource(target,enemies,covers){
 if(target.hp<=0||target.type==='weaver'||target.type==='capacitor')return null;
 let source=null,nearest=Infinity;
 for(const enemy of enemies){
  if(enemy.type!=='weaver'||enemy.hp<=0)continue;
  const distance=Math.hypot(target.x-enemy.x,target.z-enemy.z);
  if(distance<=REFRACTION.radius&&distance<nearest&&hasSight(enemy,target,covers)){source=enemy;nearest=distance}
 }
 return source;
}

export function drawRefractionLinks(enemies,covers,{line},time,viewer){
 for(const target of enemies){
  const source=refractionSource(target,enemies,covers);if(!source)continue;
  const scale=target.scale||1,d=Math.hypot(target.x-viewer.x,target.z-viewer.z)||1;
  const rx=(target.z-viewer.z)/d,rz=-(target.x-viewer.x)/d;
  const x=target.x+(viewer.x-target.x)/d*.58*scale,z=target.z+(viewer.z-target.z)/d*.58*scale;
  line([source.x,1.75*(source.scale||1),source.z],[target.x,1.45*scale,target.z],REFRACTION.color+'90',1,true);
  const contour=Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return[x+rx*Math.cos(a)*.84*scale,(1.45+Math.sin(a)*1.1)*scale,z+rz*Math.cos(a)*.84*scale]});
  for(let i=0;i<6;i++)line(contour[i],contour[(i+1)%6],REFRACTION.color,1.2+Math.sin(time*3)*.2,true);
 }
}

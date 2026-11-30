import {refractionSource,REFRACTION} from './refraction.js';
// The same authored cover used by combat, projected relative to the player's view.
export function drawBattleRadar(ctx,{player,battlefield,enemies,capacitors,tacticalEvent,huntContract}){
 const accent=battlefield.sector.accent,c=Math.cos(player.yaw),s=Math.sin(player.yaw);
 const point=(x,z)=>{const dx=x-player.x,dz=z-player.z;return[75+(dx*c-dz*s)*1.7,75-(dx*s+dz*c)*1.7]};
 const path=points=>{ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath()};
 const diamond=(x,y,r,color)=>{path([[x,y-r],[x+r,y],[x,y+r],[x-r,y]]);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();ctx.lineWidth=1};
 ctx.clearRect(0,0,150,150);ctx.save();ctx.lineWidth=1;
 ctx.beginPath();ctx.arc(75,75,68,0,Math.PI*2);ctx.fillStyle='#06151aee';ctx.fill();ctx.clip();
 path([[-23.2,-17],[23.2,-17],[23.2,48],[-23.2,48]].map(([x,z])=>point(x,z)));
 ctx.strokeStyle=accent+'80';ctx.stroke();
 for(const b of battlefield.covers){
  path([[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>point(b.x+x*b.w/2,b.z+z*b.d/2)));
  ctx.fillStyle=accent+'2e';ctx.fill();ctx.strokeStyle=accent+'80';ctx.stroke();
 }
 ctx.strokeStyle='#79dec028';
 for(const r of [22,45]){ctx.beginPath();ctx.arc(75,75,r,0,Math.PI*2);ctx.stroke()}
 ctx.beginPath();ctx.moveTo(75,7);ctx.lineTo(75,143);ctx.moveTo(7,75);ctx.lineTo(143,75);ctx.stroke();
 for(const tank of capacitors){
  if(tank.status==='spent')continue;
  const [x,y]=point(tank.x,tank.z);if(Math.hypot(x-75,y-75)>63)continue;
  ctx.strokeStyle=tank.status==='arming'?'#ffcb79':'#8feaff';ctx.lineWidth=1.5;ctx.strokeRect(x-2.5,y-2.5,5,5);
 }
 ctx.lineWidth=1;
 for(const enemy of enemies){
  if(enemy.hp<=0)continue;
  const [x,y]=point(enemy.x,enemy.z);if(Math.hypot(x-75,y-75)>65)continue;
  if(enemy.type==='weaver'){
   diamond(x,y,4,REFRACTION.color);ctx.fillStyle=REFRACTION.color;ctx.fillRect(x-1,y-1,2,2);
  }else{
   ctx.fillStyle='#ff669f';ctx.fillRect(x-2,y-2,4,4);
   if(refractionSource(enemy,enemies,battlefield.covers)){ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.strokeStyle=REFRACTION.color;ctx.stroke()}
  }
  if(huntContract?.status==='active'&&huntContract.target===enemy)diamond(x,y,6,'#ffd879');
 }
 if(tacticalEvent&&(tacticalEvent.status==='available'||tacticalEvent.status==='charging')){
  const [px,py]=point(tacticalEvent.x,tacticalEvent.z),scale=Math.min(1,61/(Math.hypot(px-75,py-75)||1));
  diamond(75+(px-75)*scale,75+(py-75)*scale,6,tacticalEvent.color);
 }
 path([[75,69],[71,80],[79,80]]);ctx.fillStyle='#c8fff0';ctx.fill();
 ctx.restore();ctx.beginPath();ctx.arc(75,75,68,0,Math.PI*2);ctx.strokeStyle=accent+'99';ctx.lineWidth=1;ctx.stroke();
}

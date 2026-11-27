export const sectors=[{name:'霓虹船坞',accent:'#77ffe1',sky:'#102238',floor:'#122333'},{name:'反应堆外围',accent:'#ffb86b',sky:'#33202c',floor:'#302734'},{name:'虚空裂隙',accent:'#c79bff',sky:'#23183d',floor:'#24213b'}];
export function sectorForWave(wave){return sectors[Math.floor(Math.max(0,wave-1)/3)%sectors.length]}
export function steerRocket(b,target,dt){const speed=Math.hypot(b.vx,b.vz),current=Math.atan2(b.vx,b.vz),desired=Math.atan2(target.x-b.x,target.z-b.z),delta=Math.atan2(Math.sin(desired-current),Math.cos(desired-current)),a=current+Math.max(-dt*.75,Math.min(dt*.75,delta));return{vx:Math.sin(a)*speed,vz:Math.cos(a)*speed}}
export function drawSector(sector,{box,line,polygon},time){const index=sectors.indexOf(sector);for(const side of [-1,1]){for(const z of [8,35]){box(side*29,0,z,2,12,2,'#1b2f40',sector.accent);line([side*29,11,z],[side*22,11,z+5],sector.accent,2,true)}}
 if(index===0){for(const side of [-1,1]){box(side*32,11,20,12,.7,2,'#304958');line([side*28,11,20],[side*28,4,20],'#7593a1',1)}}
 if(index===1){for(const x of [-10,0,10]){box(x,0,57,4,13,4,'#352f3c',sector.accent);box(x,4,54.9,1.2,6,.2,sector.accent);line([x,13,57],[x,18,57],sector.accent,3,true)}}
 if(index===2){for(let i=0;i<12;i++){const a=i*Math.PI/6,b=(i+1)*Math.PI/6;line([Math.sin(a)*10,8+Math.cos(a)*8,57],[Math.sin(b)*10,8+Math.cos(b)*8,57],sector.accent,4,true)}for(let i=0;i<7;i++)box((i%2?1:-1)*(27+i),3+Math.sin(time*.4+i),10+i*6,1.3,1.2,1.4,'#4b3d62')}
}

export function isRiftAlertWave(wave){return wave>=4&&wave%4===0}
export function createRiftWarning(player){const windup=1.4;return{kind:'rift',target:{x:player.x,z:player.z},radius:2.8,windup,remaining:windup,playerDamage:24,enemyDamage:38,color:'#c79bff'}}
export function advanceRiftWarnings(warnings,dt){const active=[],detonated=[];for(const warning of warnings){warning.remaining-=dt;if(warning.remaining<=0)detonated.push(warning);else active.push(warning)}return{active,detonated}}
export function riftBlastTargets(warning,player,enemies){const inside=target=>Math.hypot(target.x-warning.target.x,target.z-warning.target.z)<=warning.radius;return{playerHit:inside(player),enemies:enemies.filter(enemy=>enemy.hp>0&&inside(enemy))}}

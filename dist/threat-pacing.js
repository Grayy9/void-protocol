export function countActiveThreatWarnings(enemies,sectorEvent,riftWarnings,stepDuration){
 const enemyWarnings=enemies.reduce((count,enemy)=>count+(enemy.hp>0&&enemy.attack?1:0),0);
 const riftCount=riftWarnings.filter(warning=>warning&&warning.remaining>0).length;
 const step=Math.max(0,Number(stepDuration)||0);
 const sectorWarning=sectorEvent&&(sectorEvent.phase==='warning'||sectorEvent.phase==='cooldown'&&sectorEvent.remaining<=step+1e-8)?1:0;
 return enemyWarnings+riftCount+sectorWarning;
}

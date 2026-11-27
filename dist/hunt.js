const priorities=['boss','mini','elite'];
export const huntDurations={elite:24,mini:38,boss:55};

export function createHuntContract(wave,enemies){
 if(wave<2)return null;
 for(const type of priorities){
  const target=enemies.find(enemy=>enemy.type===type&&enemy.hp>0);
  if(target){
   target.huntMarked=true;
   return{target,duration:huntDurations[type],remaining:huntDurations[type],status:'active'};
  }
 }
 return null;
}

export function advanceHuntContract(contract,dt){
 if(!contract||contract.status!=='active')return false;
 contract.remaining=Math.max(0,contract.remaining-Math.max(0,dt));
 if(contract.remaining>0)return false;
 contract.status='expired';
 contract.target.huntMarked=false;
 return true;
}

export function completeHuntContract(contract,target){
 if(!contract||contract.status!=='active'||contract.target!==target||target.hp>0)return false;
 contract.status='complete';
 contract.remaining=0;
 target.huntMarked=false;
 return true;
}

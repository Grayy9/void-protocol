import {sweepMovingCircle} from './combat.js';

export function lootContact(item,from,to){return sweepMovingCircle(item.x,item.z,item.x,item.z,from,to,1.35)}

export const lootTypes={
  repair:{id:'repair',name:'修复凝胶',short:'修复',color:'#93ffe6',description:'恢复 18 点生命'},
  coolant:{id:'coolant',name:'冷却芯',short:'冷却',color:'#8ecbff',description:'减少技能冷却，并补充武器能量'},
  shield:{id:'shield',name:'护盾棱晶',short:'护盾',color:'#d6a8ff',description:'获得 24 点护盾，持续 5 秒'}
};

const chances={grunt:.14,drone:.20,elite:.32,mini:.55,boss:1};
export function lootChance(enemyType){return chances[enemyType]??.1}

export function chooseLoot(random=Math.random,enemyType='grunt'){
  const chance=lootChance(enemyType),roll=random();
  if(roll>=chance)return null;
  const weighted=random();
  return weighted<.45?'repair':weighted<.78?'coolant':'shield';
}

export function lootEffect(kind,role='rifle'){
  if(kind==='repair')return{heal:18};
  if(kind==='coolant')return role==='blade'?{hookCooldown:-1.5}:{skillCooldown:-2,ammo:4};
  if(kind==='shield')return{shield:24,shieldTime:5};
  return{};
}

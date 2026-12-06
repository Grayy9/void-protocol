export function createCombatHolds(){
 const keyboard=new Set(),touches=new Map();
 let keys={},mouseFire=false,shooting=false;
 function recompute(){
  for(const code of Object.keys(keys))keys[code]=false;
  for(const code of keyboard)keys[code]=true;
  shooting=mouseFire;
  for(const {binding} of touches.values()){
   if('key' in binding)keys[binding.key]=true;
   if(binding.fire)shooting=true;
  }
 }
 return{
  holdKey(code){keyboard.add(code);recompute()},
  releaseKey(code){keyboard.delete(code);keys[code]=false;recompute()},
  setMouseFire(pressed){mouseFire=pressed;recompute()},
  beginTouch(source,pointerId,binding){
   if(touches.has(source))return false;
   touches.set(source,{pointerId,binding:{...binding}});recompute();return true;
  },
  endTouch(source,pointerId){
   if(!touches.has(source)||touches.get(source).pointerId!==pointerId)return false;
   touches.delete(source);recompute();return true;
  },
  clear(){
   const held=[...touches].map(([source,{pointerId}])=>[source,pointerId]);
   keyboard.clear();touches.clear();mouseFire=false;keys={};recompute();return held;
  },
  get keys(){return keys},
  get shooting(){return shooting},
 };
}

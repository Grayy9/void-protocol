const clampPitch=pitch=>Math.max(-.8,Math.min(.8,pitch));
const edgeBand=48;

function edgeRatio(position,size){
 if(position<edgeBand)return -Math.min(1,(edgeBand-position)/edgeBand);
 if(position>size-edgeBand)return Math.min(1,(position-size+edgeBand)/edgeBand);
 return 0;
}

export function createLookInput({canvas,getState,isPointerLocked,getSensitivity,readAngles,writeAngles}){
 let edgePosition=null,touchPosition=null;

 function clearEdge(){edgePosition=null}

 function clear(){
  clearEdge();
  touchPosition=null;
 }

 function mousemove(event){
  if(getState()!=='playing')return;
  const locked=isPointerLocked();
  if(!locked&&event.target&&event.target!==canvas){clearEdge();return}
  if(!locked&&Number.isFinite(event.clientX)&&Number.isFinite(event.clientY)){
   edgePosition={x:event.clientX,y:event.clientY};
  }else clearEdge();
  const {yaw,pitch}=readAngles(),sensitivity=getSensitivity();
  writeAngles({
   yaw:yaw+event.movementX*.0024*sensitivity,
   pitch:clampPitch(pitch-event.movementY*.002*sensitivity),
  },{centerAim:true});
 }

 function touchstart(event){
  if(getState()!=='playing'||touchPosition)return;
  const touch=event.changedTouches[0];
  if(touch)touchPosition={id:touch.identifier,x:touch.clientX,y:touch.clientY};
 }

 function touchmove(event){
  if(!touchPosition||getState()!=='playing')return;
  const touch=[...event.changedTouches].find(touch=>touch.identifier===touchPosition.id);
  if(!touch)return;
  const {yaw,pitch}=readAngles(),sensitivity=getSensitivity();
  writeAngles({
   yaw:yaw+(touch.clientX-touchPosition.x)*.006*sensitivity,
   pitch:clampPitch(pitch-(touch.clientY-touchPosition.y)*.004*sensitivity),
  },{centerAim:false});
  touchPosition.x=touch.clientX;
  touchPosition.y=touch.clientY;
  event.preventDefault();
 }

 function touchend(event){
  if(touchPosition&&[...event.changedTouches].some(touch=>touch.identifier===touchPosition.id))touchPosition=null;
 }

 function previewAngles({yaw,pitch},dt,{width,height}){
  if(!edgePosition||isPointerLocked())return {yaw,pitch};
  const sensitivity=getSensitivity();
  return {
   yaw:yaw+edgeRatio(edgePosition.x,width)*dt*1.8*sensitivity,
   pitch:clampPitch(pitch-edgeRatio(edgePosition.y,height)*dt*1.3*sensitivity),
  };
 }

 return {mousemove,touchstart,touchmove,touchend,clearEdge,clear,previewAngles};
}

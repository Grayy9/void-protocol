export function createKeyboardInput({getState,actions,hold,release}){
 function keydown(e){
  if(e.code!=='Escape'&&(e.target?.matches?.('input,select,textarea')||(e.target?.matches?.('button')&&['Space','Enter'].includes(e.code))))return;
  const state=getState();
  if(e.code==='Tab'){
   if(state!=='playing'&&state!=='details')return;
   e.preventDefault();if(!e.repeat)actions.details();return;
  }
  if(e.code==='Escape'){
   if(!e.repeat&&['playing','paused','details'].includes(state))actions.escape();
   return;
  }
  if(state==='upgrade'&&['Digit1','Digit2','Digit3'].includes(e.code)){
   actions.upgrade(Number(e.code.slice(-1))-1);return;
  }
  if(state!=='playing')return;
  if(['KeyW','KeyA','KeyS','KeyD','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(!e.repeat){
   switch(e.code){
    case 'Space':actions.dodge();break;
    case 'KeyQ':actions.skill();break;
    case 'KeyE':actions.overdrive();break;
    case 'KeyF':actions.tactical();break;
    case 'KeyR':actions.reload();break;
   }
  }
  // An action can leave combat; only the current state may acquire a hold.
  if(getState()==='playing')hold(e.code);
 }
 function keyup(e){release(e.code)}
 return {keydown,keyup};
}

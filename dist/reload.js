export function createReload(){return{remaining:0,duration:0,attempted:false}}
export function clearReload(state){state.remaining=0;state.duration=0;state.attempted=false}
export function beginReload(state,duration){
 if(state.remaining>0)return false;
 state.duration=duration;state.remaining=duration;state.attempted=false;return true
}
export function reloadView(state){
 const progress=state.duration>0?Math.max(0,Math.min(1,1-state.remaining/state.duration)):0;
 const phase=state.remaining>0?(state.attempted?'missed':progress>=.45-1e-9&&progress<=.65+1e-9?'window':'waiting'):'ready';
 return{progress,phase}
}
export function attemptReload(state){
 if(state.remaining<=0||state.attempted)return'ignored';
 if(reloadView(state).phase==='window'){clearReload(state);return'precision'}
 state.attempted=true;return'missed'
}
export function advanceReload(state,elapsedSeconds){
 if(state.remaining<=0)return'idle';
 state.remaining=Math.max(0,state.remaining-elapsedSeconds);
 if(state.remaining===0){clearReload(state);return'complete'}
 return'pending'
}

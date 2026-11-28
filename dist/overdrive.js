export const OVERDRIVE_STREAK=5;
export const OVERDRIVE_WINDOW=5;
export const OVERDRIVE_DURATION=6;
export const OVERDRIVE_INTERVAL_SCALE=.75;

export function createOverdrive(){return{streak:0,window:0,active:0}}

export function registerOverdriveKill(state){
 if(state.active>0)return false;
 if(state.window<=0)state.streak=0;
 state.streak=Math.min(OVERDRIVE_STREAK,state.streak+1);
 state.window=OVERDRIVE_WINDOW;
 return state.streak>=OVERDRIVE_STREAK;
}

export function advanceOverdrive(state,dt){
 const elapsed=Math.max(0,dt);
 if(state.active>0){
  state.active=Math.max(0,state.active-elapsed);
  if(state.active===0){state.streak=0;state.window=0}
  return state;
 }
 if(state.window>0){
  state.window=Math.max(0,state.window-elapsed);
  if(state.window===0)state.streak=0;
 }
 return state;
}

export function activateOverdrive(state){
 if(state.streak<OVERDRIVE_STREAK||state.active>0)return false;
 state.streak=0;
 state.window=0;
 state.active=OVERDRIVE_DURATION;
 return true;
}

export function clearOverdrive(state){state.streak=0;state.window=0;state.active=0;return state}

export function overdriveIntervalScale(state){return state.active>0?OVERDRIVE_INTERVAL_SCALE:1}

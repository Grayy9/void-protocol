export const REST_POSE={tx:.61,ty:.38,angle:0};
const stages=[
 {start:{tx:.22,ty:.18,angle:-.5},end:{tx:.85,ty:.82,angle:1},recover:{tx:.74,ty:.91,angle:1.3}},
 {start:{tx:.18,ty:.82,angle:-1},end:{tx:.82,ty:.18,angle:.3},recover:{tx:.71,ty:.12,angle:.4}},
 {start:{tx:.5,ty:.05,angle:.3},end:{tx:.5,ty:.95,angle:.3},recover:{tx:.55,ty:.92,angle:.3}}
];
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const blend=(a,b,t)=>Object.fromEntries(['tx','ty','angle'].map(k=>[k,a[k]+(b[k]-a[k])*ease(t)]));
export const COMBO_WINDOW=1.1;
export function nextStage(previous,gap){return gap>COMBO_WINDOW?0:(previous+1)%3}
export function comboGuidance(stage,gap){
 const active=stage>=0&&gap<=COMBO_WINDOW,labels=['I · 左上至右下','II · 左下至右上','III · 垂直下劈'];
 return{current:active?labels[stage]:'待机',next:labels[nextStage(stage,gap)],remaining:active?Math.max(0,COMBO_WINDOW-gap):0,ratio:active?Math.max(0,1-gap/COMBO_WINDOW):0}
}
export function swingPose(swing){if(!swing)return{...REST_POSE};const u=swing.elapsed/swing.duration,s=stages[swing.stage];if(u<.18)return blend(swing.from,s.start,u/.18);if(u<.72)return blend(s.start,s.end,(u-.18)/.54);if(u<=1)return blend(s.end,s.recover,(u-.72)/.28);return blend(s.recover,REST_POSE,(swing.elapsed-swing.duration)/.22)}
export function swingTrail(swing){if(!swing)return[];const u=swing.elapsed/swing.duration;if(u<.18||u>.85)return[];const points=[];for(let i=0;i<=8;i++){const t=Math.max(.18,Math.min(.72,u-.18+i*.18/8));points.push(swingPose({...swing,elapsed:t*swing.duration}))}return points}

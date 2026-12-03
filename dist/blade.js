import {blocked,rayBox} from './combat.js';
export function slashHits(p,t,boxes,range=4.6){const vx=t.x-p.x,vz=t.z-p.z,d=Math.hypot(vx,vz);if(d>range||d<.01)return d<.01;const dx=vx/d,dz=vz/d;if(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)<.45)return false;const y=1.7+Math.tan(p.pitch)*d;if(t.y!==undefined?Math.abs(t.y-y)>1.5:y<-.2||y>2.7*(t.scale||1))return false;return !boxes.some(b=>rayBox(p.x,p.z,dx,dz,b,Math.tan(p.pitch))<d-.5)}
// Isolate real roots on the simulation interval (at most quartic for cover).
function pathRoots(coefficients){
 const c=[...coefficients],scale=Math.max(...c.map(Math.abs));
 while(c.length>1&&Math.abs(c.at(-1))<=scale*1e-13)c.pop();
 if(c.length<2)return[];
 const value=t=>c.reduceRight((sum,n)=>sum*t+n,0);
 const turns=pathRoots(c.slice(1).map((n,i)=>n*(i+1))),cuts=[0,...turns,1],roots=[];
 for(const t of cuts)if(Math.abs(value(t))<=scale*1e-12)roots.push(t);
 for(let i=1;i<cuts.length;i++){
  let lo=cuts[i-1],hi=cuts[i],v=value(lo);if(v*value(hi)>=0)continue;
  for(let j=0;j<48;j++){const mid=(lo+hi)/2;if(value(mid)*v>0)lo=mid;else hi=mid}
  roots.push((lo+hi)/2);
 }
 return roots.filter(t=>t>0&&t<1).sort((a,b)=>a-b);
}
function pathProduct(a,b){const c=Array(a.length+b.length-1).fill(0);for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)c[i+j]+=a[i]*b[j];return c}
function pathDifference(a,b,weight=1){return Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]||0)-weight*(b[i]||0))}
// Search the simultaneous path, rejecting intervals which cannot reach the arc.
// Interval bounds include cover and interpolated look, so thin visible windows
// are retained without polling the whole combat simulation at a higher rate.
export function sweepSlash(from,to,bolt,end,boxes,range=4.6){
 const px=to.x-from.x,pz=to.z-from.z,yaw=to.yaw-from.yaw,pitch=to.pitch-from.pitch;
 const x=bolt.x-from.x,z=bolt.z-from.z,dx=end.x-bolt.x-px,dz=end.z-bolt.z-pz;
 const speed2=dx*dx+dz*dz,cross=z*dx-x*dz;
 const distance2=[x*x+z*z,2*(x*dx+z*dz),speed2],cuts=[0,1];
 const cut=polynomial=>cuts.push(...pathRoots(polynomial));

 const span=(a,b)=>[Math.min(a,b),Math.max(a,b)];
 const multiply=(a,b)=>{const values=[a[0]*b[0],a[0]*b[1],a[1]*b[0],a[1]*b[1]];return[Math.min(...values),Math.max(...values)]};
 const divide=(a,b)=>multiply(a,[1/b[1],1/b[0]]);
 const sum=(...terms)=>terms.reduce((a,b)=>[a[0]+b[0],a[1]+b[1]],[0,0]);
 const pose=t=>({...from,x:from.x+px*t,z:from.z+pz*t,yaw:from.yaw+yaw*t,pitch:from.pitch+pitch*t});
 const hits=t=>slashHits(pose(t),{...bolt,x:bolt.x+(end.x-bolt.x)*t,z:bolt.z+(end.z-bolt.z)*t},boxes,range);
 const distance=t=>Math.hypot(x+dx*t,z+dz*t);
 let horizontalBlocks=new Set();
 const couldHit=(lo,hi)=>{
  const closest=speed2>0?Math.max(lo,Math.min(hi,-(x*dx+z*dz)/speed2)):lo;
  const near=distance(closest),far=Math.max(distance(lo),distance(hi));
  if(near>range)return false;
  // The existing point test accepts the .01m center regardless of facing.
  if(near<.01)return true;
  const angle0=Math.atan2(x+dx*lo,z+dz*lo);
  const relative=t=>{
   const angle=Math.atan2(x+dx*t,z+dz*t),delta=Math.atan2(Math.sin(angle-angle0),Math.cos(angle-angle0));
   return angle0+delta-from.yaw-yaw*t;
  };
  const angles=[relative(lo),relative(hi)];
  // Extrema of atan2(r.x,r.z)-yaw solve |r|^2 = cross / deltaYaw.
  if(yaw!==0&&cross/yaw>0&&speed2>0){
   const b=2*(x*dx+z*dz),c=x*x+z*z-cross/yaw,disc=b*b-4*speed2*c;
   if(disc>=0)for(const t of [(-b-Math.sqrt(disc))/(2*speed2),(-b+Math.sqrt(disc))/(2*speed2)])if(t>lo&&t<hi)angles.push(relative(t));
  }
  const low=Math.min(...angles),high=Math.max(...angles),tau=2*Math.PI;
  const facing=Math.ceil(low/tau)<=Math.floor(high/tau)?1:Math.max(Math.cos(low),Math.cos(high));
  if(facing<.45)return false;
  const slope=span(Math.tan(from.pitch+pitch*lo),Math.tan(from.pitch+pitch*hi));
  const height=multiply(slope,[near,far]);
  if(bolt.y!==undefined&&(1.7+height[1]<bolt.y-1.5||1.7+height[0]>bolt.y+1.5))return false;
  const ox=span(from.x+px*lo,from.x+px*hi),oz=span(from.z+pz*lo,from.z+pz*hi);
  const ux=divide(span(x+dx*lo,x+dx*hi),[near,far]),uz=divide(span(z+dz*lo,z+dz*hi),[near,far]);
  if(pitch===0)return true;
  for(const box of horizontalBlocks){
   let entry=0,known=true;const faceHeights=[];
   for(const [origin,direction,min,max,start,move,r0,rv] of [[ox,ux,box.x-box.w/2,box.x+box.w/2,from.x,px,x,dx],[oz,uz,box.z-box.d/2,box.z+box.d/2,from.z,pz,z,dz]]){
    const face=direction[0]>0?min:direction[1]<0?max:null;
    if(face!==null){
     entry=Math.max(entry,divide([face-origin[1],face-origin[0]],direction)[1]);
     const r=span(r0+rv*lo,r0+rv*hi),n=span(face-start-move*lo,face-start-move*hi);
     const ratio=divide(n,r),r2=span(r[0]*r[0],r[1]*r[1]);
     const ratioRate=divide([-move*r0-(face-start)*rv,-move*r0-(face-start)*rv],r2);
     const slope2=span(slope[0]*slope[0],slope[1]*slope[1]);if(slope[0]<=0&&slope[1]>=0)slope2[0]=0;
     const slopeRate=multiply([pitch,pitch],[1+slope2[0],1+slope2[1]]);
     const distanceRate=divide(span((x+dx*lo)*dx+(z+dz*lo)*dz,(x+dx*hi)*dx+(z+dz*hi)*dz),[near,far]);
     const rate=sum(multiply(multiply(slopeRate,ratio),[near,far]),multiply(multiply(slope,ratioRate),[near,far]),multiply(multiply(slope,ratio),distanceRate));
     const mid=(lo+hi)/2,h=Math.tan(from.pitch+pitch*mid)*(face-start-move*mid)*distance(mid)/(r0+rv*mid);
     const error=Math.max(Math.abs(rate[0]),Math.abs(rate[1]))*(hi-lo)/2;
     faceHeights.push([h-error,h+error]);
    }else if(origin[0]<min||origin[1]>max){known=false;break}
   }
   const entryHeight=multiply(slope,[0,entry]);
   // Keep the correlation between pitch, movement and distance at a roof
   // tangent: derivative bounds have quadratic rather than linear slack.
   if(known&&slope[0]>=0)entryHeight[1]=Math.min(entryHeight[1],Math.max(0,...faceHeights.map(h=>h[1])));
   if(known&&slope[1]<=0)entryHeight[0]=Math.max(entryHeight[0],Math.min(0,...faceHeights.map(h=>h[0])));
   // Horizontal intersection is certified by the corner/face partition;
   // bound only height and endpoint clearance, retaining their correlation.
   if(known&&1.7+entryHeight[0]>=0&&1.7+entryHeight[1]<=2.66&&entry<near-.5)return false;
  }
  return true;
 };
 const search=(lo,hi)=>{
  if(hits(lo))return lo;
  if(!couldHit(lo,hi))return Infinity;
  const mid=(lo+hi)/2;
  if(hi-lo<1e-8)return hits(mid)?mid:hits(hi)?hi:Infinity;
  const first=search(lo,mid);return Number.isFinite(first)?first:search(mid,hi);
 };
 if(hits(0))return 0;
 if(!couldHit(0,1))return Infinity;
 // Only boxes intersecting the swept sight-line bounds can affect visibility.
 boxes=boxes.filter(box=>box.x+box.w/2>=Math.min(from.x,to.x,bolt.x,end.x)&&box.x-box.w/2<=Math.max(from.x,to.x,bolt.x,end.x)&&box.z+box.d/2>=Math.min(from.z,to.z,bolt.z,end.z)&&box.z-box.d/2<=Math.max(from.z,to.z,bolt.z,end.z));
 for(const box of boxes){
  for(const bx of [box.x-box.w/2,box.x+box.w/2])for(const bz of [box.z-box.d/2,box.z+box.d/2]){
   cut(pathDifference(pathProduct([bx-from.x,-px],[z,dz]),pathProduct([bz-from.z,-pz],[x,dx])));
  }
  for(const [center,size,origin,movement,relative] of [[box.x,box.w,from.x,px,[x,dx]],[box.z,box.d,from.z,pz,[z,dz]]]){
   cut(relative);
   for(const face of [center-size/2,center+size/2]){
    const numerator=[face-origin,-movement];cut(numerator);
    if(pitch===0){
     const squared=pathProduct(numerator,numerator),axis2=pathProduct(relative,relative),slope=Math.tan(from.pitch);
     for(const height of [-1.7,.96])cut(pathDifference(pathProduct(squared,distance2).map(n=>n*slope*slope),axis2,height*height));
     const tail=pathDifference(relative,numerator);
     cut(pathDifference(pathProduct(pathProduct(tail,tail),distance2),axis2,.25));
    }
   }
  }
  if(pitch===0&&from.pitch!==0)for(const height of [-1.7,.96]){
   const radius=.5+height/Math.tan(from.pitch);if(radius>0)cut(pathDifference(distance2,[radius*radius]));
  }
 }
 cuts.sort((a,b)=>a-b);
 for(let i=1;i<cuts.length;i++){
  const lo=cuts[i-1],hi=cuts[i],mid=(lo+hi)/2;
  if(hits(lo))return lo;
  {
   const p=pose(mid),bx=bolt.x+(end.x-bolt.x)*mid,bz=bolt.z+(end.z-bolt.z)*mid,d=Math.hypot(bx-p.x,bz-p.z);
   horizontalBlocks=new Set(boxes.filter(box=>Number.isFinite(rayBox(p.x,p.z,(bx-p.x)/d,(bz-p.z)/d,box))));
   if(pitch===0&&d>=.01&&boxes.some(box=>rayBox(p.x,p.z,(bx-p.x)/d,(bz-p.z)/d,box,Math.tan(p.pitch))<d-.5))continue;
  }
  const t=search(lo,hi);if(Number.isFinite(t))return t;
 }
 return hits(1)?1:Infinity;
}
export function hookTarget(p,ray,boxes,range=30){const {dx,dz,slope}=ray;const surface=Math.min(Infinity,...boxes.map(b=>rayBox(p.x,p.z,dx,dz,b,slope))),floor=slope<-.04?-1.7/slope:Infinity;const t=Math.min(surface,floor);if(!Number.isFinite(t)||t>range||t<1.5)return null;const distance=Math.max(0,t-(surface<=floor?.9:.1));return{x:p.x+dx*distance,z:p.z+dz*distance,anchor:[p.x+dx*t,Math.max(.1,1.7+slope*t),p.z+dz*t]}}
export function hookStep(p,target,dt,boxes){let x=p.x,z=p.z,remaining=Math.min(dt*24,Math.hypot(target.x-x,target.z-z));while(remaining>.001){const distance=Math.hypot(target.x-x,target.z-z);if(distance<.15)return{x,z,done:true};const step=Math.min(.15,remaining,distance),nx=x+(target.x-x)/distance*step,nz=z+(target.z-z)/distance*step;if(blocked(nx,nz,boxes))return{x,z,done:true};x=nx;z=nz;remaining-=step}return{x,z,done:Math.hypot(target.x-x,target.z-z)<.15}}

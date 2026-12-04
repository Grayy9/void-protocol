export function cameraPoint(p,view,eyeHeight){let dx=p[0]-view.x,dz=p[2]-view.z,dy=p[1]-eyeHeight,s=Math.sin(view.yaw),c=Math.cos(view.yaw),x=dx*c-dz*s,z=dx*s+dz*c,cp=Math.cos(view.pitch),sp=Math.sin(view.pitch);return[x,dy*cp-z*sp,z*cp+dy*sp]}
export function screen(p,{width:W,height:H,focal}){return[W/2+p[0]/p[2]*focal,H*.5-p[1]/p[2]*focal]}

// Polygons exclude vertices on the plane; lines retain endpoints on it.
// Keep these different boundary rules to match the original renderer.
export function clipPolygon(pts){let out=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],ia=a[2]>.15,ib=b[2]>.15;if(ia)out.push(a);if(ia!==ib){let t=(.15-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.15])}}return out.length<3?[]:out}
export function clipLine(a,b){if(a[2]<.15&&b[2]<.15)return null;if(a[2]<.15||b[2]<.15){if(a[2]>b[2])[a,b]=[b,a];const t=(.15-a[2])/(b[2]-a[2]);a=a.map((v,i)=>v+(b[i]-v)*t)}return[a,b]}

export const LASER_RANGE=90;
export function blocked(x,z,boxes,r=.4){return Math.abs(x)>23.2||z< -17||z>48||boxes.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)}
export function rayBox(x,z,dx,dz,b,slope=null,eye=1.7){let lo=0,hi=Infinity;for(const [o,d,c,s] of [[x,dx,b.x,b.w],[z,dz,b.z,b.d],...(slope===null?[]:[[eye,slope,1.33,2.66]])]){if(Math.abs(d)<1e-8){if(Math.abs(o-c)>s/2)return Infinity;continue}let a=(c-s/2-o)/d,v=(c+s/2-o)/d;if(a>v)[a,v]=[v,a];lo=Math.max(lo,a);hi=Math.min(hi,v);if(hi<lo)return Infinity}return hi>0?lo:Infinity}
export function targetOnRay(x,z,dx,dz,enemies,boxes,slope=null,eye=1.7){let limit=Math.min(LASER_RANGE,...boxes.map(b=>rayBox(x,z,dx,dz,b,slope,eye))),target=null;for(const e of enemies){if(e.hp<=0)continue;let vx=e.x-x,vz=e.z-z,t=vx*dx+vz*dz,side=Math.abs(vx*dz-vz*dx);const height=slope===null?null:eye+slope*t;if(t>0&&t<limit&&side<.7*(e.scale||1)&&(height===null||(height>.2&&height<2.7*(e.scale||1)))){limit=t;target=e}}return target}
export function reload(ammo,reserve,capacity=30){const n=Math.min(Math.max(0,capacity-ammo),reserve);return{ammo:ammo+n,reserve:reserve-n}}
export function sweepCircle(x, z, nx, nz, target, radius = .65) {
  const vx = nx - x, vz = nz - z, length = Math.hypot(vx, vz);
  const px = target.x - x, pz = target.z - z;
  if (px * px + pz * pz <= radius * radius) return 0;
  if (length < 1e-8) return Infinity;

  const dx = vx / length, dz = vz / length;
  const sideways = px * dz - pz * dx;
  if (Math.abs(sideways) > radius) return Infinity;
  const entry = px * dx + pz * dz - Math.sqrt(radius * radius - sideways * sideways);
  return entry >= 0 && entry <= length ? entry : Infinity;
}
export function aimRay(x,y,width,height,focal,yaw,pitch){const cx=(x-.5)*width/focal,cy=(.5-y)*height/focal,cz=Math.cos(pitch)-cy*Math.sin(pitch),vy=cy*Math.cos(pitch)+Math.sin(pitch),length=Math.hypot(cx,cz);return{dx:(cx*Math.cos(yaw)+cz*Math.sin(yaw))/length,dz:(cz*Math.cos(yaw)-cx*Math.sin(yaw))/length,slope:vy/length}}

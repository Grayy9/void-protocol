import {drawCover} from './visuals.js';

const rect=(polygon,x,z,w,d,color,y=.012)=>polygon([[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]],color);
function ring(line,x,y,z,r,color,width=2,tilt=0){
 for(let i=0;i<32;i++){
  const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
  line([x+Math.sin(a)*r,y+Math.cos(a)*r,z+Math.sin(a)*tilt],[x+Math.sin(b)*r,y+Math.cos(b)*r,z+Math.sin(b)*tilt],color,width,true);
 }
}
function crystal(polygon,x,y,z,w,h,color){
 const base=[[x-w/2,y,z],[x,y,z-w/2],[x+w/2,y,z],[x,y,z+w/2]],tip=[x+w*.12,y+h,z];
 for(let i=0;i<4;i++)polygon([base[i],base[(i+1)%4],tip],i%2?color:'#79bfd3');
}
function foliage(polygon,line,x,y,z,size,color){
 line([x,y,z],[x,y+size,z],'#789b73',2);
 for(let i=0;i<5;i++){
  const a=i*Math.PI*.4,dx=Math.sin(a)*size*.65,dz=Math.cos(a)*size*.65;
  polygon([[x,y+size*.5,z],[x+dx*.7-dz*.2,y+size*.85,z+dz*.7+dx*.2],[x+dx,y+size*1.1,z+dz],[x+dx*.7+dz*.2,y+size*.8,z+dz*.7-dx*.2]],color);
 }
}

// The solid pedestal preserves the same full2.66m cover silhouette used by rays.
export function drawSceneCover(b,api,sector){
 if(sector.id==='dock'){drawCover(b,api);return}
 const {box,line,polygon}=api,{x,z,w,d}=b,c=sector.accent;
 const base=sector.id==='ice'?'#405d6e':sector.id==='garden'?'#344b40':sector.id==='ruins'?'#665c60':sector.id==='reactor'?'#4b3435':'#3a324f';
 box(x,0,z,w,2.66,d,base);box(x,.2,z,w-.14,2.25,d-.14,sector.ground);
 box(x,2.42,z,w,.24,d,sector.id==='ice'?'#a3c9d0':sector.id==='garden'?'#748263':sector.id==='ruins'?'#9e8c81':base);
 for(const side of [-1,1]){
  const zz=z+side*(d/2+.012);
  line([x-w*.43,2.17,zz],[x+w*.43,2.17,zz],c,2,true);
  if(sector.id==='ice')for(let i=0;i<5;i++)polygon([[x-w*.42+i*w*.18,2.35,zz],[x-w*.34+i*w*.18,1.7-i%2*.3,zz],[x-w*.27+i*w*.18,2.35,zz]],'#a7d5dd');
  if(sector.id==='garden')for(let i=0;i<5;i++){
   const xx=x-w*.34+i*w*.17;
   polygon([[xx-.22,.8,zz],[xx-.08,1.7,zz],[xx+.21,1.97,zz],[xx+.12,1.25,zz]],i%2?'#81b77a':'#bad395');
  }
  if(sector.id==='ruins')for(let i=0;i<3;i++){
   const xx=x+(i-1)*w*.26;
   line([xx-.15,.75,zz],[xx,1.85,zz],c,2,true);line([xx,1.85,zz],[xx+.2,1.25,zz],c,2,true);line([xx-.1,1.2,zz],[xx+.2,1.25,zz],c,2,true);
  }
  if(sector.id==='reactor')for(let i=0;i<7;i++){
   const xx=x-w*.39+i*w*.13;line([xx,.45,zz],[xx,1.95,zz],'#a37564',3);
  }
  if(sector.id==='rift')for(const dir of [-1,1])polygon([[x+dir*w*.42,.4,zz],[x,1.25,zz],[x+dir*w*.42,2.1,zz]],'#746093');
 }
 for(const side of [-1,1])line([x+side*w*.44,.2,z-d*.4],[x+side*w*.44,2.35,z+d*.4],c,1,true);
}

export function drawArena(map,api,time){
 const {sector,covers}=map,{polygon,line,box}=api,c=sector.accent,id=sector.id;
 rect(polygon,0,16,48,68,sector.ground,0);
 const tile=id==='ruins'?6:id==='ice'?8:4;
 for(let z=-18;z<50;z+=tile)for(let x=-24;x<24;x+=tile){
  const w=Math.min(tile,24-x),d=Math.min(tile,50-z);
  rect(polygon,x+w/2,z+d/2,w-.1,d-.1,((x+24)/tile+(z+18)/tile)%2===0?sector.floor:sector.ground,.003);
 }
 if(id==='dock'){
  for(let z=-16;z<50;z+=4)for(const x of [-22,-12,12,22])line([x,.025,z],[x,.025,z+2],x===-22||x===22?c:'#4a6978',2,true);
  for(const z of [0,24,46])for(const x of [-18,18])rect(polygon,x,z,3,.35,'#bfa56b',.02);
 }else if(id==='reactor'){
  for(const x of [-19,0,19]){rect(polygon,x,16,1,66,'#855644');line([x,.03,-17],[x,.03,48],c,2,true)}
  for(let z=-12;z<49;z+=8)for(const x of [-6,6]){rect(polygon,x,z,3,1,'#171822');for(let n=0;n<6;n++)line([x-1.3+n*.5,.025,z-.4],[x-1.3+n*.5,.025,z+.4],'#8d6852')}
 }else if(id==='rift'){
  for(let z=-16;z<50;z+=7)for(const x of [-18,-6,6,18]){
   polygon([[x-2,.02,z],[x,.02,z+2],[x+2,.02,z],[x,.02,z-2]],'#4d3c69');
   line([x-2,.025,z],[x,.025,z+2],c,1,true);
  }
 }else if(id==='ice'){
  for(let i=0;i<28;i++){
   const x=-22+(i*17%44),z=-16+(i*11%62);
   line([x,.02,z],[Math.min(23,x+3),.02,z+1.6],'#96c4cf',1);
   line([x+1,.02,z+.5],[x+.3,.02,z+2.5],'#5a8da5',1);
  }
  for(const x of [-18,18]){rect(polygon,x,16,1.1,66,'#657c85');for(let z=-16;z<49;z+=3)rect(polygon,x,z,.8,.18,'#bbd3d5')}
 }else if(id==='garden'){
  for(const x of [-20,0,20]){rect(polygon,x,16,2.2,66,'#567166');for(let z=-16;z<49;z+=5)line([x-.9,.025,z],[x+.9,.025,z],'#a6bba0')}
  for(const b of covers)rect(polygon,b.x,b.z,b.w+1.2,b.d+1.2,'#345d42');
 }else{
  for(let z=-12;z<48;z+=9)for(const x of [-17,0,17]){
   polygon([[x-1.4,.025,z],[x,.025,z+2],[x+1.4,.025,z],[x,.025,z-2]],'#988574');
   polygon([[x-.8,.03,z],[x,.03,z+1.2],[x+.8,.03,z],[x,.03,z-1.2]],sector.ground);
  }
  for(const x of [-21,21])line([x,.035,-16],[x,.035,48],c,2,true);
 }
 // Perimeter is always outside the playable collision boundary.
 for(const side of [-1,1])for(let z=-18;z<=50;z+=8){
  box(side*24.2,0,z,.45,id==='ruins'?1.6:1.05,.6,id==='ice'?'#78949e':'#374b56');
  line([side*24.2,.7,z],[side*24.2,.7,Math.min(50,z+8)],c,1,true);
 }
 drawSector(sector,api,time);
}

export function drawSector(sector,{box,line,polygon},time){
 const c=sector.accent,id=sector.id;
 if(id==='dock'){
  for(const side of [-1,1])for(const z of [4,30]){
   box(side*28,-3,z,3,19,3,'#203747',c);box(side*31,15,z,14,.8,2,'#54707b');
   line([side*26,15,z],[side*26,7,z],'#8eacb0',2);box(side*26,5,z,2,2,2,'#3b5665',c);
   for(let y=0;y<14;y+=3)line([side*27,y,z-1.55],[side*29,y+2,z-1.55],'#547a85');
  }
  box(0,1,58,22,5,6,'#213747',c);box(-7,6,58,8,3,5,'#3b5264');box(7,6,58,8,3,5,'#324b5d');
  line([-16,12,58],[16,12,58],c,4,true);
 }else if(id==='reactor'){
  for(const x of [-13,0,13]){
   box(x,-2,57,7,18,7,'#4b3335');box(x,3,53.4,3,9,.3,'#ff985d','#ffdc8e');
   for(let y=0;y<17;y+=4)box(x,y,57,8,.55,8,'#876052');
   line([x,16,57],[x,24+Math.sin(time*.6)*.6,57],c,6,true);
  }
  for(const side of [-1,1])for(const z of [2,22,42]){
   box(side*28,0,z,5,7,6,'#4a3438',c);box(side*28,7,z,2,6,2,'#8a6552');
   line([side*28,12,z],[side*28,15,z],c,3,true);
  }
  for(const z of [0,25,48]){line([-26,10,z],[26,10,z],'#9b7563',3);for(const x of [-26,26])box(x,0,z,.8,11,.8,'#5c4543')}
 }else if(id==='rift'){
  ring(line,0,12,59,12,'#8468ac',7);ring(line,0,12,58.8,10.5,c,3);
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6+time*.06,x=Math.sin(a)*12,y=12+Math.cos(a)*12;
   box(x,y-.5,59,1.3,1,1.5,'#8b74ab',c);
   if(i%3===0)line([x*.75,12+(y-12)*.75,59],[x, y,59],c,2,true);
  }
  for(const side of [-1,1])for(let i=0;i<7;i++){
   const x=side*(28+i%3*3),z=-5+i*9,y=1+(i%3)*3+Math.sin(time*.3+i)*.35;
   crystal(polygon,x,y,z,3,4+i%3,'#655582');line([x,y,z],[x,y-3,z],c,1,true);
  }
 }else if(id==='ice'){
  for(const side of [-1,1])for(let i=0;i<8;i++){
   const x=side*(37+i%3*4),z=-8+i*10,h=8+(i*7%15);
   polygon([[x-side*7,-3,z-5],[x+side*7,-3,z-5],[x+side*2,h,z],[x-side*3,2,z+4]],'#54798c');
   polygon([[x+side*2,h,z],[x+side*7,-3,z-5],[x+side*10,-3,z+6]],'#314f6a');
   crystal(polygon,side*26,0,z+2,2,3+i%4,'#abe1e3');
  }
  for(const x of [-11,0,11])crystal(polygon,x,-2,58,8,14+Math.abs(x)*.5,'#b5e4e9');
  box(0,0,60,2,23,2,'#3d5667',c);box(0,20,60,14,1,2,'#7da6b5');
  for(let y=2;y<19;y+=2)line([-1,y,58.9],[1,y+1,58.9],c,2,true);
 }else if(id==='garden'){
  for(const z of [-5,12,29,46]){
   for(let i=0;i<20;i++){
    const a=i*Math.PI/20,b=(i+1)*Math.PI/20;
    line([Math.cos(a)*26,4+Math.sin(a)*14,z],[Math.cos(b)*26,4+Math.sin(b)*14,z],'#709d91',2);
   }
   for(const x of [-26,26])box(x,0,z,.55,4,.55,'#91ad91');
  }
  for(const side of [-1,1])for(let z=-4;z<58;z+=8){
   box(side*28,-1,z,5,2,6,'#3d6956');
   foliage(polygon,line,side*28,1,z,5,z%3?'#87b77a':'#c2d694');
  }
  box(0,0,58,18,2,10,'#5c7d65');
  for(const x of [-6,0,6])foliage(polygon,line,x,2,58,9,'#85b886');
  for(let i=0;i<16;i++){
   const x=Math.sin(i*7)*22,z=-8+(i*13%60),y=5+(i%4)+Math.sin(time*.4+i)*.35;
   line([x,y,z],[x+.06,y+.08,z], '#e1e5a2',2,true);
  }
 }else{
  for(const x of [-19,19])for(let i=0;i<7;i++)box(x,-2+i*2,62,22-i*2.7,2,17-i*1.9,i%2?'#75646b':'#5b5061');
  for(const side of [-1,1])for(const z of [3,27,49]){
   box(side*29,0,z,5,2,5,'#756569');box(side*29,2,z,2.8,13,2.8,'#635562');
   box(side*29,15,z,4,.8,4,'#ae9482');line([side*29,4,z-1.43],[side*29,13,z-1.43],c,3,true);
  }
  ring(line,0,14,56,8,c,3,2);
  ring(line,0,14,56,5,'#d8b1c5',2,-2);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4+time*.08,x=Math.sin(a)*8,y=14+Math.cos(a)*8;
   crystal(polygon,x,y-.4,56+Math.sin(a)*2,.8,1.4,'#f2d5a4');
  }
 }
}

export function drawSpaceSky(ctx,W,H,sector,view,stars,time){
 const id=sector.id,g=ctx.createLinearGradient(0,0,W,H);
 g.addColorStop(0,'#040a15');g.addColorStop(.55,sector.sky);g.addColorStop(1,sector.ground);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 const neb=ctx.createRadialGradient(W*.7,H*.28,0,W*.7,H*.28,W*.7);
 neb.addColorStop(0,sector.haze+'55');neb.addColorStop(.6,sector.haze+'12');neb.addColorStop(1,'#070b1300');ctx.fillStyle=neb;ctx.fillRect(0,0,W,H);
 for(const star of stars){
  const x=((star.x-view.yaw/7)%1+1)%1*W,y=star.y*H*.75+view.pitch*H*.5;
  if(y<0||y>H)continue;ctx.fillStyle=`rgba(208,230,239,${star.a})`;ctx.fillRect(x,y,star.r,star.r);
 }
 const x=W*(id==='ruins'?.5:.76)-view.yaw*W*.22,y=H*(id==='ice'?.2:.25)+view.pitch*H*.6,r=Math.min(W*.2,H*(id==='garden'?.4:.3));
 ctx.save();ctx.translate(x,y);ctx.rotate(id==='ice'?-.5:-.25);
 if(id==='ruins'){
  const halo=ctx.createRadialGradient(0,0,r*.7,0,0,r*1.6);halo.addColorStop(0,'#f8d59b00');halo.addColorStop(.5,'#f8d59b45');halo.addColorStop(1,'#f8d59b00');ctx.fillStyle=halo;ctx.fillRect(-r*1.6,-r*1.6,r*3.2,r*3.2);
  ctx.fillStyle='#f7d69d';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#181626';ctx.beginPath();ctx.arc(-r*.06,-r*.04,r*.96,0,Math.PI*2);ctx.fill();
 }else{
  if(id==='ice'||id==='dock'){
   ctx.strokeStyle=sector.accent+'40';ctx.lineWidth=id==='ice'?16:9;ctx.beginPath();ctx.ellipse(0,0,r*1.8,r*.32,0,0,Math.PI*2);ctx.stroke();
  }
  const planet=ctx.createRadialGradient(-r*.4,-r*.4,r*.03,0,0,r);planet.addColorStop(0,sector.planet[0]);planet.addColorStop(.48,sector.planet[1]);planet.addColorStop(1,sector.planet[2]);ctx.fillStyle=planet;
  ctx.shadowColor=sector.accent+'55';ctx.shadowBlur=30;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  ctx.save();ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.clip();
  for(let i=0;i<14;i++){
   ctx.strokeStyle=id==='garden'?(i%2?'#80b9a165':'#bfd7a340'):id==='reactor'?'#ffe2a044':'#cde7ed19';ctx.lineWidth=id==='garden'?12:4+i%5;
   ctx.beginPath();ctx.ellipse(Math.sin(i*3)*r*.2,-r+i*r*.15,r*1.05,r*(id==='garden'?.21:.12),i*.04,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
 }
 ctx.restore();
 if(id==='rift'){
  ctx.strokeStyle='#c5a5ff36';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(W*.5-view.yaw*40,0);ctx.lineTo(W*.42,H*.18);ctx.lineTo(W*.55,H*.22);ctx.lineTo(W*.47,H*.43);ctx.stroke();
 }
 if(id==='ice')for(let i=0;i<5;i++){
  ctx.strokeStyle='#8adac71a';ctx.lineWidth=14;ctx.beginPath();ctx.ellipse(W*.3,H*.08+i*12,W*.6,H*.2+i*5,-.2,Math.PI,Math.PI*1.9);ctx.stroke();
 }
}

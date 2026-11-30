import {WEAKPOINT} from './combat.js';
// Procedural meshes share the existing world projection and depth sorting.
const palettes={weaver:{armor:'#244c68',edge:'#78bbd5',dark:'#102a3c',glow:'#77cfff'},drone:{armor:'#34616f',edge:'#83bbc4',dark:'#182d3b',glow:'#78e8ff'},grunt:{armor:'#384b63',edge:'#71849d',dark:'#142332',glow:'#ff6399'},elite:{armor:'#784331',edge:'#bf8564',dark:'#302322',glow:'#ffb95c'},mini:{armor:'#655d40',edge:'#b0a174',dark:'#292c29',glow:'#ffdf75'},boss:{armor:'#49375d',edge:'#9983b6',dark:'#211c32',glow:'#e78bff'}};
function mesh(transform,polygon,line,palette,detail=true){
 const face=(points,color,glow=false)=>polygon(points.map(transform),color,glow);
 const edge=(a,b,color=palette.glow,width=1)=>line(transform(a),transform(b),color,width,true);
 function cube(x,y,z,w,h,d,color=palette.armor){const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2],up=p=>[p[0],p[1]+h,p[2]];face([a,b,up(b),up(a)],color);face([b,c,up(c),up(b)],palette.dark);face([c,e,up(e),up(c)],color);face([e,a,up(a),up(e)],palette.dark);face([up(a),up(b),up(c),up(e)],palette.edge)}
 function armor(x,y,z,w,h,d){if(!detail){cube(x,y,z,w,h,d);return}const front=[[x-w*.5,y+h*.14,z-d*.5],[x-w*.35,y,z-d*.5],[x+w*.35,y,z-d*.5],[x+w*.5,y+h*.14,z-d*.5],[x+w*.44,y+h*.86,z-d*.5],[x+w*.25,y+h,z-d*.5],[x-w*.25,y+h,z-d*.5],[x-w*.44,y+h*.86,z-d*.5]];const back=front.map(p=>[p[0],p[1],z+d*.5]);face(front,palette.armor);face(back,palette.dark);for(let i=0;i<8;i++)face([front[i],front[(i+1)%8],back[(i+1)%8],back[i]],i===4||i===5?palette.edge:palette.dark)}
 return{face,edge,cube,armor};
}
export function drawCover(b,{polygon,line,box}){
 const x=b.x,z=b.z,w=b.w,d=b.d,front=z-d/2,back=z+d/2;
 // Recessed equipment body, steel plinth and flush armored lid.
 box(x,.12,z,w-.14,2.3,d-.14,'#1c3042');box(x,0,z,w,.18,d,'#304554');box(x,2.43,z,w,.23,d,'#47606a');
 for(const side of [-1,1]){
  const zz=side<0?front:back;
  const p=(xx,yy)=>[xx,yy,zz+side*.012];
  polygon([p(x-w*.43,.4),p(x-w*.34,.23),p(x+w*.34,.23),p(x+w*.43,.4),p(x+w*.43,2.12),p(x+w*.32,2.32),p(x-w*.32,2.32),p(x-w*.43,2.12)],'#2b4656');
  polygon([p(x-w*.35,.64),p(x+w*.35,.64),p(x+w*.35,1.78),p(x-w*.35,1.78)],'#102633');
  for(let i=0;i<4;i++){const xx=x-w*.27+i*w*.18;line(p(xx,.84),p(xx,1.58),'#476773',2)}
  polygon([p(x-w*.37,1.96),p(x+w*.37,1.96),p(x+w*.37,2.04),p(x-w*.37,2.04)],'#81fce0',true);
  polygon([p(x-w*.39,.3),p(x+w*.39,.3),p(x+w*.39,.49),p(x-w*.39,.49)],'#14232c');
  for(let i=0;i<6;i++){const xx=x-w*.35+i*w*.12;polygon([p(xx,.31),p(xx+w*.055,.31),p(xx+w*.10,.48),p(xx+w*.045,.48)],'#d9ba6e')}
  for(const xx of [x-w*.44,x+w*.44]){line(p(xx,.56),p(xx,2.16),'#658994',2);for(const y of [.59,2.12])box(xx,y,zz+side*.008,.09,.09,.04,'#91a9ab')}
 }
 // Side service panels and top cooling channels stay within collision extents.
 for(const side of [-1,1]){const xx=x+side*w/2;polygon([[xx,.55,z-d*.32],[xx,1.95,z-d*.32],[xx,1.95,z+d*.32],[xx,.55,z+d*.32]],'#223c4b');line([xx,1.1,z-d*.21],[xx,1.6,z+d*.21],'#8cc1b8',2)}
 for(let i=0;i<4;i++){const zz=z-d*.28+i*d*.18;polygon([[x-w*.34,2.665,zz],[x+w*.34,2.665,zz],[x+w*.34,2.665,zz+.07],[x-w*.34,2.665,zz+.07]],'#172f3e')}
}
export function drawEnemy(e,{polygon,line},time,viewer){
 if(e.hp<=0)return;
 const type=e.type||'grunt',base=palettes[type],p=e.flash>0?{...base,armor:'#e7fff8',edge:'#ffffff'}:base,scale=e.scale||1;
 const angle=Math.atan2(e.x-viewer.x,e.z-viewer.z),c=Math.cos(angle),s=Math.sin(angle),bob=Math.sin(time*4+e.phase)*.035;
 const moving=!e.attack&&!e.dash&&Math.hypot(e.x-viewer.x,e.z-viewer.z)>(type==='weaver'?9:3),step=moving?Math.sin(time*5+e.phase)*.12:0;
 const transform=([x,y,z])=>[e.x+(x*c+z*s)*scale,(y+bob)*scale,e.z+(-x*s+z*c)*scale];
 const m=mesh(transform,polygon,line,p,Math.hypot(e.x-viewer.x,e.z-viewer.z)/scale<28),{cube,armor,face,edge}=m;
 if(type==='drone'){const hover=Math.sin(time*3+e.phase)*.12;armor(0,1.4+hover,0,.8,.62,.7);face([[-.24,1.8+hover,-.37],[.24,1.8+hover,-.37],[.16,1.6+hover,-.37],[-.16,1.6+hover,-.37]],p.glow,true);for(const side of [-1,1]){face([[side*.28,1.65+hover,0],[side*.7,1.5+hover,.1],[side*.62,1.94+hover,.3]],p.edge);cube(side*.51,1.2+hover,.04,.24,.2,.46);edge([side*.52,1.2+hover,-.1],[side*.52,1+hover,-.1],p.glow,3)}return}
 // Split legs, knee guards, pointed feet and segmented torso.
 for(const side of [-1,1]){const x=side*.25,zz=side*step;cube(x,.12,zz,.22,.65,.27,p.dark);armor(x,.39,zz-.14,.29,.31,.16);face([[x-.16,.08,zz-.12],[x+.16,.08,zz-.12],[x+.1,.08,zz-.46],[x-.09,.08,zz-.46]],p.edge);cube(x,.78,0,.22,.2,.25,p.dark)}
 armor(0,.85,0,.88,.92,.53);face([[-.32,1.59,-.28],[0,1.72,-.39],[.32,1.59,-.28],[0,1.2,-.39]],p.edge);face([[-.13,1.48,-.405],[0,1.61,-.405],[.13,1.48,-.405],[0,1.31,-.405]],p.glow,true);
 cube(0,1.78,0,.24,.12,.25,p.dark);armor(0,1.89,0,.58,.49,.47);
 // Angular visor and jaw give a clear face at medium range.
 face([[-.24,2.2,-.25],[0,2.13,-.32],[.24,2.2,-.25],[.16,2.05,-.28],[0,2.02,-.32],[-.16,2.05,-.28]],p.dark);
 edge([-.2,2.15,-.27],[-.04,2.1,-.34],p.glow,2);edge([.04,2.1,-.34],[.2,2.15,-.27],p.glow,2);face([[-.12,1.96,-.25],[0,1.87,-.3],[.12,1.96,-.25]],p.edge);
 for(const side of [-1,1]){armor(side*.53,1.39,.03,.28,.4,.43);cube(side*.56,1.05,-.03,.19,.4,.23,p.dark);cube(side*.57,1.02,-.22,.22,.22,.37);edge([side*.49,1.59,-.2],[side*.63,1.59,-.2],p.glow,2)}
 // Visible weapon emitter; elites carry blade-like shoulder fins.
 cube(.56,1.13,-.51,.19,.15,.43,p.dark);face([[.49,1.16,-.735],[.63,1.16,-.735],[.63,1.24,-.735],[.49,1.24,-.735]],p.glow,true);
 if(type!=='grunt'&&type!=='weaver')for(const side of [-1,1]){face([[side*.38,1.72,.02],[side*.69,2.12,.1],[side*.65,1.37,-.12]],p.edge);edge([side*.38,1.72,.01],[side*.69,2.12,.1],p.glow,2)}
 if(type==='weaver'){
  // A faceted crown and floating side prisms distinguish the support silhouette.
  const crown=Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return[Math.cos(a)*.52,2.16+Math.sin(a)*.52,.16]});
  for(let i=0;i<8;i++)edge(crown[i],crown[(i+1)%8],p.glow,2);
  for(const side of [-1,1]){
   const x=side*.7,y=1.72+Math.sin(time*2+e.phase)*.06;
   face([[x,y+.3,0],[x+.13,y,.02],[x,y-.2,0],[x-.13,y,.02]],p.edge);
   edge([x,y+.23,-.01],[x,y-.12,-.01],p.glow,3);
   edge([side*.4,1.5,.1],[x,y,.1],p.glow,1);
  }
 }
 if(type==='mini'||type==='boss'){
  // Twin dorsal cannon housings and a forked head crest.
  for(const side of [-1,1]){cube(side*.44,1.83,.23,.23,.35,.52);face([[side*.34,2.01,-.04],[side*.54,2.01,-.04],[side*.54,2.11,-.04],[side*.34,2.11,-.04]],p.glow,true);face([[side*.16,2.29,0],[side*.29,2.63,.1],[side*.28,2.29,-.13]],p.edge)}
  const coreColor=e.attack?'#fff09c':p.glow;
  face([[-.14,WEAKPOINT.low+.13,-.48],[0,WEAKPOINT.high,-.5],[.14,WEAKPOINT.low+.13,-.48],[0,WEAKPOINT.low,-.5]],coreColor,true);
  edge([-.12,WEAKPOINT.low+.15,-.505],[0,WEAKPOINT.high,-.505],coreColor,e.attack?3:1);
  edge([0,WEAKPOINT.high,-.505],[.12,WEAKPOINT.low+.15,-.505],coreColor,e.attack?3:1);
 }
 if(type==='boss'){
  const glow=e.hp<e.maxHp*.5?'#ff687f':p.glow;
  face([[-.2,1.4,-.43],[0,1.76,-.43],[.2,1.4,-.43],[0,1.18,-.43]],glow,true);
  for(const side of [-1,1]){face([[side*.46,1.67,.2],[side*.7,2.35,.25],[side*.57,2.04,-.12]],p.armor);edge([side*.48,1.68,.21],[side*.7,2.35,.25],glow,2)}
 }
 // Charging emitter brightens without changing the actual attack timing.
 if(e.attack){const f=1-e.attack.remaining/e.attack.windup;edge([-.21,1.44,-.43],[.21,1.44,-.43],e.attack.color,1+f*3)}
 if(e.huntMarked){const y=2.63+.3/scale,cy=y+.22;face([[-.19,cy,0],[0,cy+.2,0],[.19,cy,0],[0,cy-.2,0]],'#fff09c',true);edge([-.19,cy,0],[0,cy+.2,0],'#fff09c',2);edge([0,cy+.2,0],[.19,cy,0],'#fff09c',2)}
}

import {cameraPoint as projectCamera,screen as projectScreen,clipPolygon,clipLine} from './projection.js';
import {drawArena,drawSceneCover,drawSpaceSky} from '../scenery.js';
import {drawEnemy} from '../visuals.js';
import {drawRefractionLinks} from '../refraction.js';
import {drawProjectile,drawBeam,drawWarning,drawImpact} from '../attack-visuals.js';
import {drawCapacitor} from '../capacitors.js';
import {drawSectorEvent} from '../sector-events.js';
import {lootTypes} from '../loot.js';

// Borrow entity references for this synchronous draw only. No simulation state lives here.
export function drawWorld(ctx,frame){
 const {width:W,height:H,view,eyeHeight,time,battlefield,covers,enemies,capacitors,loot,tacticalEvent,sectorEvent,riftWarnings,impacts,attackFx,role,hookInfo,grapple,player,bolts,beams,sparks,stars}=frame;
 const polys=[],lines=[];
 const cameraPoint=p=>projectCamera(p,view,eyeHeight),screen=p=>projectScreen(p,frame);
 function polygon(points,color,glow=false){const out=clipPolygon(points.map(cameraPoint));if(out.length<3)return;polys.push({pts:out.map(screen),z:out.reduce((a,p)=>a+p[2],0)/out.length,color,glow})}
 function line(a,b,color,width=1,glow=false){const clipped=clipLine(cameraPoint(a),cameraPoint(b));if(!clipped)return;[a,b]=clipped;lines.push({a:screen(a),b:screen(b),color,width,glow,z:(a[2]+b[2])/2})}
function box(x,y,z,w,h,d,color='#152b3c',accent=null){let a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2],up=p=>[p[0],p[1]+h,p[2]];polygon([a,b,up(b),up(a)],color);polygon([b,c,up(c),up(b)],color);polygon([c,e,up(e),up(c)],color);polygon([e,a,up(a),up(e)],color);polygon([up(a),up(b),up(c),up(e)],'#203749');if(accent){polygon([[x-w/2,y+h*.73,z-d/2-.012],[x+w/2,y+h*.73,z-d/2-.012],[x+w/2,y+h*.79,z-d/2-.012],[x-w/2,y+h*.79,z-d/2-.012]],accent,true)}}
function alien(e){drawEnemy(e,{polygon,line},time,view);if(e.hp>0&&e.type&&e.type!=='grunt'){const p=cameraPoint([e.x,2.9*(e.scale||1),e.z]);if(p[2]>.15){const v=screen(p),width=Math.min(95,400/p[2]);lines.push({a:[v[0]-width/2,v[1]],b:[v[0]-width/2+width*e.hp/e.maxHp,v[1]],color:e.type==='elite'?'#ffb95c':'#e4c7ff',width:3,z:p[2],glow:true})}}}


function groundRing(x,z,r,color,width=2){for(let i=0;i<40;i++){const a=i*Math.PI/20,b=(i+1)*Math.PI/20;line([x+Math.sin(a)*r,.08,z+Math.cos(a)*r],[x+Math.sin(b)*r,.08,z+Math.cos(b)*r],color,width,true)}}
function drawAttacks(){const api={line,polygon,groundRing};for(const e of enemies)if(e.hp>0&&e.attack)drawWarning(e.attack,e,api,time);for(const warning of riftWarnings)drawWarning(warning,warning,api,time);drawSectorEvent(sectorEvent,api,time);for(const impact of impacts){drawImpact({...impact,y:.1,ground:true,total:.45},{line,groundRing});if(impact.life>.2){line([impact.x,.1,impact.z],[impact.x,12,impact.z],impact.color,10,true);line([impact.x,.1,impact.z],[impact.x,12,impact.z],'#fff0e2',3,true)}}for(const fx of attackFx)drawImpact(fx,api)}
function drawLootNodes(){for(const item of loot){const info=lootTypes[item.kind],lift=.55+Math.sin(time*3.5+item.phase)*.12;groundRing(item.x,item.z,.42,info.color,2);box(item.x,lift,item.z,.22,.28,.22,info.color);line([item.x,lift+.28,item.z],[item.x,lift+.58,item.z],info.color,2,true);line([item.x-.16,lift+.43,item.z],[item.x+.16,lift+.43,item.z],info.color,2,true)}}
function drawTacticalNode(){if(!tacticalEvent||tacticalEvent.status==='complete'||tacticalEvent.status==='expired')return;const e=tacticalEvent,pulse=.9+Math.sin(time*4)*.12,color=e.color;groundRing(e.x,e.z,e.radius,color,2);groundRing(e.x,e.z,.72*pulse,color,1);box(e.x,.55,e.z,.42,.5,.42,color);line([e.x,.55,e.z],[e.x,1.55,e.z],color,3,true);line([e.x-.28,1.15,e.z],[e.x+.28,1.15,e.z],color,2,true);if(e.status==='charging'){groundRing(e.x,e.z,.72*Math.min(1,e.progress/e.channel), '#f6ffbd',3)}}

function scene(){drawArena(battlefield,{box,line,polygon},time);
for(const b of covers)drawSceneCover(b,{polygon,line,box},battlefield.sector);drawTacticalNode();for(const t of capacitors)drawCapacitor(t,{box,line,groundRing},time);
drawLootNodes();for(const e of enemies)alien(e);drawRefractionLinks(enemies,covers,{line},time,view);
drawAttacks();if(role==='blade'&&hookInfo?.state==='ready'){const a=hookInfo.target.anchor;groundRing(a[0],a[2],.45,'#b1ffb0',3);box(a[0],a[1],a[2],.12,.12,.12,'#c8ffd0')}if(grapple)line([player.x,1.2,player.z],grapple.anchor,'#8dffe4',3,true);for(const b of bolts)drawProjectile(b,{polygon,line},time);for(const b of beams)drawBeam(b,{polygon,line});for(const s of sparks){const p=cameraPoint([s.x,s.y,s.z]);if(p[2]>.15){const v=screen(p);lines.push({a:v,b:[v[0]+2,v[1]+2],color:s.color,width:3,z:p[2],glow:true})}}
const all=[...polys.map(p=>({...p,type:0})),...lines.map(p=>({...p,type:1}))].sort((a,b)=>b.z-a.z);for(const p of all){ctx.globalAlpha=Math.max(.25,1-p.z/190);if(p.glow){ctx.shadowColor=p.color;ctx.shadowBlur=7}if(p.type===0){ctx.beginPath();p.pts.forEach((v,i)=>i?ctx.lineTo(...v):ctx.moveTo(...v));ctx.closePath();ctx.fillStyle=p.color;ctx.fill()}else{ctx.strokeStyle=p.color;ctx.lineWidth=p.width;ctx.beginPath();ctx.moveTo(...p.a);ctx.lineTo(...p.b);ctx.stroke()}ctx.shadowBlur=0}ctx.globalAlpha=1}
drawSpaceSky(ctx,W,H,battlefield.sector,view,stars,time);scene();
}

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gameRuntime} from './game-runtime.js';

// Record the production Canvas boundary, including opacity, glow and gradient stops.
// Exact command streams catch changed coordinates, paint order, styles and clipping.
function recorder(ctx={}){
 const calls=[];
 for(const name of ['fillStyle','strokeStyle','lineWidth','globalAlpha','shadowBlur','shadowColor','lineCap','font']){
  let value;Object.defineProperty(ctx,name,{configurable:true,get:()=>value,set:v=>{value=v;calls.push(['set',name,v])}});
 }
 for(const name of ['save','restore','beginPath','closePath','moveTo','lineTo','fill','stroke','fillRect','arc','ellipse','translate','scale','rotate','fillText','setTransform','clip'])ctx[name]=(...args)=>calls.push([name,...args]);
 let gradient=0;
 for(const name of ['createLinearGradient','createRadialGradient'])ctx[name]=(...args)=>{const id=++gradient;calls.push([name,id,...args]);return{id,addColorStop(...stop){calls.push(['addColorStop',id,...stop])}}};
 return{ctx,calls};
}
// Quantize Canvas numbers to one millionth for cross-platform trig portability.
// The hand-derived projection and clipping assertions below retain their exact checks.
const signature=calls=>createHash('sha256').update(JSON.stringify(calls,(_key,value)=>typeof value==='number'&&Number.isFinite(value)?Math.round(value*1e6)/1e6:value)).digest('hex');
const setup=(sector,role,state='playing')=>`
 battlefield=createBattlefield('${sector}');covers=battlefield.covers;capacitors=createCapacitors(2,covers,battlefield.capacitors);sectorEvent=createSectorEvent('${sector}',2);sectorEvent.phase='warning';sectorEvent.remaining=.9;sectorEvent.target={x:1,z:14};role='${role}';state='${state}';
 time=17;walk=.7;shake=0;seed=722;last=0;player={x:0,z:-11,yaw:.13,pitch:.04};view=player;
 enemies=[{x:1,z:8,hp:60,maxHp:90,phase:0,flash:.2,type:'elite',scale:1,cool:999},
 {x:3,z:10,hp:80,maxHp:80,phase:1,flash:0,type:'weaver',scale:1,cool:999}];
 enemies[0].attack={kind:'dash',remaining:.6,windup:1,color:'#f01234',target:{x:2,z:2}};
 riftWarnings=[{kind:'rift',x:-2,z:12,radius:2,remaining:.5,windup:1,color:'#a01234',target:{x:-2,z:12}}];
 loot=[{kind:'repair',x:2,z:4,phase:.3,life:5}];
 tacticalEvent={x:-2,z:6,radius:2,color:'#b01234',status:'charging',progress:.4,channel:1};
 impacts=[{x:0,z:9,life:.3,color:'#c01234'}];
 attackFx=[{x:1,y:1,z:7,radius:.8,life:.2,total:.3,color:'#d01234'}];
 bolts=[{x:1,y:1,z:6,vx:1,vz:-6,life:2,delay:0,color:'#e01234',homing:true}];
 beams=[{a:[0,1,1],b:[2,1,5],life:.15,color:'#901234',kind:'blade'}];
 sparks=[{x:1,y:2,z:4,vx:0,vy:0,vz:0,life:1,color:'#801234'}];
 hookInfo={state:'ready',target:{anchor:[3,2,9]}};grapple={anchor:[3,2,9]};
 bladeSwing={stage:1,elapsed:.25,duration:.5,from:{tx:.61,ty:.38,angle:0}};
 aiming=true;recoil=.8;ammo=17;reloadState.remaining=.5;reloadState.duration=1;
`;
const cases=['dock','reactor','rift','ice','garden','ruins'].flatMap(sector=>['rifle','blade'].map(role=>({sector,role,state:'playing',key:sector+'/'+role}))).concat([
 {sector:'dock',role:'rifle',state:'paused',key:'paused'},
 {sector:'dock',role:'blade',state:'menu',key:'menu'},
]);
const expected=JSON.parse(readFileSync(new URL('./fixtures/presentation-baseline.json',import.meta.url)));
for(const sample of cases)test('production Canvas characterization: '+sample.key,()=>{
 const runtime=gameRuntime();runtime.run(setup(sample.sector,sample.role,sample.state));
 if(sample.state==='menu')runtime.run('enemies=[]');
 const {calls}=recorder(runtime.run('ctx'));runtime.run('frame(0)');
 assert.equal(signature(calls),expected[sample.key]);
});

// The contract tests are dynamic so the characterization can pass before extraction.
const projection=()=>import('../dist/presentation/projection.js');
const world=()=>import('../dist/presentation/world.js');
const weapon=()=>import('../dist/presentation/weapon.js');
function freeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.freeze(value);for(const child of Object.values(value))freeze(child)}return value}
const snapshot=runtime=>runtime.run(`({width:W,height:H,focal,view,eyeHeight:1.7+(state==='playing'?Math.sin(walk)*.035:0),time,battlefield,covers,enemies,capacitors,loot,tacticalEvent,sectorEvent,riftWarnings,impacts,attackFx,role,hookInfo,grapple,player,bolts,beams,sparks,stars})`);
test('projection maps forward to center and applies explicit eye height and yaw',async()=>{
 const {cameraPoint,screen}=await projection(),view={x:2,z:3,yaw:0,pitch:0},viewport={width:800,height:600,focal:300};
 assert.deepEqual(cameraPoint([2,2,13],view,2),[0,0,10]);
 assert.deepEqual(screen([0,0,10],viewport),[400,300]);
 assert.deepEqual(screen(cameraPoint([4,3,13],view,2),viewport),[460,270]);
 const right=cameraPoint([12,2,3],{...view,yaw:Math.PI/2},2);
 assert.ok(Math.abs(right[0])<1e-12);assert.equal(right[2],10);
});
test('projection clips crossing geometry at 0.15 and omits behind geometry with original edge rules',async()=>{
 const {clipPolygon,clipLine}=await projection();
 assert.deepEqual(clipLine([0,0,.1],[2,4,.2]),[[.9999999999999998,1.9999999999999996,.15],[2,4,.2]]);
 assert.equal(clipLine([0,0,.1],[1,1,.14]),null);
 assert.deepEqual(clipLine([0,0,.15],[1,1,.15]),[[0,0,.15],[1,1,.15]]);
 assert.deepEqual(clipPolygon([[0,0,.15],[1,0,.15],[0,1,.15]]),[]);
 const points=clipPolygon([[0,0,.1],[2,0,.2],[0,2,.2]]);
 assert.equal(points.length,4);assert.equal(points.filter(p=>p[2]===.15).length,2);
 assert.deepEqual(clipPolygon([[0,0,-1],[1,0,-1],[0,1,-1]]),[]);
});
test('world and weapons render frozen snapshots independently without DOM or random access',async()=>{
 const {drawWorld}=await world(),{drawWeapon}=await weapon();
 for(const sample of cases.filter(s=>s.state==='playing')){
  const runtime=gameRuntime();runtime.run(setup(sample.sector,sample.role,'paused'));
  const frame=freeze(snapshot(runtime)),before=JSON.stringify(frame),a=recorder(),b=recorder();
  const random=Math.random;Math.random=()=>{throw Error('renderer consumed RNG')};
  try{drawWorld(a.ctx,frame);drawWorld(b.ctx,frame)}finally{Math.random=random}assert.equal(signature(a.calls),signature(b.calls));assert.equal(a.ctx.globalAlpha,1);
  const wf=freeze({width:1280,height:720,role:sample.role,bladeSwing:frame.role==='blade'?runtime.run('bladeSwing'):null,aiming:true,walk:.7,recoil:.8,ammo:17,reloading:.5,reloadProgress:.5});
  const weaponBefore=JSON.stringify(wf);Math.random=()=>{throw Error('weapon consumed RNG')};
  try{drawWeapon(a.ctx,wf)}finally{Math.random=random}
  assert.equal(JSON.stringify(wf),weaponBefore);assert.equal(JSON.stringify(frame),before);assert.ok(a.calls.length>100);
 }
});
test('world consumes explicit covers and independently renders hook and effects',async()=>{
 const {drawWorld}=await world(),runtime=gameRuntime();runtime.run(setup('dock','blade','paused'));
 const frame=snapshot(runtime),full=recorder(),empty=recorder(),effects=recorder();
 drawWorld(full.ctx,freeze(frame));drawWorld(empty.ctx,freeze({...frame,covers:[]}));
 assert.notEqual(signature(full.calls),signature(empty.calls),'covers come from snapshot rather than battlefield');
 drawWorld(effects.ctx,freeze({...frame,hookInfo:null,grapple:null,impacts:[],attackFx:[],bolts:[],beams:[],sparks:[],riftWarnings:[],sectorEvent:null}));
 assert.notEqual(signature(full.calls),signature(effects.calls));
 for(const color of ['#b1ffb0','#8dffe4','#d01234','#e01234','#801234','#77cfff'])assert.ok(full.calls.some(c=>c.includes(color)),color+' visible');
});

test('world clips visible beams and rejects geometry behind the camera',async()=>{
 const {drawWorld}=await world(),runtime=gameRuntime();runtime.run(setup('dock','rifle','paused'));
 const frame={...snapshot(runtime),width:200,height:100,focal:100,view:{x:0,z:0,yaw:0,pitch:0},eyeHeight:1.7,enemies:[],covers:[],capacitors:[],loot:[],tacticalEvent:null,sectorEvent:null,riftWarnings:[],impacts:[],attackFx:[],hookInfo:null,grapple:null,bolts:[],sparks:[],beams:[
  {a:[0,1.7,.1],b:[.02,1.7,.2],color:'#cross'},
  {a:[0,1.7,-2],b:[0,1.7,-1],color:'#behind'},
 ]},capture=recorder();drawWorld(capture.ctx,freeze(frame));
 const index=capture.calls.findIndex((c,i)=>c[0]==='set'&&c[1]==='strokeStyle'&&c[2]==='#cross'&&capture.calls[i+1]?.[2]===5);
 assert.ok(index>=0);assert.equal(capture.calls.some(c=>c.includes('#behind')),false);
 assert.deepEqual(capture.calls[index+3],['moveTo',106.66666666666667,50]);
 assert.deepEqual(capture.calls[index+4],['lineTo',110,50]);
 assert.equal(capture.ctx.globalAlpha,1);assert.equal(capture.ctx.shadowBlur,0);
});
test('world keeps polygons before lines at equal depth and preserves line insertion order',async()=>{
 const {drawWorld}=await world(),runtime=gameRuntime();runtime.run(setup('dock','rifle','paused'));
 const frame={...snapshot(runtime),view:{x:0,z:0,yaw:0,pitch:0},enemies:[],covers:[],capacitors:[],loot:[],tacticalEvent:null,sectorEvent:null,riftWarnings:[],impacts:[],attackFx:[],hookInfo:null,grapple:null,sparks:[],
 bolts:[{x:0,y:1,z:2,vx:0,vz:0,life:1,color:'#tie'}],
 beams:[{a:[0,1,2],b:[1,1,2],color:'#first'},{a:[0,1,2],b:[1,1,2],color:'#second'}]},capture=recorder();
 drawWorld(capture.ctx,freeze(frame));
 const fills=capture.calls.map((c,i)=>c[0]==='set'&&c[1]==='fillStyle'&&c[2]==='#tie'?i:-1).filter(i=>i>=0);
 const stroke=color=>capture.calls.findIndex(c=>c[0]==='set'&&c[1]==='strokeStyle'&&c[2]===color);
 assert.equal(fills.length,4);assert.ok(Math.max(...fills)<stroke('#tie'));
 assert.ok(stroke('#tie')<stroke('#first'));assert.ok(stroke('#first')<stroke('#second'));
});

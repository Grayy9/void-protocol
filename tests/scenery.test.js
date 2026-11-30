import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sectors,createBattlefield} from '../dist/battlefields.js';
import {drawArena,drawSceneCover,drawSector} from '../dist/scenery.js';

function capture(){
 const points=[],boxes=[],colors=new Set();let count=0;
 return{points,boxes,colors,get count(){return count},api:{
  polygon(ps,color){points.push(...ps);colors.add(color);count++},
  line(a,b,color){points.push(a,b);colors.add(color);count++},
  box(x,y,z,w,h,d,color){boxes.push([x,y,z,w,h,d]);colors.add(color);points.push([x-w/2,y,z-d/2],[x+w/2,y+h,z+d/2]);count++}
 }};
}
test('all sector environments render finite geometry within a fixed drawing budget',()=>{
 const signatures=new Set();
 for(const sector of sectors){
  const captureA=capture();drawArena(createBattlefield(sector.id),captureA.api,17);
  assert.ok(captureA.count>100&&captureA.count<2200,sector.id+' drawing budget '+captureA.count);
  assert.ok(captureA.points.every(p=>p.length===3&&p.every(Number.isFinite)),sector.id+' finite mesh');
  signatures.add(JSON.stringify(captureA.points));
 }
 assert.equal(signatures.size,6);
});
test('themed cover stays inside its collision footprint and reaches the collision roof',()=>{
 for(const sector of sectors){
  const cover={x:2,z:4,w:5,d:4},c=capture();drawSceneCover(cover,c.api,sector);
  assert.ok(c.points.length>16,sector.id);
  assert.ok(c.points.every(([x,y,z])=>Math.abs(x-2)<=2.53&&Math.abs(z-4)<=2.03&&y>=0&&y<=2.67),sector.id+' cover mesh');
  assert.ok(Math.max(...c.points.map(p=>p[1]))>=2.65,sector.id+' roof height');
 }
});

test('every sector deck alternates its two authored floor materials',()=>{
 for(const sector of sectors){
  const colors=new Set();
  drawArena(createBattlefield(sector.id),{box(){},line(){},polygon(ps,color){if(ps.every(p=>p[1]===.003))colors.add(color)}},0);
  assert.deepEqual(colors,new Set([sector.floor,sector.ground]),sector.id+' deck materials');
 }
});

test('decorative skyline faces never cut into the playable deck at player height',()=>{
 for(const sector of sectors){
  const faces=[];
  drawSector(sector,{box(){},line(){},polygon(ps){faces.push(ps)}},0);
  for(const face of faces){
   const cuts=[];
   for(let i=0;i<face.length;i++){
    const a=face[i],b=face[(i+1)%face.length];
    if((a[1]<1.7)===(b[1]<1.7))continue;
    const t=(1.7-a[1])/(b[1]-a[1]);cuts.push([a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t]);
   }
   if(cuts.length<2)continue;
   for(let i=0;i<=20;i++){
    const t=i/20,x=cuts[0][0]+(cuts[1][0]-cuts[0][0])*t,z=cuts[0][1]+(cuts[1][1]-cuts[0][1])*t;
    assert.ok(Math.abs(x)>=23.2||z<=-17||z>=48,sector.id+' invisible skyline wall at '+x+','+z);
   }
  }
 }
});

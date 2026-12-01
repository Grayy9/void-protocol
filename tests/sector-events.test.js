import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSectorEvent,advanceSectorEvent,sectorEventAffects,sectorEventMoveScale,pullFromSectorEvent,drawSectorEvent} from '../dist/sector-events.js';

test('wave one has no environmental event and each later sector selects its own counterable event',()=>{
 const ids=['dock','reactor','rift','ice','garden','ruins'];
 assert.equal(createSectorEvent('dock',1),null);
 const events=ids.map(id=>createSectorEvent(id,2,{x:2,z:10,yaw:0}));
 assert.ok(events.every(Boolean));
 assert.equal(new Set(events.map(event=>event.name)).size,6);
 assert.ok(events.every(event=>event.phase==='cooldown'&&event.remaining>0));
 assert.equal(createSectorEvent('unknown',2),null);
});

test('a warning snapshots the affected lane or area and each cycle resolves once',()=>{
 const event=createSectorEvent('dock',2,{x:2,z:10,yaw:0});
 let step=advanceSectorEvent(event,event.remaining,{x:2,z:10,yaw:0});
 assert.equal(step.warning,true);
 assert.equal(step.impact,false);
 assert.equal(event.phase,'warning');
 assert.deepEqual(event.target,{x:0,z:10});
 step=advanceSectorEvent(event,event.remaining,{x:2,z:30,yaw:0});
 assert.equal(step.impact,true);
 assert.equal(event.phase,'active');
 assert.deepEqual(event.target,{x:0,z:10});
 step=advanceSectorEvent(event,event.remaining,{x:2,z:30,yaw:0});
 assert.equal(step.finished,true);
 assert.equal(event.phase,'cooldown');
 assert.equal(advanceSectorEvent(event,.01,{x:2,z:30,yaw:0}).impact,false);
});

test('magnetic rail marks a crosswise lane and nearby cover blocks its sweep',()=>{
 const event=createSectorEvent('dock',2,{x:0,z:10,yaw:0});
 event.phase='warning';event.target={x:0,z:10};
 assert.equal(sectorEventAffects(event,{x:4,z:10.8},[]),true);
 assert.equal(sectorEventAffects(event,{x:4,z:12},[]),false);
 assert.equal(sectorEventAffects(event,{x:12,z:10},[{x:0,z:10,w:4,d:3}]),false);
});

test('magnetic rail telegraphs cover both walkable deck edges in warning and active phases',()=>{
 for(const phase of ['warning','active']){
  const event=createSectorEvent('dock',2),polygons=[],lines=[];
  event.phase=phase;event.target={x:0,z:10};
  drawSectorEvent(event,{polygon:points=>polygons.push(points),line:(a,b)=>lines.push([a,b]),groundRing(){}},0);
  const xs=polygons[0].map(point=>point[0]);
  for(const x of [-23.2,23.2]){
   assert.equal(sectorEventAffects(event,{x,z:10},[]),true);
   assert.ok(x>=Math.min(...xs)&&x<=Math.max(...xs),phase+' marks the edge at '+x);
   assert.ok(lines.some(points=>points.some(point=>point[0]===x)),phase+' boundary line reaches '+x);
  }
 }
});

test('a marked burst can be escaped and cover blocks the line from its center',()=>{
 const event=createSectorEvent('reactor',2,{x:0,z:10,yaw:0});
 event.phase='warning';event.target={x:0,z:10};
 assert.equal(sectorEventAffects(event,{x:0,z:12},[]),true);
 assert.equal(sectorEventAffects(event,{x:0,z:14.3},[]),false);
 assert.equal(sectorEventAffects(event,{x:0,z:12},[{x:0,z:11,w:3,d:2}]),false);
});

test('the ice strike leaves safe weaving gaps between its three crystal columns',()=>{
 const event=createSectorEvent('ice',2,{x:0,z:10,yaw:0});
 event.phase='warning';event.target={x:0,z:10};
 assert.equal(event.kind,'shards');
 assert.equal(sectorEventAffects(event,{x:-2.4,z:10},[]),true);
 assert.equal(sectorEventAffects(event,{x:-1.2,z:10},[]),false);
 assert.equal(sectorEventAffects(event,{x:0,z:10},[]),true);
 assert.equal(sectorEventAffects(event,{x:2.4,z:12},[{x:2.4,z:11,w:2,d:1}]),false);
});

test('the sanctuary resonance only hits the expanding annulus, leaving its center and exterior safe',()=>{
 const event=createSectorEvent('ruins',2,{x:0,z:0,yaw:0});
 event.phase='warning';event.target={x:0,z:0};
 assert.equal(sectorEventAffects(event,{x:0,z:0},[]),false);
 assert.equal(sectorEventAffects(event,{x:0,z:event.radius},[]),true);
 assert.equal(sectorEventAffects(event,{x:0,z:event.radius+event.thickness+1},[]),false);
});

test('the garden cloud slows both sides while exposed to the active cloud',()=>{
 const event=createSectorEvent('garden',2,{x:0,z:0,yaw:0});
 event.phase='active';event.target={x:0,z:0};
 assert.equal(sectorEventMoveScale(event,{x:0,z:2},[]),.58);
 assert.equal(sectorEventMoveScale(event,{x:0,z:2},[{x:0,z:1,w:3,d:2}]),1);
 assert.equal(sectorEventMoveScale(event,{x:0,z:6},[]),1);
});

test('the exposed rift pulls actors toward its center without moving through cover',()=>{
 const event=createSectorEvent('rift',2,{x:0,z:0,yaw:0});
 event.phase='active';event.target={x:0,z:0};
 assert.deepEqual(pullFromSectorEvent(event,{x:0,z:3},.5,[]),{x:0,z:1.75});
 assert.deepEqual(pullFromSectorEvent(event,{x:0,z:3},.5,[{x:0,z:1.5,w:2,d:1}]),{x:0,z:3});
});

test('all six telegraphs emit finite world geometry and the ice event draws three drops',()=>{
 const ids=['dock','reactor','rift','ice','garden','ruins'];
 for(const id of ids){
  const calls=[],api={
   line:(...args)=>calls.push(args),
   polygon:(...args)=>calls.push(args),
   groundRing:(...args)=>calls.push(args)
  };
  const event=createSectorEvent(id,2,{x:1,z:8,yaw:0});event.phase='warning';event.target={x:1,z:8};
  drawSectorEvent(event,api,1);
  assert.ok(calls.length>0,id+' warning geometry');
  assert.ok(calls.flat(Infinity).filter(value=>typeof value==='number').every(Number.isFinite),id+' finite geometry');
  if(id==='ice')assert.equal(calls.filter(call=>call[0]?.length===3&&call[1]?.length===3).length>=3,true);
 }
});

test('ground telegraphs keep their true hit boundary at every pulse phase',()=>{
 for(const [id,expected] of [['reactor',[4.2]],['rift',[4.1]],['garden',[3.8]],['ruins',[3.25,5.15]],['ice',[1.05]]]){
  for(const time of [0,.2,1]){
   const radii=[],event=createSectorEvent(id,2);event.phase='warning';event.target={x:0,z:0};
   drawSectorEvent(event,{line(){},polygon(){},groundRing:(x,z,radius)=>radii.push(radius)},time);
   for(const radius of expected)assert.ok(radii.some(value=>Math.abs(value-radius)<1e-8),id+' true boundary '+radius);
  }
 }
});

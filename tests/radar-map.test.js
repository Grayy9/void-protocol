import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function drawingFixture(){
 const calls=[],runtime=gameRuntime(new Map(),calls);
 calls.length=0;
 return{...runtime,calls};
}
function filledPaths(calls){
 let path=[];const fills=[];
 for(const call of calls){
  if(call.name==='beginPath')path=[];
  if(call.name==='moveTo'||call.name==='lineTo')path.push(call.args);
  if(call.name==='fill')fills.push({points:path.map(p=>p.slice()),color:call.fillStyle});
 }
 return fills;
}
function containsPoint(path,[x,y]){return path.points.some(p=>Math.abs(p[0]-x)<1e-6&&Math.abs(p[1]-y)<1e-6)}

test('radar draws the actual cover geometry for every sector',()=>{
 const cases=[['dock',[57.15,53.75]],['reactor',[54.6,56.3]],['rift',[53.75,53.75]],['ice',[51.2,59.7]],['garden',[53.75,54.6]],['ruins',[52.9,49.5]]];
 for(const [id,point] of cases){
  const {run,nodes,calls}=drawingFixture();nodes.home.onclick();
  run(`selectSector('${id}');start()`);calls.length=0;run('drawRadar()');
  assert.ok(filledPaths(calls).some(path=>path.points.length===4&&containsPoint(path,point)),id+' cover corner');
  assert.ok(calls.some(c=>c.name==='clip'),id+' circle clipping');
 }
});

test('radar cover rotates with the view and follows player movement',()=>{
 const {run,calls}=drawingFixture();
 run('player={x:0,z:-11,yaw:Math.PI/2,pitch:0};drawRadar()');
 assert.ok(filledPaths(calls).some(path=>path.points.length===4&&containsPoint(path,[53.75,92.85])));
 calls.length=0;run('player.x=2;drawRadar()');
 assert.ok(filledPaths(calls).some(path=>path.points.length===4&&containsPoint(path,[53.75,96.25])));
});

test('live energy tanks use cyan or amber markers, spent tanks disappear',()=>{
 const {run,calls}=drawingFixture();
 run("capacitors=[{x:0,z:-1,status:'idle'},{x:5,z:-1,status:'arming'},{x:-5,z:-1,status:'spent'}];drawRadar()");
 const squares=calls.filter(c=>c.name==='strokeRect');
 assert.equal(squares.length,2);
 assert.ok(squares.some(c=>c.strokeStyle==='#8feaff'&&Math.abs(c.args[0]-72.5)<1e-9));
 assert.ok(squares.some(c=>c.strokeStyle==='#ffcb79'&&Math.abs(c.args[0]-81)<1e-9));
});

test('active hunt target has a distinct gold marker and dead enemies are absent',()=>{
 const {run,calls}=drawingFixture();
 run("enemies=[{x:0,z:-1,hp:100,type:'elite'},{x:4,z:-1,hp:0,type:'grunt'}];huntContract={status:'active',target:enemies[0]};drawRadar()");
 assert.ok(calls.some(c=>c.name==='stroke'&&c.strokeStyle==='#ffd879'));
 assert.equal(calls.filter(c=>c.name==='fillRect'&&c.fillStyle==='#ff669f').length,1);
 calls.length=0;run("huntContract.status='expired';drawRadar()");
 assert.equal(calls.some(c=>c.name==='stroke'&&c.strokeStyle==='#ffd879'),false);
});

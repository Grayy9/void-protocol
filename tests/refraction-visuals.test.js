import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawEnemy} from '../dist/visuals.js';
import * as refraction from '../dist/refraction.js';
import {gameRuntime} from './game-runtime.js';

function geometry(){
 const lines=[],faces=[];
 return{lines,faces,api:{line:(a,b,color,width)=>lines.push({a,b,color,width}),polygon:(points,color)=>faces.push({points,color})}};
}
const target={type:'grunt',x:0,z:0,hp:60,scale:1},source={type:'weaver',x:3,z:4,hp:160,scale:1.05};

test('weaver model has finite close and distant geometry within the existing mesh budget',()=>{
 for(const distance of [4,35,80]){
  const {api,lines,faces}=geometry();
  drawEnemy({...source,phase:0,flash:0},api,1,{x:0,z:4-distance});
  assert.ok(faces.length>=20&&faces.length<=160,'bounded mesh faces');
  assert.ok(lines.length>=10&&lines.length<=50,'bounded model accents');
  for(const point of [...faces.flatMap(f=>f.points),...lines.flatMap(l=>[l.a,l.b])])assert.ok(point.every(Number.isFinite));
 }
});

test('visible protection has one nearest-source tether and a bounded target outline',()=>{
 const {api,lines}=geometry();
 refraction.drawRefractionLinks?.([target,source,{...source,x:8,z:0}],[],api,0,{x:0,z:-11});
 const tethers=lines.filter(l=>l.a[0]===3&&l.a[2]===4&&l.b[0]===0&&l.b[2]===0);
 assert.equal(tethers.length,1,'one visible link to the nearest source');
 assert.ok(lines.length>=7&&lines.length<=9,'one tether plus a small shield contour');
 for(const point of lines.flatMap(l=>[l.a,l.b]))assert.ok(point.every(Number.isFinite));
});

test('protection drawing vanishes with source death, blocked sight or target death',()=>{
 for(const [enemies,covers] of [
  [[target,{...source,hp:0}],[]],
  [[target,source],[{x:1.5,z:2,w:1,d:1}]],
  [[{...target,hp:0},source],[]],
  [[{...source,x:0,z:0},source],[]]
 ]){
  const {api,lines}=geometry();
  refraction.drawRefractionLinks?.(enemies,covers,api,0,{x:0,z:-11});
  assert.equal(lines.length,0);
 }
});

test('radar distinguishes the support source and removes protected markers across cover',()=>{
 const calls=[],{run}=gameRuntime(new Map(),calls);
 run("covers=[];battlefield={...battlefield,covers:[]};capacitors=[];tacticalEvent=null;huntContract=null;enemies=[{type:'grunt',x:0,z:-1,hp:60},{type:'weaver',x:3,z:0,hp:160}]");
 calls.length=0;run('drawRadar()');
 assert.ok(calls.some(c=>c.name==='stroke'&&c.strokeStyle==='#77cfff'),'source glyph');
 assert.ok(calls.some(c=>c.name==='arc'&&Math.abs(c.args[0]-75)<1e-9&&Math.abs(c.args[1]-58)<1e-9&&c.args[2]===4),'protected target halo');
 calls.length=0;run('covers=[{x:1.5,z:-.5,w:1,d:1}];battlefield={...battlefield,covers};drawRadar()');
 assert.equal(calls.some(c=>c.name==='arc'&&c.args[2]===4),false);
 calls.length=0;run('enemies[1].hp=0;drawRadar()');
 assert.equal(calls.some(c=>c.name==='stroke'&&c.strokeStyle==='#77cfff'),false);
});

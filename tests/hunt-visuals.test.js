import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawEnemy} from '../dist/visuals.js';

test('a marked hunt target renders a visible gold marker above its model',()=>{
  const polygons=[];
  const target={type:'elite',x:0,z:8,scale:1.15,hp:100,maxHp:140,phase:0,flash:0,huntMarked:true};
  drawEnemy(target,{polygon:(points,color,glow)=>polygons.push({points,color,glow}),line(){}},0,{x:0,z:0});
  assert.ok(polygons.some(p=>p.color==='#fff09c'&&p.glow&&p.points.length===4));
});


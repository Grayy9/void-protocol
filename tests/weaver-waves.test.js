import {test} from 'node:test';
import assert from 'node:assert/strict';
import {waveTypes,enemyStats} from '../dist/progression.js';
import {gameRuntime} from './game-runtime.js';

test('weavers replace a grunt on recurring late waves without inflating the wave budget',()=>{
 for(let wave=1;wave<=40;wave++){
  const types=waveTypes(wave),expected=wave>=6&&wave%3===0?1:0;
  assert.equal(types.filter(t=>t==='weaver').length,expected,'wave '+wave);
  assert.equal(types.length,Math.min(4+wave*2,20)+(wave%3===0||wave%5===0?1:0));
  if(wave%5===0)assert.ok(types.includes('boss'));
  else if(wave%3===0)assert.ok(types.includes('mini'));
 }
 const weaver=enemyStats('weaver',6);
 assert.equal(weaver.name,'织盾者');
 assert.ok(weaver.hp>enemyStats('grunt',6).hp&&weaver.hp<enemyStats('mini',6).hp);
});

test('support enemies spawn on all six maps with valid combat stats and clear cover',()=>{
 const {run}=gameRuntime();
 for(const id of ['dock','reactor','rift','ice','garden','ruins']){
  run(`selectedSector=(sectors.findIndex(s=>s.id==='${id}')+5)%6;wave=5;spawnWave()`);
  assert.equal(run('battlefield.sector.id'),id);
  assert.equal(run("enemies.filter(e=>e.type==='weaver').length"),1,id);
  assert.ok(run("enemies.filter(e=>e.type==='weaver').every(e=>Number.isFinite(e.hp)&&Number.isFinite(e.damage)&&!blocked(e.x,e.z,covers,e.scale*.7))"),id);
 }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshStats,applyBuff,offerBuffs,waveTypes,enemyStats} from '../dist/progression.js';
test('waves introduce elites, minibosses and bosses',()=>{assert.ok(waveTypes(2).includes('elite'));assert.ok(waveTypes(3).includes('mini'));assert.ok(waveTypes(5).includes('boss'));assert.ok(enemyStats('boss',5).hp>enemyStats('mini',3).hp)});
test('three unique upgrades, permanent stacking and fresh restart stats',()=>{const s=freshStats();assert.equal(new Set(offerBuffs(()=>.3).map(b=>b.id)).size,3);applyBuff(s,'damage');applyBuff(s,'damage');assert.equal(s.damage,50);applyBuff(s,'health');assert.equal(s.maxHp,125);assert.equal(freshStats().maxHp,100);for(let i=0;i<30;i++)applyBuff(s,'armor');assert.ok(s.armor<=.6)});

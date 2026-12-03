import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function hookRun(extra=''){
 const runtime=gameRuntime();runtime.run(`selectedRole='blade';start();covers=[];sectorEvent=null;capacitors=[];loot=[];tacticalEvent=null;huntContract=null;
 enemies=[{...enemyStats('grunt',1),x:20,z:40,hp:60,maxHp:60,cool:999,speed:0,phase:0,flash:0}];
 player={x:0,z:0,yaw:0,pitch:-.2};stats.dodge=0;${extra}`);
 return runtime;
}

test('an unupgraded hook leaves an existing resource shield lifetime unchanged',()=>{
 for(const lifetime of [.2,4.9]){
  const {run}=hookRun(`shield=24;shieldTime=${lifetime};launchHook()`);
  assert.equal(run('!!grapple'),true);assert.equal(run('hookCD'),3);
  assert.equal(run('shield'),24);assert.equal(run('shieldTime'),lifetime);
 }
});

test('an unupgraded hook cannot keep an almost-expired shield alive through damage',()=>{
 const {run}=hookRun('applyLoot("shield",0,0);shieldTime=.01;launchHook();advanceFrame(.02);takeDamage(12)');
 assert.equal(run('shield'),0);assert.equal(run('hp'),88);assert.equal(run('report.absorbed'),0);
});

test('hook shield upgrades preserve the longer lifetime of an existing resource shield',()=>{
 const {run}=hookRun('applyBuff(stats,"hookshield");shield=24;shieldTime=4.9;launchHook()');
 assert.equal(run('shield'),24);assert.equal(run('shieldTime'),4.9);
});

test('each hook shield rank grants its real amount for four seconds without additive stacking',()=>{
 for(const [rank,amount] of [[1,20],[2,40],[3,60]]){
  const {run}=hookRun(`for(let i=0;i<${rank};i++)applyBuff(stats,'hookshield');launchHook()`);
  assert.equal(run('shield'),amount);assert.equal(run('shieldTime'),4);
  run('takeDamage(12);grapple=null;hookCD=0;launchHook()');
  assert.equal(run('shield'),amount);assert.equal(run('hp'),100);assert.equal(run('report.absorbed'),12);
 }
});

test('a shield upgrade replenishes a weaker shield and refreshes its shorter lifetime',()=>{
 const {run}=hookRun('applyBuff(stats,"hookshield");shield=8;shieldTime=.2;launchHook()');
 assert.equal(run('shield'),20);assert.equal(run('shieldTime'),4);
});

test('a failed or suspended hook never grants or refreshes a shield',()=>{
 for(const block of ["player.pitch=.2",'hookCD=1','grapple={x:0,z:10}','activateDodge()','pause()','openDetails()','showUpgrades()',"role='rifle'"]){
  const {run}=hookRun(`applyBuff(stats,'hookshield');shield=8;shieldTime=.2;${block};launchHook()`);
  assert.equal(run('shield'),8,block);assert.equal(run('shieldTime'),.2,block);
 }
});

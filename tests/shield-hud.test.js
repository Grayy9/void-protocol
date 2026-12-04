import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function shieldRun(){
 const runtime=gameRuntime();runtime.run(`capacitors=[];sectorEvent=null;loot=[];tacticalEvent=null;huntContract=null;
 enemies=[{...enemyStats('grunt',1),x:20,z:40,hp:60,maxHp:60,cool:999,speed:0,phase:0,flash:0}];bolts=[];stats.dodge=0;`);
 runtime.run('$("shield-status");$("shield-label");$("shield-time")');
 return runtime;
}

test('resource shield HUD displays live protection and its remaining time',()=>{
 const {run,nodes}=shieldRun();run('applyLoot("shield",player.x,player.z);sync()');
 assert.equal(nodes['shield-status'].dataset.state,'active');
 assert.match(nodes['shield-label'].textContent,/护盾 24/);
 assert.equal(nodes['shield-time'].textContent,'5.0s');
 run('advanceFrame(.25);renderCombatInfo()');
 assert.equal(nodes['shield-time'].textContent,'4.8s');
 assert.match(nodes['shield-status']['aria-label'],/护盾 24.*4.8/);
});

test('last-second shield protection has a text warning and positive remaining time',()=>{
 const {run,nodes}=shieldRun();run('shield=8;shieldTime=.96;sync()');
 assert.equal(nodes['shield-status'].dataset.state,'expiring');
 assert.match(nodes['shield-label'].textContent,/将消退/);assert.match(nodes['shield-label'].textContent,/8/);
 run('shieldTime=.01;sync()');
 assert.equal(nodes['shield-time'].textContent,'0.1s');
 run('advanceFrame(.02);renderCombatInfo()');
 assert.equal(nodes['shield-status'].dataset.state,'inactive');
 assert.equal(nodes['shield-status']['aria-hidden'],'true');
});

test('incoming shield absorption updates the displayed value and hides depleted protection',()=>{
 const {run,nodes}=shieldRun();run('applyLoot("shield",player.x,player.z);takeDamage(12)');
 assert.match(nodes['shield-label'].textContent,/12/);assert.equal(run('hp'),100);
 run('takeDamage(15)');
 assert.equal(run('hp'),97);assert.equal(nodes['shield-status'].dataset.state,'inactive');
 assert.equal(nodes['shield-label'].textContent,'');assert.equal(nodes['shield-time'].textContent,'');
});

test('hook shield display uses actual merged amount and the longer existing lifetime',()=>{
 const {run,nodes}=shieldRun();run(`selectedRole='blade';start();covers=[];sectorEvent=null;capacitors=[];player.pitch=-.2;
 applyBuff(stats,'hookshield');applyBuff(stats,'hookshield');applyLoot('shield',player.x,player.z);launchHook()`);
 assert.match(nodes['shield-label'].textContent,/40/);assert.equal(nodes['shield-time'].textContent,'5.0s');
});

test('shield countdown display freezes during pause, details and wave upgrades',()=>{
 for(const suspend of ['pause()','openDetails()','showUpgrades()']){
  const {run,nodes}=shieldRun();run('applyLoot("shield",0,0);sync();'+suspend);
  assert.equal(nodes['shield-time'].textContent,'5.0s');const label=nodes['shield-time'].textContent;run('advanceFrame(2);sync()');
  assert.equal(nodes['shield-time'].textContent,label,suspend);assert.equal(run('shieldTime'),5);
 }
});

test('redeployment clears the prior shield display immediately',()=>{
 const {run,nodes}=shieldRun();run('applyLoot("shield",0,0);sync();start()');
 assert.equal(nodes['shield-status'].dataset.state,'inactive');assert.equal(nodes['shield-status']['aria-hidden'],'true');
 assert.equal(nodes['shield-time'].textContent,'');
});

test('suspending between HUD ticks captures the exact frozen shield state',()=>{
 for(const suspend of ['pause()','openDetails()','showUpgrades()']){
  const {run,nodes}=shieldRun();run(`shield=24;shieldTime=1.02;renderCombatInfo();advanceFrame(.025);${suspend}`);
  assert.equal(nodes['shield-status'].dataset.state,'expiring',suspend);
  assert.equal(nodes['shield-time'].textContent,'1.0s',suspend);
  const time=run('shieldTime');run('advanceFrame(2)');
  assert.equal(run('shieldTime'),time);assert.equal(nodes['shield-time'].textContent,'1.0s');
 }
});

test('nominal one-second protection consistently enters its expiry warning',()=>{
 const {run,nodes}=shieldRun();run('applyLoot("shield",0,0);advanceFrame(4);renderCombatInfo()');
 assert.equal(nodes['shield-time'].textContent,'1.0s');assert.equal(nodes['shield-status'].dataset.state,'expiring');
});

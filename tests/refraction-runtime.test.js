import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function setup(role='rifle'){
 const runtime=gameRuntime();
 runtime.run(`selectedRole='${role}';start();covers=[];capacitors=[];player={x:0,z:-11,yaw:0,pitch:0};enemies=[{...enemyStats('grunt',1),x:0,z:-8,hp:500,maxHp:500,cool:999,speed:0,phase:0},{type:'weaver',name:'织盾者',x:3,z:-7,hp:160,maxHp:160,scale:1.05,damage:10,delay:3.8,cool:999,speed:0,phase:0,flash:0}];`);
 return runtime;
}

test('rifle, slash and both Q skills apply refraction to their real direct hits',()=>{
 for(const [role,attack,remaining] of [['rifle','fire()',480.5],['blade','fire()',457.75],['rifle','activeSkill()',451.25],['blade','activeSkill()',464.25]]){
  const {run}=setup(role);run(attack);
  assert.equal(run('enemies[0].hp'),remaining,role+' '+attack);
  assert.equal(run('report.damage'),500-remaining);
 }
});

test('refraction requires a live source within eight meters and unobstructed sight',()=>{
 for(const [change,remaining] of [
  ['enemies[1].x=8;enemies[1].z=-8',480.5],
  ['enemies[1].x=8.001;enemies[1].z=-8',470],
  ['enemies[1].hp=0',470],
  ['covers=[{x:1.5,z:-7.5,w:.5,d:1}]',470],
  ['enemies[0].x=3;enemies[0].z=-7;enemies[1].x=3;enemies[1].z=-7',480.5]
 ]){
  const {run}=setup();run(change+';strikeEnemy(enemies[0],30)');
  assert.equal(run('enemies[0].hp'),remaining,change);
 }
});

test('multiple sources never stack and weavers cannot protect themselves or each other',()=>{
 const {run}=setup();
 run('enemies.push({...enemies[1],x:-2});strikeEnemy(enemies[0],100)');
 assert.equal(run('enemies[0].hp'),435);
 run('strikeEnemy(enemies[1],30);strikeEnemy(enemies[2],30)');
 assert.equal(run('enemies[1].hp'),130);
 assert.equal(run('enemies[2].hp'),130);
});

test('source death removes protection before later hits in piercing, slash and both Q skills',()=>{
 for(const [role,attack,remaining,damage] of [['rifle','fire()',470,50],['blade','fire()',435,85],['rifle','activeSkill()',425,95],['blade','activeSkill()',445,75]]){
  const {run}=setup(role);
  run('enemies[1].x=0;enemies[1].z=-9.5;enemies[1].hp=20;enemies.reverse();stats.pierce=1;'+attack);
  assert.ok(run('enemies[0].hp<=0'));
  assert.equal(run('enemies[1].hp'),remaining,role+' '+attack);
  assert.equal(run('kills'),1);
  assert.equal(run('report.kills.weaver'),1);
  assert.equal(run('report.damage'),damage);
 }
});

test('execute and critical modifiers precede refraction, with capped overkill lifesteal and one kill',()=>{
 const {run}=setup();
 run('hp=50;stats.crit=1;stats.execute=.2;stats.leech=.1;enemies[0].hp=140;strikeEnemy(enemies[0],30)');
 assert.ok(Math.abs(run('enemies[0].hp')-93.2)<1e-9);
 assert.ok(Math.abs(run('report.damage')-46.8)<1e-9);
 run('enemies[0].hp=15;strikeEnemy(enemies[0],30);strikeEnemy(enemies[0],30)');
 assert.ok(Math.abs(run('report.damage')-61.8)<1e-9);
 assert.ok(Math.abs(run('hp')-56.18)<1e-9);
 assert.equal(run('kills'),1);assert.equal(run('overdriveState.streak'),1);
});

test('arc damage bypasses refraction while reporting only real damage for lifesteal',()=>{
 const {run}=setup();
 run('hp=50;stats.chain=.2;stats.leech=.1;enemies.push({...enemies[0],x:1,z:-8});fire()');
 assert.equal(run('enemies[0].hp'),480.5);
 assert.equal(run('enemies[2].hp'),494);
 assert.equal(run('report.damage'),25.5);
 assert.ok(Math.abs(run('hp')-52.55)<1e-9);
});

test('capacitor and rift damage bypass refraction without crediting extra kills',()=>{
 const pulse=setup();
 pulse.run("capacitors=[{x:0,z:-8,status:'arming',remaining:.01,fuse:.55,radius:6.5,damage:128}];update(.02)");
 assert.equal(pulse.run('enemies[0].hp'),372);
 assert.equal(pulse.run('enemies[1].hp'),32);
 assert.equal(pulse.run('report.damage'),256);
 const rift=setup();
 rift.run("riftWarnings=[{kind:'bombard',target:{x:0,z:-8},remaining:.01,radius:4,enemyDamage:40,playerDamage:0,color:'#ab77ff'}];update(.02)");
 assert.equal(rift.run('enemies[0].hp'),460);
 assert.equal(rift.run('enemies[1].hp'),120);
 assert.equal(rift.run('kills'),0);
});

test('protected core hits still interrupt the charged attack and preserve critical damage rules',()=>{
 const {run,nodes}=setup();
 run("enemies[0]={...enemyStats('mini',6),x:0,z:-8,hp:500,maxHp:500,phase:0,attack:{kind:'fan',remaining:1,windup:1,color:'#fff'},cool:0};player.pitch=Math.atan((1.3*1.65-1.7)/(3-.5*1.65));stats.crit=1;fire()");
 assert.equal(run('enemies[0].hp'),441.5);
 assert.equal(run('enemies[0].attack'),null);
 assert.ok(run('enemies[0].cool>=1.2'));
 assert.equal(run('report.crits'),1);
 assert.equal(nodes.hitmarker['data-kind'],'weakpoint');
});

test('protected targets explain their source and switch feedback immediately when it dies',()=>{
 const {run,nodes}=setup();run('renderCombatInfo();fire()');
 assert.equal(nodes.crosshair['data-target'],'protected');
 assert.match(nodes['target-meta'].textContent,/折射护盾.*35%.*织盾者/);
 assert.equal(nodes.hitmarker['data-kind'],'refraction');
 assert.match(run("feedback.map(f=>f.message).join(' ' )"),/折射护盾/);
 run('enemies[1].hp=0;renderCombatInfo();shotCD=0;fire()');
 assert.equal(nodes.crosshair['data-target'],'reachable');
 assert.doesNotMatch(nodes['target-meta'].textContent,/折射护盾/);
 assert.equal(nodes.hitmarker['data-kind'],'hit');
 run('player.yaw=Math.PI;renderCombatInfo()');
 assert.equal(nodes['target-panel'].hidden,true);
});

test('weaver targets explain the counterplay and appear by name in the run report',()=>{
 const {run,nodes}=setup();
 run('enemies[0].x=-6;enemies[1].x=0;renderCombatInfo()');
 assert.match(nodes['target-meta'].textContent,/支援.*击杀.*护盾/);
 run('strikeEnemy(enemies[1],200);renderReport()');
 assert.match(nodes['report-kills'].textContent,/织盾者 1/);
 assert.equal(run('overdriveState.streak'),1);
 run('strikeEnemy(enemies[1],200)');assert.equal(run('kills'),1);
});

test('weavers hold a support distance but still approach from outside it and fire readable bursts',()=>{
 const {run}=setup();
 run('enemies=[enemies[1]];enemies[0].x=0;enemies[0].z=-2;enemies[0].speed=.85;enemies[0].cool=0;update(.01)');
 assert.equal(run('enemies[0].z'),-2);
 assert.equal(run('enemies[0].attack.kind'),'burst');
 run('enemies[0].attack=null;enemies[0].cool=999;enemies[0].z=1;update(.1)');
 assert.ok(run('enemies[0].z<1'));
});

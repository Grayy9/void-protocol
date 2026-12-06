import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function awarenessRuntime(){
 const runtime=gameRuntime();
 runtime.run("capacitors=[];['target-panel','target-name','target-meta','crosshair','damage-direction','damage-source'].forEach(id=>$(id))");
 return runtime;
}

test('target card follows the real center ray, health changes, death and cover',()=>{
 const {run,nodes}=awarenessRuntime();
 run("enemies=[{...enemyStats('grunt',1),x:0,z:-7,hp:60,maxHp:60,cool:999}];renderCombatInfo()");
 assert.equal(nodes['target-panel'].hidden,false);
 assert.match(nodes['target-name'].textContent,/入侵者/);
 assert.match(nodes['target-meta'].textContent,/60 \/ 60.*4.0/);
 run('strikeEnemy(enemies[0],30);renderCombatInfo()');
 assert.match(nodes['target-meta'].textContent,/30 \/ 60/);
 run('strikeEnemy(enemies[0],30);renderCombatInfo()');
 assert.equal(nodes['target-panel'].hidden,true);
 run("player={x:-8,z:-3,yaw:0,pitch:0};enemies=[{...enemyStats('grunt',1),x:-8,z:8,hp:60,maxHp:60,cool:999}];renderCombatInfo()");
 assert.equal(nodes['target-panel'].hidden,true);
});

test('target awareness selects an exposed boss above a foreground grunt',()=>{
 const {run,nodes}=awarenessRuntime();
 run("player={x:0,z:-11,yaw:0,pitch:.25};enemies=[{...enemyStats('grunt',1),x:0,z:-6,hp:60,maxHp:60},{...enemyStats('boss',5),x:0,z:0,hp:1100,maxHp:1100}];renderCombatInfo()");
 assert.match(nodes['target-name'].textContent,/星骸/);
 run('player.yaw=Math.PI;renderCombatInfo()');
 assert.equal(nodes['target-panel'].hidden,true);
});

test('blade target card reports actual slash reach and ignores dead or distant enemies',()=>{
 const {run,nodes}=awarenessRuntime();
 run("selectedRole='blade';start();capacitors=[];enemies=[{...enemyStats('elite',2),x:0,z:-4,hp:140,maxHp:140}];renderCombatInfo()");
 assert.equal(nodes.crosshair['data-target'],'distant');
 run('enemies[0].z=-8;renderCombatInfo()');
 assert.equal(nodes.crosshair['data-target'],'reachable');
 run('enemies[0].z=100;renderCombatInfo()');
 assert.equal(nodes['target-panel'].hidden,true);
 assert.equal(nodes.crosshair['data-target'],'none');
});

test('a projectile hit shows its approach direction and follows camera rotation',()=>{
 const {run,nodes}=awarenessRuntime();
 run("enemies.forEach(e=>e.cool=999);bolts=[{x:2,y:1.5,z:-11,vx:-100,vz:0,life:3,damage:12,source:'狙击锁定'}];update(.02);renderCombatInfo()");
 assert.equal(run('hp'),88);
 assert.equal(nodes['damage-direction'].hidden,false);
 assert.match(nodes['damage-source'].textContent,/右侧.*狙击锁定/);
 run('player.yaw=Math.PI/2;renderCombatInfo()');
 assert.match(nodes['damage-source'].textContent,/前方/);
 run('pause();update(3);renderCombatInfo()');
 assert.equal(nodes['damage-direction'].hidden,false);
 run('resume();update(1.1);renderCombatInfo()');
 assert.equal(nodes['damage-direction'].hidden,true);
});

test('shield hits have a distinct bearing and dodge does not create a damage cue',()=>{
 const {run,nodes}=awarenessRuntime();
 run("shield=30;shieldTime=4;takeDamage(12,'星环弹幕',{x:0,z:-20});renderCombatInfo()");
 assert.equal(run('hp'),100);
 assert.equal(nodes['damage-direction']['data-kind'],'shield');
 assert.match(nodes['damage-source'].textContent,/后方.*星环弹幕/);
 run("start();capacitors=[];stats.dodge=1;takeDamage(20,'三连点射',{x:-5,z:-11});renderCombatInfo()");
 assert.equal(nodes['damage-direction'].hidden,true);
 assert.equal(run('report.dodges'),1);
});

test('a new wave and redeployment clear target and incoming damage cues immediately',()=>{
 const {run,nodes}=awarenessRuntime();
 run("enemies=[{...enemyStats('grunt',1),x:0,z:-7,hp:60,maxHp:60}];takeDamage(12,'近身震击',{x:0,z:-7});renderCombatInfo();spawnWave()");
 assert.equal(nodes['target-panel'].hidden,true);
 assert.equal(nodes['damage-direction'].hidden,true);
 run("takeDamage(12,'相位冲锋',{x:-4,z:-11});renderCombatInfo();start()");
 assert.equal(nodes['damage-direction'].hidden,true);
 assert.equal(nodes['target-panel'].hidden,true);
});

test('area and dash hits preserve the attacker bearing rather than a ground target',()=>{
 const {run,nodes}=awarenessRuntime();
 run("enemies=[{...enemyStats('mini',3),x:-5,z:-11,hp:450,maxHp:450,cool:999,attack:{kind:'bombard',name:'轨道轰炸',remaining:.01,target:{x:0,z:-11},radius:3.1,color:'#ff5a68'}}];update(.02);renderCombatInfo()");
 assert.match(nodes['damage-source'].textContent,/左侧.*轨道轰炸/);
 run("start();capacitors=[];enemies=[{...enemyStats('elite',2),x:1.2,z:-11,hp:140,maxHp:140,cool:999,dash:{dx:-1,dz:0,remaining:.5,hit:false}}];update(.01);renderCombatInfo()");
 assert.match(nodes['damage-source'].textContent,/右侧.*相位冲锋/);
});

test('losing focus while inspecting a live run requires explicit resume',()=>{
 const {run,events}=awarenessRuntime();
 run('openDetails()');
 events.blur();
 run('closeDetails()');
 assert.equal(run('state'),'paused');
 const before=run('gameTime');
 run('update(1)');
 assert.equal(run('gameTime'),before);
 run('resume();update(.02)');
 assert.equal(run('state'),'playing');
 assert.ok(run('gameTime')>before);
});

test('ordinary blur clears firing and movement and freezes active cooldowns',()=>{
 const {run,events}=awarenessRuntime();
 run('combatHolds.holdKey("KeyW");combatHolds.setMouseFire(true);aiming=true;skillCD=5');
 events.blur();
 const z=run('player.z');
 run('update(2)');
 assert.equal(run('player.z'),z);
 assert.equal(run('skillCD'),5);
 assert.equal(run('combatHolds.shooting'),false);
 assert.equal(run('aiming'),false);
});

test('details focus loss after a death and redeployment offers a working resume button',()=>{
 const {run,nodes,events}=awarenessRuntime();
 run('takeDamage(200);start();capacitors=[];openDetails()');
 events.blur();
 run('closeDetails()');
 assert.equal(nodes.resume.hidden,false);
 assert.match(nodes['overlay-title'].textContent,/暂停/);
 nodes.resume.onclick();
 assert.equal(run('state'),'playing');
 assert.equal(nodes.overlay.hidden,true);
});

test('HUD samples continuous healing and blade cooldowns without writing life every frame',()=>{
 const {run,nodes}=awarenessRuntime();
 run("selectedRole='blade';start();capacitors=[];stats.regen=1;hp=50;hookCD=3;enemies.forEach(e=>e.cool=999)");
 let writes=0,value='';
 Object.defineProperty(nodes.health,'textContent',{get:()=>value,set:next=>{writes++;value=next}});
 for(let i=1;i<=60;i++)run(`frame(${i*1000/60})`);
 assert.ok(Math.abs(run('hp')-51)<.00001);
 assert.ok(Math.abs(run('hookCD')-2)<.00001);
 assert.ok(writes>=15&&writes<=21,`life was written ${writes} times across 60 frames`);
 assert.ok(Number(nodes.ammo.textContent)<=2.1);
});


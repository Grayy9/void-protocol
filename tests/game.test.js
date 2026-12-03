import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import * as attackVisuals from '../dist/attack-visuals.js';
import * as expansion from '../dist/expansion.js';
import * as combo from '../dist/combo.js';
import * as visuals from '../dist/visuals.js';
import * as v11 from '../dist/v11.js';
import * as blade from '../dist/blade.js';
import * as attacks from '../dist/attacks.js';
import * as loot from '../dist/loot.js';
import * as buffHud from '../dist/buff-hud.js';
import * as navigation from '../dist/navigation.js';
import * as combat from '../dist/combat.js';
import * as progression from '../dist/progression.js';
import * as hunt from '../dist/hunt.js';
import * as overdrive from '../dist/overdrive.js';
import * as tactical from '../dist/tactical.js';
import * as dodge from '../dist/dodge.js';
import * as capacitors from '../dist/capacitors.js';
import * as battlefields from '../dist/battlefields.js';
import * as scenery from '../dist/scenery.js';
import * as refraction from '../dist/refraction.js';
import * as sectorEvents from '../dist/sector-events.js';
import * as threatPacing from '../dist/threat-pacing.js';
import * as movement from '../dist/movement.js';
test('game transitions: centered aim, upgrade freeze, choose once, boss and clean restart',()=>{
 const events={},nodes={};const context=new Proxy({},{get:()=>()=>{}});const node=()=>({style:{},hidden:false,children:[],dataset:{},textContent:'',setAttribute(){},getContext:()=>context,addEventListener:(name,fn)=>events['canvas:'+name]=fn,replaceChildren(){this.children=[]},append(b){this.children.push(b)}});
 const document={getElementById:id=>nodes[id]??=node(),querySelectorAll:()=>[],addEventListener(){},createElement:node,body:{classList:{add(){},remove(){}}},exitPointerLock(){}};
 const sandbox={...navigation,...combat,...progression,...buffHud,...attacks,...blade,...loot,...hunt,...overdrive,...tactical,...dodge,...capacitors,...battlefields,...scenery,...refraction,...sectorEvents,...threatPacing,...movement,...v11,...visuals,...combo,...expansion,...attackVisuals,document,innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener:(name,fn)=>events[name]=fn,matchMedia:()=>({matches:false}),performance:{now:()=>0},requestAnimationFrame(){},console,Math};sandbox.window=sandbox;
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync(new URL('../dist/game.js',import.meta.url),'utf8').replace(/^import .*?;\r?\n/gm,''),sandbox);
 const run=s=>vm.runInContext(s,sandbox);run('start()');events.mousemove({movementX:100,movementY:25,buttons:0});assert.ok(run('player.yaw')>0);assert.equal(run('aim.x'),.5);assert.equal(run('aim.y'),.5);
 run('enemies.forEach(e=>e.hp=0); update(.01)');assert.equal(run('state'),'upgrade');assert.equal(nodes['buff-options'].children.length,3);const hp=run('hp');run('update(10)');assert.equal(run('hp'),hp);const choose=nodes['buff-options'].children[0].onclick;choose();choose();assert.equal(run('wave'),2);assert.equal(run('stats.chosen.length'),1);assert.equal(run('state'),'playing');run('wave=4;spawnWave()');assert.ok(run("enemies.some(e=>e.type==='boss')"));run('start()');assert.equal(run('stats.chosen.length'),0);assert.equal(run('stats.damage'),30);assert.equal(run('wave'),1);
 run("enemies=[{...enemyStats('elite',2),x:0,z:-6,maxHp:140,hp:140,cool:0,phase:0,flash:0,attackIndex:1}]; update(.01)");assert.equal(run('enemies[0].attack.kind'),'dash');assert.equal(run('hp'),100);const remaining=run('enemies[0].attack.remaining');run("pause();update(1)");assert.equal(run('enemies[0].attack.remaining'),remaining);run("state='playing';enemies[0].hp=0;update(.1)");assert.equal(run('hp'),100);assert.equal(run('state'),'upgrade');


 run("selectedRole='blade';start();player.pitch=0;enemies=[{...enemyStats('grunt',1),x:0,z:-8,maxHp:60,phase:0,flash:0,cool:99}];bolts=[{x:0,y:1.5,z:-9,life:3,delay:0,vx:0,vz:-11,damage:12}];fire()");assert.equal(run('ammo'),30);assert.ok(run('enemies[0].hp')<=0);assert.equal(run('bolts[0].life'),0);run("shotCD=0;enemies=[{...enemyStats('grunt',1),x:15,z:40,maxHp:60,phase:0,flash:0,cool:99}];player.pitch=-.2;launchHook()");assert.ok(run('grapple'));const oldZ=run('player.z');run('update(.1)');assert.ok(run('player.z')>oldZ);const cd=run('hookCD');run('pause();update(1)');assert.equal(run('hookCD'),cd);run("start()");assert.equal(run('grapple'),null);assert.equal(run('hookCD'),0);

 run("selectedRole='rifle';start();player.pitch=0;player.yaw=0;applyBuff(stats,'pierce');enemies=[{...enemyStats('grunt',1),x:0,z:-8,hp:100,maxHp:100},{...enemyStats('grunt',1),x:0,z:-6,hp:100,maxHp:100}];fire()");assert.equal(run('enemies[0].hp'),70);assert.equal(run('enemies[1].hp'),70);assert.equal(run('ammo'),29);
 run("hp=50;applyBuff(stats,'killheal');applyBuff(stats,'leech');enemies[0].hp=10;strikeEnemy(enemies[0],100)");assert.ok(Math.abs(run('hp')-53.3)<.00001);
 run("shield=20;shieldTime=4;takeDamage(12)");assert.equal(run('shield'),8);assert.ok(Math.abs(run('hp')-53.3)<.00001);run("applyBuff(stats,'regen');enemies.forEach(e=>e.cool=99);update(.1)");assert.ok(run('hp')>53.3);

 run("selectedRole='blade';start();applyBuff(stats,'regen');hp=50;player.pitch=-.2;launchHook();enemies[0].attack=planAttack(enemies[0],player);openDetails()");assert.equal(run('state'),'details');const frozen=run('[hp,hookCD,player.z,enemies[0].attack.remaining].join()');run('update(2)');assert.equal(run('[hp,hookCD,player.z,enemies[0].attack.remaining].join()'),frozen);assert.equal(nodes['detail-buffs'].children.length,22);run('closeDetails()');assert.equal(run('state'),'playing');run('pause();openDetails();closeDetails()');assert.equal(run('state'),'paused');
 run("resume();shield=20;stats.dodge=0;takeDamage(200,'轨道轰炸')");assert.equal(run('state'),'dead');assert.equal(run('report.lastSource'),'轨道轰炸');assert.ok(nodes['report-source'].textContent.includes('轨道轰炸'));assert.equal(nodes['run-report'].hidden,false);run('start()');assert.equal(run('report.damage'),0);assert.equal(run('report.parries'),0);assert.equal(nodes['run-report'].hidden,true);

 run("selectedRole='blade';start();fire()");assert.equal(run('comboStage'),0);run('shotCD=0;fire()');assert.equal(run('comboStage'),1);run('shotCD=0;fire()');assert.equal(run('comboStage'),2);run('shotCD=0;fire()');assert.equal(run('comboStage'),0);run('openDetails()');const swingTime=run('bladeSwing.elapsed');run('update(2)');assert.equal(run('bladeSwing.elapsed'),swingTime);run('closeDetails();comboGap=1.5;shotCD=0;fire()');assert.equal(run('comboStage'),0);run('start()');assert.equal(run('bladeSwing'),null);

 run("selectedRole='rifle';start();player.pitch=0;enemies=[{...enemyStats('grunt',1),x:0,z:-8,hp:100,maxHp:100,cool:99}];activeSkill()");assert.equal(run('ammo'),26);assert.equal(run('enemies[0].hp'),25);assert.equal(run('report.skills'),1);run('activeSkill()');assert.equal(run('report.skills'),1);run('openDetails()');const skill=run('skillCD');run('update(2)');assert.equal(run('skillCD'),skill);run('closeDetails();start()');assert.equal(run('skillCD'),0);
 run("shooting=true;aiming=true");events.mouseup({button:2});assert.equal(run('shooting'),true);assert.equal(run('aiming'),false);events.mouseup({button:0});assert.equal(run('shooting'),false);
 run("shooting=true;aiming=true");events.mouseup({button:0});assert.equal(run('aiming'),true);events.mouseup({button:2});assert.equal(run('aiming'),false);

 run("start();enemies.forEach(e=>e.cool=99)");events.mousemove({movementX:0,movementY:0,clientX:1279,clientY:360});const edgeYaw=run('player.yaw');run('update(.1);update(.1)');assert.ok(run('player.yaw')>edgeYaw+.2);events.mousemove({movementX:0,movementY:0,clientX:640,clientY:360});const centerYaw=run('player.yaw');run('update(.1)');assert.equal(run('player.yaw'),centerYaw);run('document.pointerLockElement=canvas;edgeLook={x:1279,y:360}');run('update(.1)');assert.equal(run('player.yaw'),centerYaw);run('document.pointerLockElement=null;pause()');assert.equal(run('edgeLook'),null);

 run('aiming=true;recoil=1;shake=5;hitMark=1;start()');assert.equal(run('aiming'),false);assert.equal(run('shake'),0);assert.equal(run('hitMark'),0);
 run('shield=10;shieldTime=.01;enemies.forEach(e=>e.cool=99);sync();update(.02)');assert.equal(run('shield'),0);assert.ok(!nodes['buff-count'].textContent.includes('护盾'));
 run('hitFlash=.5;recoil=.8;pause()');run('update(.1)');assert.equal(run('hitFlash'),.5);assert.equal(run('recoil'),.8);
 run('resume();edgeLook={x:1279,y:360};openDetails()');assert.equal(run('edgeLook'),null);run('closeDetails();wave=4;showUpgrades()');assert.ok(nodes['upgrade-wave'].textContent.includes('首领来袭'));

 run("selectedRole='rifle';start();ammo=5;reserve=40;skillCD=7;reloading=1;wave=1;player.x=0;player.z=30;spawnWave()");assert.equal(run('ammo'),30);assert.equal(run('reserve'),105);assert.equal(run('skillCD'),0);assert.equal(run('reloading'),0);assert.ok(run('enemies.every(e=>Math.hypot(e.x-player.x,e.z-player.z)>=10)'));assert.ok(run('enemies.every(e=>!blocked(e.x,e.z,covers,e.scale*.7))'));
 run("selectedRole='blade';start();hookCD=2;shotCD=.3;comboStage=2;skillCD=5;spawnWave()");assert.equal(run('hookCD'),0);assert.equal(run('comboStage'),-1);assert.equal(run('skillCD'),0);
 run("selectedRole='rifle';start();ammo=0;doReload();reloading=stats.reloadTime/2;sync()");assert.ok(nodes['reload-label'].textContent.includes('50%'));

});

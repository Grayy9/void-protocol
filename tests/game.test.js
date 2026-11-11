import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import * as attacks from '../dist/attacks.js';
import * as buffHud from '../dist/buff-hud.js';
import * as combat from '../dist/combat.js';
import * as progression from '../dist/progression.js';
test('game transitions: centered aim, upgrade freeze, choose once, boss and clean restart',()=>{
 const events={},nodes={};const context=new Proxy({},{get:()=>()=>{}});const node=()=>({style:{},hidden:false,children:[],textContent:'',setAttribute(){},getContext:()=>context,addEventListener:(name,fn)=>events['canvas:'+name]=fn,replaceChildren(){this.children=[]},append(b){this.children.push(b)}});
 const document={getElementById:id=>nodes[id]??=node(),querySelectorAll:()=>[],addEventListener(){},createElement:node,body:{classList:{add(){},remove(){}}},exitPointerLock(){}};
 const sandbox={...combat,...progression,...buffHud,...attacks,document,innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener:(name,fn)=>events[name]=fn,matchMedia:()=>({matches:false}),performance:{now:()=>0},requestAnimationFrame(){},console,Math};sandbox.window=sandbox;
 vm.createContext(sandbox);vm.runInContext(fs.readFileSync(new URL('../dist/game.js',import.meta.url),'utf8').replace(/^import .*?;\r?\n/gm,''),sandbox);
 const run=s=>vm.runInContext(s,sandbox);run('start()');events.mousemove({movementX:100,movementY:25,buttons:0});assert.ok(run('player.yaw')>0);assert.equal(run('aim.x'),.5);assert.equal(run('aim.y'),.5);
 run('enemies.forEach(e=>e.hp=0); update(.01)');assert.equal(run('state'),'upgrade');assert.equal(nodes['buff-options'].children.length,3);const hp=run('hp');run('update(10)');assert.equal(run('hp'),hp);const choose=nodes['buff-options'].children[0].onclick;choose();choose();assert.equal(run('wave'),2);assert.equal(run('stats.chosen.length'),1);assert.equal(run('state'),'playing');run('wave=4;spawnWave()');assert.ok(run("enemies.some(e=>e.type==='boss')"));run('start()');assert.equal(run('stats.chosen.length'),0);assert.equal(run('stats.damage'),30);assert.equal(run('wave'),1);
 run("enemies=[{...enemyStats('elite',2),x:0,z:-6,maxHp:140,hp:140,cool:0,phase:0,flash:0,attackIndex:1}]; update(.01)");assert.equal(run('enemies[0].attack.kind'),'dash');assert.equal(run('hp'),100);const remaining=run('enemies[0].attack.remaining');run("pause();update(1)");assert.equal(run('enemies[0].attack.remaining'),remaining);run("state='playing';enemies[0].hp=0;update(.1)");assert.equal(run('hp'),100);assert.equal(run('state'),'upgrade');

});

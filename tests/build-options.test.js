import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshStats,applyBuff,offerBuffs,buffs} from '../dist/progression.js';
import {reload} from '../dist/combat.js';
import {attributeRows} from '../dist/v11.js';
import {gameRuntime} from './game-runtime.js';

test('new skill and role upgrades have bounded stacks and disappear from eligible choices',()=>{
 const s=freshStats();
 for(let i=0;i<5;i++){applyBuff(s,'skillpower');applyBuff(s,'skillcooldown');applyBuff(s,'magazine')}
 for(let i=0;i<3;i++)applyBuff(s,'parrycharge');
 assert.ok(Math.abs(s.skillPower-2)<1e-10);
 assert.ok(Math.abs(s.skillCooldown-.5277319168)<1e-10);
 assert.equal(s.magazine,60);
 assert.ok(Math.abs(s.parrycharge-.6)<1e-10);
 for(const role of ['rifle','blade'])for(let i=0;i<30;i++){
  const options=offerBuffs(()=>i/30,role,s);
  assert.equal(options.length,3);
  assert.ok(options.every(b=>!['skillpower','skillcooldown','magazine','parrycharge'].includes(b.id)));
  assert.ok(options.every(b=>!b.role||b.role===role));
 }
 const fresh=freshStats();
 assert.equal(fresh.magazine,30);
 assert.equal(fresh.skillPower,1);
 assert.equal(fresh.skillCooldown,1);
 assert.equal(fresh.parrycharge,0);
});

test('rifle Q receives power and cooldown modifiers while primary fire remains unchanged',()=>{
 const {run}=gameRuntime();
 run("applyBuff(stats,'skillpower');applyBuff(stats,'skillcooldown');enemies=[{...enemyStats('grunt',1),x:0,z:-7,hp:500,maxHp:500,cool:999}];activeSkill()");
 assert.equal(run('enemies[0].hp'),410);
 assert.ok(Math.abs(run('skillCD')-7.04)<1e-10);
 assert.equal(run('ammo'),26);
 run('shotCD=0;fire()');
 assert.equal(run('enemies[0].hp'),380);
 assert.equal(run('ammo'),25);
 run('pause();update(1)');
 assert.ok(Math.abs(run('skillCD')-7.04)<1e-10);
 run('start()');
 assert.equal(run('stats.skillPower'),1);
});

test('blade Q receives skill modifiers and ordinary slashes keep their damage',()=>{
 const {run}=gameRuntime();
 run("selectedRole='blade';start();applyBuff(stats,'skillpower');applyBuff(stats,'skillcooldown');enemies=[{...enemyStats('elite',1),x:0,z:-7.5,hp:500,maxHp:500,cool:999}];activeSkill()");
 assert.equal(run('enemies[0].hp'),434);
 assert.ok(Math.abs(run('skillCD')-5.28)<1e-10);
 run('shotCD=0;fire()');
 assert.equal(run('enemies[0].hp'),369);
 assert.equal(run('ammo'),30);
});

test('parry recharge counts each destroyed projectile once and never makes cooldown negative',()=>{
 const {run}=gameRuntime();
 run("selectedRole='blade';start();applyBuff(stats,'parrycharge');applyBuff(stats,'parrycharge');skillCD=2;bolts=[{x:0,y:1.5,z:-9,life:3,delay:0},{x:1,y:1.5,z:-9,life:3,delay:0},{x:0,y:1.5,z:-8,life:3,delay:1},{x:0,y:1.5,z:-15,life:3,delay:0}];parry()");
 assert.equal(run('report.parries'),2);
 assert.ok(Math.abs(run('skillCD')-1.2)<1e-10);
 run('parry()');
 assert.ok(Math.abs(run('skillCD')-1.2)<1e-10);
 run('bolts[2].delay=0;skillCD=.1;parry()');
 assert.equal(run('skillCD'),0);
 run('pause();skillCD=2;update(1)');
 assert.equal(run('skillCD'),2);
});

test('larger magazines reload using only available reserve',()=>{
 assert.deepEqual(reload(20,100,42),{ammo:42,reserve:78});
 assert.deepEqual(reload(20,3,42),{ammo:23,reserve:0});
 assert.deepEqual(reload(42,20,42),{ammo:42,reserve:20});
 const {run}=gameRuntime();
 run("applyBuff(stats,'magazine');ammo=30;reserve=50;doReload()");
 assert.ok(run('reloadState.remaining')>0);
 run('enemies.forEach(e=>e.cool=999);update(2)');
 assert.equal(run('ammo'),36);
 assert.equal(run('reserve'),44);
 run('ammo=0;reserve=10;shotCD=0;fire();update(2)');
 assert.equal(run('ammo'),10);
 assert.equal(run('reserve'),0);
 run('ammo=5;reserve=40;spawnWave()');
 assert.equal(run('ammo'),36);
 assert.equal(run('reserve'),99);
 run('start()');
 assert.equal(run('ammo'),30);
});

test('eligible rerolls prefer unseen choices and still fill late-run selections',()=>{
 const first=offerBuffs(()=>0,'rifle',freshStats()).map(b=>b.id);
 const second=offerBuffs(()=>0,'rifle',freshStats(),first);
 assert.equal(second.length,3);
 assert.ok(second.every(b=>!first.includes(b.id)));
 const capped=freshStats();
 for(const b of buffs)if(b.max)for(let i=0;i<b.max;i++)applyBuff(capped,b.id);
 for(let i=0;i<30;i++){applyBuff(capped,'rate');applyBuff(capped,'reload');applyBuff(capped,'armor')}
 const late=offerBuffs(()=>0,'rifle',capped,['damage','health','speed']);
 assert.deepEqual(new Set(late.map(b=>b.id)),new Set(['damage','health','speed']));
});

test('reroll consumes its wave allowance without changing the run or unfreezing battle',()=>{
 const {run,nodes}=gameRuntime();
 run('buffRandom=()=>0;showUpgrades()');
 const before=run('JSON.stringify([wave,hp,ammo,reserve,stats,gameTime,seed])');
 const first=nodes['buff-options'].children.map(b=>b.innerHTML);
 assert.equal(typeof nodes['reroll-buffs']?.onclick,'function');
 nodes['reroll-buffs'].onclick();
 assert.equal(run('state'),'upgrade');
 assert.equal(run('JSON.stringify([wave,hp,ammo,reserve,stats,gameTime,seed])'),before);
 assert.notDeepEqual(nodes['buff-options'].children.map(b=>b.innerHTML),first);
 assert.equal(nodes['reroll-buffs'].disabled,true);
 const rerolled=nodes['buff-options'].children.map(b=>b.innerHTML);
 nodes['reroll-buffs'].onclick();
 assert.deepEqual(nodes['buff-options'].children.map(b=>b.innerHTML),rerolled);
 run('update(2)');
 assert.equal(run('gameTime'),0);
 const staleChoice=nodes['buff-options'].children[0].onclick;
 staleChoice();staleChoice();
 assert.equal(run('stats.chosen.length'),1);
 assert.equal(run('wave'),2);
 run('showUpgrades()');
 assert.equal(nodes['reroll-buffs'].disabled,false);
});

test('upgrade cards show actual next values and stack ranks without applying them',()=>{
 const {run,nodes}=gameRuntime();
 run("buffRandom=()=>0;applyBuff(stats,'damage');showUpgrades()");
 const card=nodes['buff-options'].children[0].innerHTML;
 assert.match(card,/40.*→.*50/);
 assert.match(card,/II/);
 assert.equal(run('stats.damage'),40);
 assert.equal(run('stats.chosen.length'),1);
 run("selectedRole='blade';start();buffRandom=()=>0;showUpgrades()");
 assert.match(nodes['buff-options'].children[0].innerHTML,/65.*→.*75/);
});

test('details report real upgraded Q damage, cooldown, magazine and parry recharge',()=>{
 const s=freshStats();
 for(const id of ['skillpower','skillcooldown','magazine','parrycharge'])applyBuff(s,id);
 const rifle=attributeRows(s,'rifle').map(r=>r.join(' ')).join('\n');
 const blade=attributeRows(s,'blade').map(r=>r.join(' ')).join('\n');
 assert.match(rifle,/90/);assert.match(rifle,/7\.04/);assert.match(rifle,/弹匣容量 36/);
 assert.match(blade,/66/);assert.match(blade,/5\.28/);assert.match(blade,/斩弹回充 0\.2/);
});

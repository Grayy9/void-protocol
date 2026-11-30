import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

test('menu and pause shake controls synchronize and persist across runs',()=>{
 const saved=new Map(),{run,nodes}=gameRuntime(saved);
 assert.ok(nodes['screen-shake'],'menu shake control is initialized');
 assert.equal(typeof nodes['screen-shake'].oninput,'function');
 nodes['screen-shake'].value='.4';nodes['screen-shake'].oninput();
 assert.equal(nodes['screen-shake-pause'].value,'0.4');
 assert.equal(nodes['screen-shake-value'].textContent,'40%');
 assert.equal(saved.get('void-protocol-screen-shake'),'0.4');
 run('start();pause()');
 assert.equal(nodes['screen-shake-pause-value'].textContent,'40%');
 const next=gameRuntime(saved);
 assert.equal(next.nodes['screen-shake'].value,'0.4');
 next.nodes['screen-shake-pause'].value='0';next.nodes['screen-shake-pause'].oninput();
 assert.equal(next.nodes['screen-shake'].value,'0.0');
});

test('reduced-motion preference disables default shake but an explicit saved choice wins',()=>{
 const reduced=gameRuntime(new Map(),null,{reducedMotion:true});
 assert.ok(reduced.nodes['screen-shake'],'reduced-motion shake control is initialized');
 assert.equal(reduced.nodes['screen-shake'].value,'0.0');
 const explicit=gameRuntime(new Map([['void-protocol-screen-shake','.6']]),null,{reducedMotion:true});
 assert.equal(explicit.nodes['screen-shake'].value,'0.6');
});

test('shake setting bounds invalid values and tolerates blocked storage',()=>{
 for(const [stored,expected] of [['3','1.0'],['-1','0.0'],['bad','1.0']]){
  const {nodes}=gameRuntime(new Map([['void-protocol-screen-shake',stored]]));
  assert.ok(nodes['screen-shake'],'stored shake setting initializes control');
  assert.equal(nodes['screen-shake'].value,expected);
 }
 const {run,nodes}=gameRuntime();run('localStorage.getItem=()=>{throw Error("blocked")};localStorage.setItem=()=>{throw Error("blocked")}');
 nodes['screen-shake'].value='.7';
 assert.doesNotThrow(()=>nodes['screen-shake'].oninput());
 assert.equal(nodes['screen-shake-pause-value'].textContent,'70%');
});

test('shake scales only the screen offset and keeps combat state and random sequence identical',()=>{
 const results=[];
 for(const setting of ['0','.5','1']){
  const calls=[],{run}=gameRuntime(new Map([['void-protocol-screen-shake',setting]]),calls);
  run('enemies.forEach(e=>e.cool=999);shake=8;seed=722;frame(0)');
  const offsets=calls.filter(c=>c.name==='translate'&&Math.abs(c.args[0])<5&&Math.abs(c.args[1])<5);
  results.push({offset:offsets[0]?.args,seed:run('seed'),hp:run('hp'),ammo:run('ammo'),yaw:run('player.yaw')});
 }
 assert.equal(results[0].offset,undefined,'disabled has no screen translation');
 assert.ok(results[1].offset,'half shake is visible');
 assert.ok(results[2].offset,'full shake is visible');
 for(let i=0;i<2;i++)assert.ok(Math.abs(results[1].offset[i]*2-results[2].offset[i])<1e-9);
 assert.equal(results[0].seed,results[1].seed);assert.equal(results[1].seed,results[2].seed);
 for(const result of results){assert.equal(result.hp,100);assert.equal(result.ammo,30);assert.equal(result.yaw,0)}
});

test('zero shake retains damage flash, health loss and attack bearing',()=>{
 const calls=[],{run,nodes}=gameRuntime(new Map([['void-protocol-screen-shake','0']]),calls);
 run('stats.dodge=0;takeDamage(12,"狙击锁定",{x:3,z:-11});frame(0);renderCombatInfo()');
 assert.equal(run('hp'),88);
 assert.equal(nodes['damage-direction'].hidden,false);
 assert.match(nodes['damage-source'].textContent,/右侧.*狙击锁定/);
 assert.ok(calls.some(c=>c.name==='fillRect'&&String(c.fillStyle).startsWith('rgba(245,32,91,')));
});

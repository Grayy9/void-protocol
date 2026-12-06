import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';
import {sweepSlash} from '../dist/blade.js';
import {spawnSync} from 'node:child_process';

function bladeRun(extra=''){
 const runtime=gameRuntime();
 runtime.run(`role='blade';covers=[];capacitors=[];tacticalEvent=null;huntContract=null;sectorEvent=null;
 enemies=[{...enemyStats('grunt',1),x:20,z:40,hp:60,maxHp:60,cool:999,speed:0,phase:0,flash:0}];
 player={x:0,z:0,yaw:0,pitch:0};stats.dodge=0;slashTime=.24;
 bolts=[{x:.81,y:1.5,z:.4,vx:-26,vz:0,life:3,damage:12,source:'狙击锁定'}];${extra}`);
 return runtime;
}

test('a bolt entering the active blade arc is parried before its later player contact',()=>{
 const {run}=bladeRun();run('advanceFrame(1/60)');
 assert.equal(run('hp'),100);
 assert.equal(run('report.parries'),1);
 assert.equal(run('bolts.length'),0);
});

test('a side-entry parry agrees with fine simulation at the same elapsed time',()=>{
 const frame=bladeRun(),fine=bladeRun();frame.run('advanceFrame(1/60)');
 for(let i=0;i<100;i++)fine.run('advanceFrame(1/6000)');
 assert.equal(frame.run('hp'),fine.run('hp'));
 assert.equal(frame.run('report.parries'),fine.run('report.parries'));
});

test('a moving blade wielder intercepts the simultaneous bolt path',()=>{
 const {run}=bladeRun('combatHolds.holdKey("KeyD");bolts[0].x=.84');run('advanceFrame(1/60)');
 assert.equal(run('hp'),100);
 assert.equal(run('report.parries'),1);
});

test('the parry window cannot catch a bolt that arrives after it expires',()=>{
 const {run}=bladeRun('slashTime=.0001');run('advanceFrame(1/60)');
 assert.equal(run('hp'),88);
 assert.equal(run('report.parries'),0);
});

test('an interception before blade expiry is not lost when the rendered frame ends later',()=>{
 const {run}=bladeRun('slashTime=.002');run('advanceFrame(1/60)');
 assert.equal(run('hp'),100);
 assert.equal(run('report.parries'),1);
});

test('a wall consumes an incoming bolt before a later blade interception',()=>{
 const {run}=bladeRun('covers=[{x:.79,z:.4,w:.02,d:.1}]');run('advanceFrame(1/60)');
 assert.equal(run('hp'),100);
 assert.equal(run('report.parries'),0);
 assert.equal(run('bolts.length'),0);
});

test('the rifle and inactive blade keep the ordinary side-entry damage',()=>{
 for(const setup of ["role='rifle'",'slashTime=0']){
  const {run}=bladeRun(setup);run('advanceFrame(1/60)');
  assert.equal(run('hp'),88);
  assert.equal(run('report.parries'),0);
 }
});

test('a swept parry grants healing and Q recharge exactly once',()=>{
 const {run}=bladeRun('hp=80;stats.parryheal=.7;stats.parrycharge=.2;skillCD=3');
 run('advanceFrame(1/60);advanceFrame(1/60)');
 assert.ok(Math.abs(run('hp')-80.7)<1e-9);
 assert.equal(run('report.parries'),1);
 assert.ok(Math.abs(run('skillCD')-(3-.2-2/60))<1e-8);
});

test('turning into a stationary bolt completes the frame without microscopic-step starvation',()=>{
 const {run}=bladeRun(`combatHolds.holdKey("ArrowRight");const angle=Math.acos(.45)+.015;
 bolts=[{x:2*Math.sin(angle),y:1.5,z:2*Math.cos(angle),vx:0,vz:0,life:3}];`);
 let remaining=1/60,steps=0;
 while(remaining>1e-9&&steps++<100){const step=run(`nextCombatStep(${remaining})`);run(`updateStep(${step})`);remaining-=step}
 assert.ok(remaining<1e-9,`${remaining}s still unprocessed after ${steps} steps`);
 assert.equal(run('report.parries'),1);
});

test('an early parry after cover clears heals before a later lethal bombardment',()=>{
 const setup=`covers=[{x:2,z:2,w:3,d:3}];hp=3;stats.parryheal=3.5;
 bolts=[{x:.7,y:1.5,z:4.2,vx:-26,vz:0,life:3}];
 enemies[0].damage=4;enemies[0].attack={kind:'bombard',remaining:.006,target:{x:0,z:0},radius:2,name:'test'};`;
 const frame=bladeRun(setup),fine=bladeRun(setup);frame.run('advanceFrame(1/60)');
 for(let i=0;i<100;i++)fine.run('advanceFrame(1/6000)');
 assert.equal(frame.run('state'),'playing');
 assert.ok(Math.abs(frame.run('hp')-1.1)<1e-8);
 assert.equal(frame.run('report.parries'),1);
 assert.ok(Math.abs(frame.run('hp')-fine.run('hp'))<1e-8);
});

test('edge-look pitching into the guard completes the frame and awards one parry',()=>{
 const {run,events,nodes}=bladeRun('hp=80;stats.parryheal=.7;stats.parrycharge=.2;skillCD=3;bolts=[{x:0,z:2,y:3.21,vx:0,vz:0,life:3}]');
 events.mousemove({movementX:0,movementY:0,clientX:640,clientY:0,target:nodes.world});
 let remaining=1/60,steps=0;
 while(remaining>1e-9&&steps++<100){const step=run(`nextCombatStep(${remaining})`);run(`updateStep(${step})`);remaining-=step}
 assert.ok(remaining<1e-9,`${remaining}s still unprocessed`);
 assert.equal(run('report.parries'),1);
 assert.ok(Math.abs(run('player.pitch')-1.3/60)<1e-8);
 run('advanceFrame(1/60)');
 assert.equal(run('report.parries'),1);
 assert.equal(run('bolts.length'),0);
 assert.ok(Math.abs(run('hp')-80.7)<1e-9);
 assert.ok(Math.abs(run('skillCD')-(3-.2-2/60))<1e-8);
});

test('a blade cannot parry a rear or high bolt just because its path touches the player',()=>{
 for(const setup of ['bolts[0].z=-.4','bolts[0].y=8']){
  const {run}=bladeRun(setup);run('advanceFrame(1/60)');
  assert.equal(run('hp'),88);
  assert.equal(run('report.parries'),0);
 }
});

test('a delayed bolt can only enter the guard after its release',()=>{
 for(const [delay,window,want] of [[.01,.24,1],[.02,.01,0]]){
  const {run}=bladeRun(`bolts[0]={x:0,z:2,y:1.5,vx:0,vz:-26,life:3,delay:${delay}};slashTime=${window}`);
  run('advanceFrame(.03)');assert.equal(run('report.parries'),want);
 }
});

test('two simultaneous swept interceptions each award their own single reward',()=>{
 const {run}=bladeRun('hp=80;stats.parryheal=.7;stats.parrycharge=.2;skillCD=3;bolts.push({...bolts[0]})');
 run('advanceFrame(1/60);advanceFrame(1/60)');
 assert.ok(Math.abs(run('hp')-81.4)<1e-9);
 assert.equal(run('report.parries'),2);
 assert.ok(Math.abs(run('skillCD')-(3-.4-2/60))<1e-8);
});

test('corner-grazing cover paths have bounded work for authored geometry and changing pitch',()=>{
 const from={x:4,z:9,yaw:Math.PI*.75,pitch:0};
 const bolt={x:7,z:6,y:1.5},end={x:7-26/Math.SQRT2/60,z:6+26/Math.SQRT2/60};
 for(const pitch of [0,.0001,.01]){
  const start=performance.now();
  assert.equal(sweepSlash(from,{...from,pitch},bolt,end,[{x:8,z:9,w:5,d:3}]),Infinity);
  assert.ok(performance.now()-start<500,'one grazing bolt must not stall a frame');
 }
});


test('moving and pitching past a cover roof tangent cannot stall the combat query',()=>{
 const script=`import {sweepSlash} from ${JSON.stringify(new URL('../dist/blade.js',import.meta.url).href)};
 const from={x:7.823791248326982,z:5.276208751673018,yaw:-Math.PI/4,pitch:.296225};
 const to={x:7.765106016676697,z:5.334893983323303,yaw:-Math.PI/4,pitch:.303775};
 const bolt={x:4.995364123580792,z:8.104635876419207,y:1.5};
 const end={x:5.077859914719223,z:8.022140085280776};
 for(const p of [from,to,bolt,end]){p.x-=1e-7;p.z+=1e-7}
 let result;for(let i=0;i<50;i++)result=sweepSlash(from,to,bolt,end,[{x:8,z:9,w:5,d:3}]);
 console.log(String(result));`;
 const result=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',timeout:2000});
 assert.equal(result.error,undefined,'one ordinary-speed cover query must terminate promptly');
 assert.equal(result.status,0,result.stderr);
 assert.equal(result.stdout.trim(),'Infinity');
});

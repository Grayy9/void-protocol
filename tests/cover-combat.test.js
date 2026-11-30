import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

// Both positions are legal, but their short connecting line cuts a cover corner.
function cornerFixture(id='garden'){
 const runtime=gameRuntime();
 runtime.nodes.home.onclick();
 runtime.run(`selectSector('${id}');start();capacitors=[];tacticalEvent=null;huntContract=null;stats.dodge=0;
 const c=covers[0],left=c.x-c.w/2,front=c.z-c.d/2;
 player={x:left+.9,z:front-.45,yaw:0,pitch:0};
 enemies=[{...enemyStats('grunt',1),x:left-.7,z:front+.9,maxHp:60,cool:0,phase:0,flash:0}]`);
 return runtime;
}

test('close enemies seek a clear sightline around cover in all six sectors',()=>{
 for(const id of ['dock','reactor','rift','ice','garden','ruins']){
  const {run}=cornerFixture(id);
  const start=run('enemies[0].x');
  run('update(.04)');
  assert.equal(run('enemies[0].attack==null'),true,id+' no unseen attack');
  for(let i=0;i<120;i++)run('update(.04)');
  assert.notEqual(run('enemies[0].x'),start,id+' navigates at close range');
  assert.equal(run('blocked(enemies[0].x,enemies[0].z,covers,.65)'),false,id);
 }
});

test('cover blocks a previously charged melee shock but not overhead bombardment',()=>{
 for(const [kind,expected] of [['melee',100],['bombard',83.8]]){
  const {run}=cornerFixture();
  run(`enemies[0].attack={kind:'${kind}',name:'test',windup:.65,remaining:.01,radius:2.8,target:{x:enemies[0].x,z:enemies[0].z},color:'#fff'};update(.01)`);
  assert.ok(Math.abs(run('hp')-expected)<1e-9,kind+' hp '+run('hp'));
 }
});

test('unobstructed melee still hurts and can be avoided by a phase dodge',()=>{
 for(const [dodging,expected] of [[false,83.8],[true,100]]){
  const {run}=gameRuntime();
  run(`stats.dodge=0;capacitors=[];player={x:0,z:-11,yaw:0,pitch:0};enemies=[{...enemyStats('grunt',1),x:0,z:-9,maxHp:60,cool:0,phase:0,flash:0}];
  enemies[0].attack={kind:'melee',name:'近身震击',windup:.65,remaining:.01,radius:2.8,target:{x:0,z:-9},color:'#fff'};${dodging?'activateDodge();':''}update(.01)`);
  assert.ok(Math.abs(run('hp')-expected)<1e-9);
 }
});

test('a diagonal charge cannot cut through a padded cover corner between frames',()=>{
 const {run}=gameRuntime();
 run(`capacitors=[];const c=covers[0],left=c.x-c.w/2,front=c.z-c.d/2;
 player={x:0,z:-11,yaw:0,pitch:0};enemies=[{...enemyStats('elite',2),x:left-.85,z:front-.4,maxHp:140,cool:999,phase:0,flash:0,dash:{dx:Math.SQRT1_2,dz:-Math.SQRT1_2,remaining:.4,hit:false}}];update(.04)`);
 assert.ok(run('enemies[0].x')<=-11.2,'stops at expanded left face');
 assert.equal(run('enemies[0].dash'),null);
 assert.equal(run('hp'),100);
});

test('a close exposed player can still be hit before the charge reaches cover',()=>{
 const {run}=cornerFixture();
 run('enemies[0].x=left-.71;enemies[0].z=front+.1;player.x=left+.4;player.z=front-.41;enemies[0].dash={dx:1,dz:0,remaining:.4,hit:false};update(.04)');
 assert.equal(run('hp'),82);
 assert.equal(run('enemies[0].dash'),null);
});

test('charge contact in open ground is settled once and respects phase protection',()=>{
 for(const dodging of [false,true]){
  const {run}=gameRuntime();
  run(`capacitors=[];stats.dodge=0;player={x:0,z:-11,yaw:0,pitch:0};enemies=[{...enemyStats('elite',2),x:0,z:-13,maxHp:140,cool:999,phase:0,flash:0,dash:{dx:0,dz:1,remaining:.4,hit:false}}];${dodging?'activateDodge();':''}update(.04);update(.04)`);
  assert.equal(run('hp'),dodging?100:76);
 }
});

test('a lethal charge immediately freezes enemies later in the update order',()=>{
 const {run}=gameRuntime();
 run(`capacitors=[];stats.dodge=0;hp=1;player={x:0,z:-11,yaw:0,pitch:0};enemies=[
 {...enemyStats('elite',2),x:0,z:-13,maxHp:140,cool:999,phase:0,flash:0,dash:{dx:0,dz:1,remaining:.4,hit:false}},
 {...enemyStats('grunt',1),x:10,z:-9,maxHp:60,cool:999,phase:0,flash:0}];update(.04)`);
 assert.equal(run('state'),'dead');
 assert.equal(run('enemies[1].x'),10);
 assert.equal(run('enemies[1].z'),-9);
 assert.equal(run('enemies[1].cool'),999);
});

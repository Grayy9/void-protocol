import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function clearWave(runtime){
 runtime.run('for(const enemy of enemies)strikeEnemy(enemy,100000,true,false);update(0)');
 assert.equal(runtime.run('state'),'upgrade');
}
function spendFirstWave(runtime){
 clearWave(runtime);runtime.nodes['reroll-buffs'].onclick();
 assert.equal(runtime.nodes['reroll-buffs'].disabled,true);
 runtime.nodes['buff-options'].children[0].onclick();
 assert.equal(runtime.run('wave'),2);assert.equal(runtime.run('state'),'playing');
}

test('redeploying after a death restores the new first wave free refresh',()=>{
 for(const role of ['rifle','blade']){
  const runtime=gameRuntime();runtime.run(`selectedRole='${role}';start()`);spendFirstWave(runtime);
  runtime.run('stats.dodge=0;takeDamage(100000)');assert.equal(runtime.run('state'),'dead');
  runtime.nodes.restart.onclick();clearWave(runtime);
  assert.equal(runtime.nodes['reroll-buffs'].disabled,false,role);
  const before=runtime.run('currentOffers.map(b=>b.id).join()');runtime.nodes['reroll-buffs'].onclick();
  assert.equal(runtime.nodes['reroll-buffs'].disabled,true);assert.notEqual(runtime.run('currentOffers.map(b=>b.id).join()'),before);
  assert.equal(runtime.run('wave'),1);assert.equal(runtime.run('stats.chosen.length'),0);
 }
});

test('returning to the menu and changing role cannot inherit spent upgrade refreshes',()=>{
 const runtime=gameRuntime();spendFirstWave(runtime);runtime.run('pause()');runtime.nodes.home.onclick();
 runtime.nodes['role-blade'].onclick();runtime.nodes.start.onclick();clearWave(runtime);
 assert.equal(runtime.run('role'),'blade');assert.equal(runtime.nodes['reroll-buffs'].disabled,false);
 assert.ok(runtime.run('currentOffers.every(b=>!b.role||b.role===role)'));
});

test('a later wave grants its own refresh while reopening the same wave preserves spending',()=>{
 const runtime=gameRuntime();clearWave(runtime);runtime.nodes['reroll-buffs'].onclick();
 runtime.run('showUpgrades()');assert.equal(runtime.nodes['reroll-buffs'].disabled,true);
 runtime.nodes['buff-options'].children[0].onclick();clearWave(runtime);
 assert.equal(runtime.nodes['reroll-buffs'].disabled,false);
 runtime.nodes['reroll-buffs'].onclick();const after=runtime.run('JSON.stringify(currentOffers.map(b=>b.id))');
 runtime.nodes['reroll-buffs'].onclick();assert.equal(runtime.run('JSON.stringify(currentOffers.map(b=>b.id))'),after);
});

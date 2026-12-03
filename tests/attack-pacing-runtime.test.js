import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

function prepareThreeGrunts(){
 const runtime=gameRuntime();
 runtime.run(`covers=[];capacitors=[];tacticalEvent=null;huntContract=null;player={x:0,z:-11,yaw:0,pitch:0};
 enemies=[-4,0,4].map(x=>({...enemyStats('grunt',1),x,z:-5,hp:60,maxHp:60,cool:0,speed:0,phase:0,flash:0}))`);
 return runtime;
}

test('regular enemies wait when two attack warnings are already active, then use a freed slot',()=>{
 const {run}=prepareThreeGrunts();
 run('update(.01)');
 assert.equal(run('enemies.filter(e=>e.attack).length'),2);
 assert.equal(run('Boolean(enemies[2].attack)'),false);
 run('enemies[0].attack.remaining=.005;update(.01)');
 assert.ok(run('enemies[2].attack'),'the waiting grunt starts as soon as a warning resolves');
 assert.equal(run('enemies.filter(e=>e.attack).length'),2);
});

test('a boss can begin its signature warning while regular warnings occupy both slots',()=>{
 const {run}=prepareThreeGrunts();
 run(`enemies.push({...enemyStats('boss',5),x:8,z:-5,hp:1100,maxHp:1100,cool:0,speed:0,phase:0,flash:0,attackIndex:0});update(.01)`);
 assert.equal(run('enemies.filter(e=>e.attack).length'),3);
 assert.equal(run('enemies[3].attack.kind'),'ring');
});

test('regular warning slots rotate through the eligible enemies instead of favoring list order',()=>{
 const {run}=prepareThreeGrunts();
 run('update(.01)');
 run('enemies.forEach(e=>{e.attack=null;e.cool=0});update(.01)');
 assert.equal(run('Boolean(enemies[0].attack)'),false);
 assert.equal(run('Boolean(enemies[1].attack)'),true);
 assert.equal(run('Boolean(enemies[2].attack)'),true);
});

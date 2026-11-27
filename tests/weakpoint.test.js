import {test} from 'node:test';
import assert from 'node:assert/strict';
import {weakpointHit,WEAKPOINT} from '../dist/combat.js';

test('charged miniboss and boss cores are hittable only in the upper chest',()=>{
 const boss={type:'boss',x:0,z:8,scale:2.3,hp:100,maxHp:100,attack:{remaining:1,windup:1}};
 const chestSlope=(1.45*boss.scale-1.7)/8;
 assert.equal(weakpointHit(0,0,0,1,chestSlope,boss),true);
 assert.equal(weakpointHit(0,0,0,1,chestSlope+.18,boss),false);
 assert.equal(weakpointHit(0,0,0,1,chestSlope,{...boss,type:'grunt'}),false);
 assert.equal(weakpointHit(0,0,0,1,chestSlope,{...boss,attack:null}),false);
});

test('core ray tolerance scales with the enemy and rejects side misses',()=>{
 const mini={type:'mini',x:0,z:6,scale:1.65,hp:100,maxHp:100,attack:{remaining:.4,windup:1}};
 const slope=(1.45*mini.scale-1.7)/6;
 assert.equal(weakpointHit(0,0,.04,Math.sqrt(1-.04**2),slope,mini),true);
 assert.equal(weakpointHit(0,0,.7,Math.sqrt(1-.7**2),slope,mini),false);
});

test('core geometry follows the rendered front face at close range',()=>{
 const boss={type:'boss',x:0,z:3.5,scale:2.3,hp:100,maxHp:100,attack:{remaining:.5,windup:1}};
 const coreDistance=3.5-WEAKPOINT.front*boss.scale;
 const slope=(WEAKPOINT.low*boss.scale-1.7)/coreDistance;
 assert.equal(weakpointHit(0,0,0,1,slope,boss),true);
});

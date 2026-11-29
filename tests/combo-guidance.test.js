import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

test('blade guidance shows current direction, next stage and real continuation time',()=>{
 const {run,nodes}=gameRuntime();run("selectedRole='blade';start();enemies.forEach(e=>e.cool=9999);fire();sync()");
 assert.equal(nodes['combo-guide'].hidden,false);
 assert.match(nodes['combo-current'].textContent,/I.*左上.*右下/);
 assert.match(nodes['combo-next'].textContent,/II.*左下.*右上/);
 assert.match(nodes['combo-time'].textContent,/1\.10s/);
 run('update(.42);fire();sync()');
 assert.match(nodes['combo-current'].textContent,/II.*左下.*右上/);
 assert.match(nodes['combo-next'].textContent,/III.*垂直下劈/);
 run('update(.42);fire();update(.25);sync()');
 assert.match(nodes['combo-current'].textContent,/III.*垂直下劈/);
 assert.match(nodes['combo-next'].textContent,/I.*左上.*右下/);
 assert.match(nodes['combo-time'].textContent,/0\.85s/);
 assert.ok(Math.abs(Number(nodes['combo-meter'].style.transform.match(/[\d.]+/)[0])-.85/1.1)<1e-8);
});

test('combo guide and actual slash agree at exact reset boundary and after expiry',()=>{
 const {run,nodes}=gameRuntime();run("selectedRole='blade';start();fire();comboGap=1.1;shotCD=0;sync()");
 assert.match(nodes['combo-next'].textContent,/II/);run('fire()');assert.equal(run('comboStage'),1);
 run('comboGap=1.1001;shotCD=0;sync()');
 assert.match(nodes['combo-current'].textContent,/待机/);
 assert.match(nodes['combo-next'].textContent,/I.*左上.*右下/);
 run('fire()');assert.equal(run('comboStage'),0);
});

test('combo guidance freezes in details and resets on wave preparation and role restart',()=>{
 const {run,nodes}=gameRuntime();run("selectedRole='blade';start();fire();comboGap=.4;sync()");
 const before=nodes['combo-time'].textContent;run('openDetails();update(5);sync()');assert.equal(nodes['combo-time'].textContent,before);
 run('closeDetails();spawnWave()');assert.match(nodes['combo-current'].textContent,/待机/);
 run("selectedRole='rifle';start()");assert.equal(nodes['combo-guide'].hidden,true);
});

test('combat frame crossing the combo deadline immediately updates the next slash guide',()=>{
 const {run,nodes}=gameRuntime();
 run("selectedRole='blade';start();enemies.forEach(e=>{e.cool=99999;e.speed=0});fire();comboGap=1.09;shotCD=0;infoClock=0;sync()");
 assert.match(nodes['combo-next'].textContent,/II/);
 run('frame(20)');
 assert.ok(run('comboGap')>1.1);
 assert.match(nodes['combo-current'].textContent,/待机/);
 assert.match(nodes['combo-next'].textContent,/I · 左上至右下/);
 run('fire()');assert.equal(run('comboStage'),0);
});

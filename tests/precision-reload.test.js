import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

const pressR=(events,repeat=false)=>events.keydown({code:'KeyR',repeat,preventDefault(){}});
const setup=()=>{const g=gameRuntime();g.run('enemies.forEach(e=>{e.cool=99999;e.speed=0});ammo=12;reserve=40');return g};

test('second R in the timing window immediately completes and conserves ammunition',()=>{
 const {run,events,nodes}=setup();pressR(events);
 run('update(stats.reloadTime*.5)');pressR(events);
 assert.equal(run('reloadState.remaining'),0);
 assert.equal(run('ammo'),30);assert.equal(run('reserve'),22);
 assert.equal(nodes['reload-action'].hidden,false);
 run('renderCombatInfo()');assert.match(nodes['combat-feedback'].textContent,/精准装填/);
});

test('early attempt keeps deadline and consumes the single opportunity',()=>{
 const {run,events,nodes}=setup();pressR(events);run('update(stats.reloadTime*.2)');
 const remaining=run('reloadState.remaining');pressR(events);
 assert.equal(run('reloadState.remaining'),remaining);assert.equal(run('ammo'),12);
 assert.equal(nodes['reload-action'].dataset.state,'missed');
 run('update(stats.reloadTime*.3)');pressR(events);assert.ok(run('reloadState.remaining')>0);
 run('update(stats.reloadTime*.5)');assert.equal(run('ammo'),30);assert.equal(run('reserve'),22);
});

test('late attempt does not restart or extend normal reload',()=>{
 const {run,events,nodes}=setup();pressR(events);run('update(stats.reloadTime*.8)');
 const remaining=run('reloadState.remaining');pressR(events);
 assert.equal(run('reloadState.remaining'),remaining);
 assert.equal(nodes['reload-action'].dataset.state,'missed');
 run('update(stats.reloadTime*.21)');assert.equal(run('reloadState.remaining'),0);assert.equal(run('ammo'),30);
});

test('keyboard auto repeat cannot consume the precision attempt',()=>{
 const {run,events}=setup();pressR(events);pressR(events,true);
 run('update(stats.reloadTime*.5)');pressR(events,true);assert.ok(run('reloadState.remaining')>0);
 pressR(events);assert.equal(run('reloadState.remaining'),0);
});

test('precision window includes both boundaries and rejects outside them',()=>{
 for(const [progress,success] of [[.4499,false],[.45,true],[.65,true],[.6501,false]]){
  const {run,events}=setup();pressR(events);run(`update(stats.reloadTime*${progress})`);pressR(events);
  assert.equal(run('reloadState.remaining===0'),success,`progress ${progress}`);
 }
});

test('automatic reload offers precision and respects speed, capacity and low reserve',()=>{
 const {run,events,nodes}=setup();
 run("applyBuff(stats,'magazine');applyBuff(stats,'reload');ammo=0;reserve=9;fire()");
 assert.ok(run('reloadState.remaining')>0);run('update(stats.reloadTime*.5);sync()');
 assert.match(nodes['reload-label'].textContent,/50%/);
 pressR(events);assert.equal(run('reloadState.remaining'),0);assert.equal(run('ammo'),9);assert.equal(run('reserve'),0);
 run('reserve=100;ammo=20;doReload();update(stats.reloadTime*.5)');pressR(events);
 assert.equal(run('ammo'),36);assert.equal(run('reserve'),84);
});

test('touch and HUD actions use the same reload timing and one attempt rule',()=>{
 for(const id of ['touchReload','reload-action']){
  const {run,nodes}=setup();nodes[id].onclick();run('update(stats.reloadTime*.5)');nodes[id].onclick();
  assert.equal(run('reloadState.remaining'),0,id);assert.equal(run('ammo'),30,id);
 }
});

test('paused, details, upgrades and death freeze reload and ignore attempts',()=>{
 for(const target of ['paused','details','upgrade','dead']){
  const {run,events}=setup();pressR(events);run('update(stats.reloadTime*.5)');
  const remaining=run('reloadState.remaining');run(`state='${target}';update(10)`);pressR(events);
  assert.equal(run('reloadState.remaining'),remaining,target);
  run("state='playing'");pressR(events);assert.equal(run('reloadState.remaining'),0,target);
 }
});

test('new reload, wave, restart and home clear spent timing state',()=>{
 const {run,events,nodes}=setup();pressR(events);pressR(events);run('update(stats.reloadTime+.01);ammo=10');
 pressR(events);run('update(stats.reloadTime*.5)');pressR(events);assert.equal(run('reloadState.remaining'),0);
 for(const reset of ['spawnWave()','start()',"$('home').onclick();start()"]){
  run('ammo=10;reserve=100;doReload();doReload()');run(reset);
  run('ammo=10;reserve=100;doReload();update(stats.reloadTime*.5)');pressR(events);
  assert.equal(run('reloadState.remaining'),0,reset);assert.equal(run('ammo'),30,reset);
 }
 nodes.home.onclick();assert.equal(run('reloadState.remaining'),0);
});

test('weapons and Q stay blocked during reload and blade never enters it',()=>{
 const {run,events,nodes}=setup();pressR(events);run('fire();activeSkill()');
 assert.equal(run('ammo'),12);assert.equal(run('report.skills'),0);
 run("selectedRole='blade';start()");pressR(events);assert.equal(run('reloadState.remaining'),0);
 assert.equal(nodes['reload-action'].hidden,true);
});

test('fast reload timing HUD reflects each combat update using the captured duration',()=>{
 const {run,events,nodes}=setup();run('stats.reloadTime=.4');pressR(events);
 run('update(.18)');
 assert.equal(nodes['reload-action'].dataset.state,'window');
 assert.equal(nodes['reload-timing']['aria-valuenow'],'45');
 run('stats.reloadTime=1.45;update(.02)');
 assert.equal(nodes['reload-timing']['aria-valuenow'],'50');
 assert.ok(Math.abs(parseFloat(nodes['reload-cursor'].style.left)-50)<1e-8);
 pressR(events);assert.equal(run('ammo'),30);
});

function isolatedReload(){
 const g=setup();
 g.run(`sectorEvent=null;capacitors=[];loot=[];tacticalEvent=null;huntContract=null;bolts=[];
 enemies.forEach(e=>{e.x=40;e.z=40;e.cool=99999;e.speed=0;e.attack=null;e.dash=null});
 stats.reloadTime=.4;stats.interval=.14;
 const reloadCues=[],originalReloadPlay=soundPlayer.play;
 soundPlayer.play=cue=>{reloadCues.push(cue);return originalReloadPlay(cue)}`);
 return g;
}

test('normal entry completion transfers ammo and emits its cue once across frame remainder and repeated actions',()=>{
 const {run,events}=isolatedReload();pressR(events);
 run('update(.38);update(.04)');
 assert.equal(run('ammo'),30);assert.equal(run('reserve'),22);
 assert.ok(Math.abs(run('gameTime')-.42)<1e-9);
 assert.equal(run("reloadCues.filter(c=>c==='reloadFinish').length"),1);
 assert.equal(run("reloadCues.filter(c=>c==='precisionReload').length"),0);
 assert.equal(run("feedback.filter(f=>f.kind==='reload').length"),0);
 pressR(events);run('doReload();update(.04);update(.04)');
 assert.equal(run('ammo'),30);assert.equal(run('reserve'),22);
 assert.equal(run('reloadState.remaining'),0);
 assert.equal(run('JSON.stringify(reloadState)'),'{"remaining":0,"duration":0,"attempted":false}');
 assert.equal(run("reloadCues.filter(c=>c==='reloadFinish').length"),1);
 assert.equal(run("reloadCues.filter(c=>c==='reloadStart').length"),1);
});

test('precision entry completion transfers ammo and emits feedback and cue once after repeated actions and advance',()=>{
 const {run,events}=isolatedReload();pressR(events);run('update(.2)');pressR(events);
 assert.equal(run('ammo'),30);assert.equal(run('reserve'),22);
 assert.equal(run("reloadCues.filter(c=>c==='precisionReload').length"),1);
 assert.equal(run("reloadCues.filter(c=>c==='reloadFinish').length"),0);
 assert.equal(run("feedback.filter(f=>f.kind==='reload').length"),1);
 assert.equal(run("feedback.find(f=>f.kind==='reload').life"),1);
 run('update(.02)');pressR(events);run('doReload();update(.02)');
 assert.equal(run('ammo'),30);assert.equal(run('reserve'),22);
 assert.equal(run('reloadState.remaining'),0);
 assert.equal(run('JSON.stringify(reloadState)'),'{"remaining":0,"duration":0,"attempted":false}');
 assert.equal(run("reloadCues.filter(c=>c==='precisionReload').length"),1);
 assert.equal(run("reloadCues.filter(c=>c==='reloadStart').length"),1);
 assert.ok(Math.abs(run("feedback.find(f=>f.kind==='reload').life")-.96)<1e-9);
});

test('entry forecast keeps reload seconds pure and held fire consumes the post-completion frame remainder',()=>{
 const {run,events}=isolatedReload();pressR(events);
 run('update(.38);combatHolds.setMouseFire(true);shotCD=0');
 const snapshot=()=>run('JSON.stringify({player,ammo,reserve,reloadState,shotCD,gameTime,feedback,report,reloadCues})');
 const before=snapshot();
 assert.ok(Math.abs(run('nextCombatStep(.04)')-.02)<1e-9);
 assert.ok(Math.abs(run('nextCombatStep(.04)')-.02)<1e-9);
 assert.equal(snapshot(),before);
 run('update(.04)');
 assert.equal(run('ammo'),29);assert.equal(run('reserve'),22);
 assert.ok(Math.abs(run('shotCD')-.12)<1e-9);
 assert.equal(run('reloadState.remaining'),0);
 assert.equal(run("reloadCues.filter(c=>c==='reloadFinish').length"),1);
 assert.equal(run("reloadCues.filter(c=>c==='rifleFire').length"),1);
});

test('entry transitions freeze all reload fields and start, wave and home clear them',()=>{
 for(const transition of ['pause()','openDetails()','showUpgrades()','pause(true)']){
  const {run,events}=isolatedReload();pressR(events);run('update(.08)');pressR(events);
  const before=run('JSON.stringify(reloadState)');
  run(transition);run('update(10);doReload()');
  assert.equal(run('JSON.stringify(reloadState)'),before,transition);
 }
 for(const reset of ['start()','spawnWave()',"$('home').click()"]){
  const {run,events}=isolatedReload();pressR(events);run('update(.08)');pressR(events);
  assert.equal(run('reloadState.attempted'),true);
  run(reset);
  assert.equal(run('JSON.stringify(reloadState)'),'{"remaining":0,"duration":0,"attempted":false}',reset);
 }
});

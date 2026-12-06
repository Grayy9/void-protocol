import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

const roles=[
 {role:'rifle',prefix:'Q 过载射击',cooldown:8,ammo:26},
 {role:'blade',prefix:'Q 刃波',cooldown:6,ammo:30}
];
const pressQ=events=>events.keydown({code:'KeyQ',repeat:false,preventDefault(){}});
const useSkill=(runtime,entry)=>entry==='button'?runtime.nodes['skill-button'].click():pressQ(runtime.events);
function skillRun(role){
 const runtime=gameRuntime();
 runtime.nodes.home.click();
 runtime.nodes['role-'+role].click();
 runtime.nodes.start.click();
 runtime.run(`covers=[];capacitors=[];sectorEvent=null;loot=[];tacticalEvent=null;huntContract=null;
 enemies=[{...enemyStats('grunt',1),x:20,z:40,hp:1000,maxHp:1000,cool:999,speed:0,phase:0,flash:0}];
 bolts=[];stats.dodge=0;`);
 return runtime;
}
const combatSnapshot=run=>run(`JSON.stringify({
 state,role,hp,ammo,reserve,skillCD,shotCD,reloading:reloadState.remaining,hookCD,shield,shieldTime,
 gameTime,time,report,beams,bolts,feedback,comboStage,slashTime
})`);

// These entry tests catch an absent sync at deployment or skill use, before any RAF tick.
test('first deployment immediately displays the rifle skill ready',()=>{
 const {run,nodes}=gameRuntime();
 assert.equal(run('state'),'playing');
 assert.equal(run('skillCD'),0);
 assert.equal(nodes['skill-button'].textContent,'Q 过载射击 就绪');
});

for(const {role,prefix} of roles){
 test(`${role} deployment selects its ready label before the first frame`,()=>{
  const {run,nodes}=skillRun(role);
  assert.equal(run('role'),role);
  assert.equal(run('skillCD'),0);
  assert.equal(nodes['skill-button'].textContent,prefix+' 就绪');
 });
 const previous=role==='rifle'?'blade':'rifle';
 test(`${previous} combat HUD cannot survive ${role} deployment and immediate pause`,()=>{
  const {run,nodes}=skillRun(previous);
  run('renderCombatInfo()');
  nodes.pauseButton.click();nodes.home.click();nodes['role-'+role].click();nodes.start.click();nodes.pauseButton.click();
  assert.equal(run('role'),role);
  assert.equal(run('state'),'paused');
  assert.equal(run('skillCD'),0);
  assert.equal(nodes['skill-button'].textContent,prefix+' 就绪');
 });
}

for(const config of roles)for(const entry of ['button','keyboard']){
 const {role,prefix,cooldown,ammo}=config;
 test(`${role} ${entry} skill immediately shows cooldown and retains its original cost`,()=>{
  const runtime=skillRun(role),{run,nodes}=runtime;
  run('renderCombatInfo()');
  assert.equal(nodes['skill-button'].textContent,prefix+' 就绪');
  useSkill(runtime,entry);
  assert.equal(run('skillCD'),cooldown);
  assert.equal(run('shotCD'),.25);
  assert.equal(run('report.skills'),1);
  assert.equal(run('ammo'),ammo);
  assert.equal(run('gameTime'),0);
  assert.equal(run('report.frames'),0);
  assert.equal(nodes['skill-button'].textContent,prefix+' '+cooldown+'.0s');
 });
}

// Literal boundary expectations catch rounding down, zero positive time and duplicate periodic writers.
for(const {role,prefix} of roles)for(const [cooldown,suffix] of [
 [.01,' 0.1s'],[.1,' 0.1s'],[1.04,' 1.1s'],[0,' 就绪'],
 [1.0000000000000002,' 1.0s'],[1e-12,' 0.1s']
]){
 test(`${role} cooldown ${cooldown} displays ${suffix.trim()} through periodic combat HUD`,()=>{
  const {run,nodes}=skillRun(role);
  run(`skillCD=${cooldown}`);
  const before=combatSnapshot(run);
  run('renderCombatInfo()');
  assert.equal(nodes['skill-button'].textContent,prefix+suffix);
  assert.equal(combatSnapshot(run),before,'rendering cannot change combat state');
  run('sync()');
  assert.equal(nodes['skill-button'].textContent,prefix+suffix);
  assert.equal(combatSnapshot(run),before);
 });
}

// Guards must reject both registered input routes without spending resources or repainting the label.
const blockedActions=[
 ['paused','pause()',null],
 ['details','openDetails()',null],
 ['upgrade','showUpgrades()',null],
 ['dead','pause(true)',null],
 ['menu','$("home").click()',null],
 ['cooldown','skillCD=1.04',null],
 ['shot cooldown','shotCD=.2',null],
 ['reloading','reloadState.remaining=.4',null],
 ['low rifle ammo','ammo=3','rifle']
];
for(const {role} of roles)for(const entry of ['button','keyboard']){
 for(const [reason,setup,onlyRole] of blockedActions){
  if(onlyRole&&role!==onlyRole)continue;
  test(`${role} ${entry} rejects ${reason} without resource, report, timer or label changes`,()=>{
   const runtime=skillRun(role),{run,nodes}=runtime;
   run(setup+';renderCombatInfo()');
   const before=combatSnapshot(run),label=nodes['skill-button'].textContent;
   for(let i=0;i<3;i++)useSkill(runtime,entry);
   assert.equal(combatSnapshot(run),before);
   assert.equal(nodes['skill-button'].textContent,label);
  });
 }
}

const suspensions=[
 ['pause',runtime=>runtime.nodes.pauseButton.click(),'paused'],
 ['death',runtime=>runtime.run('pause(true)'),'dead'],
 ['details',runtime=>runtime.nodes['details-button'].click(),'details'],
 ['wave upgrades',runtime=>runtime.run('showUpgrades()'),'upgrade']
];
for(const {role,prefix} of roles)for(const [name,suspend,state] of suspensions){
 test(`${role} ${name} snapshots the current cooldown and freezes it for two seconds`,()=>{
  const runtime=skillRun(role),{run,nodes}=runtime;
  run('skillCD=1.02;renderCombatInfo();advanceFrame(.125)');
  assert.ok(Math.abs(run('skillCD')-.895)<1e-9);
  suspend(runtime);
  assert.equal(run('state'),state);
  assert.equal(nodes['skill-button'].textContent,prefix+' 0.9s');
  const before=combatSnapshot(run);
  run('advanceFrame(2)');
  assert.equal(combatSnapshot(run),before);
  assert.equal(nodes['skill-button'].textContent,prefix+' 0.9s');
 });
}

for(const {role,prefix} of roles){
 test(`${role} restart and wave preparation immediately reset a displayed cooldown to ready`,()=>{
  const {run,nodes}=skillRun(role);
  nodes['skill-button'].click();run('renderCombatInfo()');
  assert.notEqual(run('skillCD'),0);
  nodes.pauseButton.click();nodes.restart.click();
  assert.equal(run('skillCD'),0);
  assert.equal(nodes['skill-button'].textContent,prefix+' 就绪');
  nodes['skill-button'].click();run('renderCombatInfo()');
  run('showUpgrades()');nodes['buff-options'].children[0].click();
  assert.equal(run('wave'),2);
  assert.equal(run('state'),'playing');
  assert.equal(run('skillCD'),0);
  assert.equal(nodes['skill-button'].textContent,prefix+' 就绪');
 });

 test(`${role} periodic frame refresh follows cooldown without refreshing each simulation slice`,()=>{
  const {run,nodes}=skillRun(role);
  run('skillCD=1.04;renderCombatInfo()');
  assert.equal(nodes['skill-button'].textContent,prefix+' 1.1s');
  run('frame(40)');
  assert.equal(nodes['skill-button'].textContent,prefix+' 1.1s','40ms has not reached the combat HUD cadence');
  run('frame(60)');
  assert.equal(nodes['skill-button'].textContent,prefix+' 1.0s');
  assert.ok(Math.abs(run('skillCD')-.98)<1e-9);
  assert.equal(run('radarClock'),.06,'the 100ms radar cadence is independent');
 });

 test(`${role} rejected pause and details transitions preserve the existing UI snapshot`,()=>{
  const {run,nodes}=skillRun(role);
  nodes['skill-button'].click();nodes.pauseButton.click();
  run('skillCD=1.04');
  const pausedLabel=nodes['skill-button'].textContent;
  for(let i=0;i<3;i++)nodes.pauseButton.click();
  assert.equal(run('state'),'paused');
  assert.equal(nodes['skill-button'].textContent,pausedLabel);
  nodes['details-button'].click();
  assert.equal(nodes['skill-button'].textContent,prefix+' 1.1s','opening details from paused is accepted');
  run('skillCD=.01');
  const detailsLabel=nodes['skill-button'].textContent;
  for(let i=0;i<3;i++)nodes['details-button'].click();
  assert.equal(run('state'),'details');
  assert.equal(nodes['skill-button'].textContent,detailsLabel);
  nodes.home.click();
  const menuLabel=nodes['skill-button'].textContent,before=combatSnapshot(run);
  for(let i=0;i<3;i++){nodes.pauseButton.click();nodes['details-button'].click()}
  assert.equal(combatSnapshot(run),before);
  assert.equal(nodes['skill-button'].textContent,menuLabel);
 });

 test(`${role} showUpgrades preserves its original unguarded transition contract`,()=>{
  const {run,nodes}=skillRun(role);
  nodes.pauseButton.click();
  run('skillCD=.01;showUpgrades()');
  assert.equal(run('state'),'upgrade');
  assert.equal(nodes['skill-button'].textContent,prefix+' 0.1s');
  assert.equal(nodes['buff-options'].children.length,3);
  run('skillCD=1.04;showUpgrades()');
  assert.equal(run('state'),'upgrade');
  assert.equal(nodes['skill-button'].textContent,prefix+' 1.1s');
 });
}

test('collecting a rifle cooldown core immediately refreshes the reduced skill cooldown',()=>{
 const {run,nodes}=skillRun('rifle');
 run(`skillCD=2.01;ammo=20;renderCombatInfo();
 loot=[{kind:'coolant',x:player.x,z:player.z,life:10}];collectLoot(0)`);
 assert.ok(Math.abs(run('skillCD')-.01)<1e-9);
 assert.equal(run('ammo'),24);
 assert.equal(nodes['skill-button'].textContent,'Q 过载射击 0.1s');
});

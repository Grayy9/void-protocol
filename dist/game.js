import {drawBattleRadar} from './radar.js';
import {refractionSource,drawRefractionLinks,REFRACTION} from './refraction.js';
import {drawArena,drawSceneCover,drawSpaceSky} from './scenery.js';
import {sectors,createBattlefield} from './battlefields.js';
import {createNavigator} from './navigation.js';
import {drawProjectile,drawBeam,drawWarning,drawImpact} from './attack-visuals.js';
import {sectorForWave,steerRocket,isRiftAlertWave,createRiftWarning,advanceRiftWarnings,riftBlastTargets} from './expansion.js';
import {REST_POSE,nextStage,swingPose,swingTrail,comboGuidance} from './combo.js';
import {drawEnemy} from './visuals.js';
import {roles,newReport,hookPreview,threatGroups,attributeRows} from './v11.js';
import {slashHits,sweepSlash,hookTarget,hookStep} from './blade.js';
import {planAttack,releaseAttack,advanceCharge,attackOrder} from './attacks.js';
import {renderBuffHud,roman} from './buff-hud.js';
import {freshStats,applyBuff,offerBuffs,buffPreview,skillProfile,waveTypes,enemyStats,buffs,buffDescription} from './progression.js';
import {blocked,rayBox,hasSight,targetOnRay,reload,aimRay,weakpointHit,sweepMovingCircle,LASER_RANGE} from './combat.js';
import {lootTypes,chooseLoot,lootEffect} from './loot.js';
import {createHuntContract,advanceHuntContract,completeHuntContract} from './hunt.js';
import {createOverdrive,registerOverdriveKill,advanceOverdrive,activateOverdrive,clearOverdrive,overdriveIntervalScale} from './overdrive.js';
import {createTacticalEvent,beginTacticalEvent,advanceTacticalEvent,tacticalDistance,tacticalLabel} from './tactical.js';
import {createDodge,clearDodge,beginDodge,advanceDodge,registerDodgeEvade,dodgeCounterRemaining,consumeDodgeCounter} from './dodge.js';
import {createCapacitors,armCapacitor,advanceCapacitors,capacitorRayTarget,capacitorBlastReaches,drawCapacitor} from './capacitors.js';
import {createSectorEvent,advanceSectorEvent,sectorEventAffects,sectorEventMoveScale,pullFromSectorEvent,drawSectorEvent,SECTOR_EVENT_WARNING} from './sector-events.js';
import {countActiveThreatWarnings} from './threat-pacing.js';
import {playerMovement} from './movement.js';
const nodeCache=new Map();const $=id=>{if(!nodeCache.has(id))nodeCache.set(id,document.getElementById(id));return nodeCache.get(id)},canvas=$('world'),ctx=canvas.getContext('2d',{alpha:false}),radar=$('radar').getContext('2d');
let W=innerWidth,H=innerHeight,dpr=Math.min(devicePixelRatio,1.5,Math.sqrt(2400000/(W*H))),focal=H*.85;
function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio,1.5,Math.sqrt(2400000/(W*H)));canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);focal=H*.85}addEventListener('resize',resize);resize();
const LOOK_SENSITIVITY_KEY='void-protocol-look-sensitivity';
const lookSensitivityInputs=[['look-sensitivity','look-sensitivity-value'],['look-sensitivity-pause','look-sensitivity-pause-value']];
function normalizeLookSensitivity(value){const n=Number(value);return Number.isFinite(n)?Math.round(Math.max(.5,Math.min(2,n))*10)/10:1}
function readLookSensitivity(){try{const saved=localStorage.getItem(LOOK_SENSITIVITY_KEY);return saved===null?1:normalizeLookSensitivity(saved)}catch{return 1}}
let lookSensitivity=readLookSensitivity();
function setLookSensitivity(value,persist=true){lookSensitivity=normalizeLookSensitivity(value);for(const [inputId,outputId] of lookSensitivityInputs){const input=$(inputId),output=$(outputId);input.value=lookSensitivity.toFixed(1);output.value=lookSensitivity.toFixed(1)+'×';output.textContent=lookSensitivity.toFixed(1)+'×'}if(persist)try{localStorage.setItem(LOOK_SENSITIVITY_KEY,lookSensitivity.toFixed(1))}catch{}}
for(const [inputId] of lookSensitivityInputs)$(inputId).oninput=event=>setLookSensitivity(event?.currentTarget?.value??$(inputId).value);
setLookSensitivity(lookSensitivity,false);
const SCREEN_SHAKE_KEY='void-protocol-screen-shake';
const defaultScreenShake=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1;
const screenShakeInputs=[['screen-shake','screen-shake-value'],['screen-shake-pause','screen-shake-pause-value']];
function normalizeScreenShake(value){const n=Number(value);return Number.isFinite(n)?Math.round(Math.max(0,Math.min(1,n))*10)/10:defaultScreenShake}
function readScreenShake(){try{const saved=localStorage.getItem(SCREEN_SHAKE_KEY);return saved===null?defaultScreenShake:normalizeScreenShake(saved)}catch{return defaultScreenShake}}
let screenShake=readScreenShake();
function setScreenShake(value,persist=true){
 screenShake=normalizeScreenShake(value);
 for(const [inputId,outputId] of screenShakeInputs){$(inputId).value=screenShake.toFixed(1);$(outputId).value=Math.round(screenShake*100)+'%';$(outputId).textContent=Math.round(screenShake*100)+'%'}
 if(persist)try{localStorage.setItem(SCREEN_SHAKE_KEY,screenShake.toFixed(1))}catch{}
}
for(const [inputId] of screenShakeInputs)$(inputId).oninput=event=>setScreenShake(event?.currentTarget?.value??$(inputId).value);
setScreenShake(screenShake,false);

let seed=722;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}let buffSeed=(Math.random()*4294967296)>>>0;function buffRandom(){buffSeed=(buffSeed*1664525+1013904223)>>>0;return buffSeed/4294967296}let lootSeed=(Math.random()*4294967296)>>>0;function lootRandom(){lootSeed=(lootSeed*1664525+1013904223)>>>0;return lootSeed/4294967296}
const stars=Array.from({length:470},()=>({x:rand(),y:rand(),r:rand()*1.2+.2,a:rand()*.7+.2}));
let selectedSector=0,battlefield=createBattlefield('dock'),covers=battlefield.covers,chase=createNavigator(covers);
let player={x:0,z:-11,yaw:0,pitch:0},state='menu',keys={},enemies=[],bolts=[],sparks=[],beams=[],loot=[],hp=100,ammo=30,reserve=120,kills=0,wave=0,reloading=0,shotCD=0,recoil=0,hitFlash=0,hitMark=0,noteTime=0,waveTimer=0,time=0,shooting=false,aiming=false,sound=true,audio,shake=0,walk=0,gameTime=0,attackCursor=0;
let stats=freshStats(),upgrading=false,overdriveState=createOverdrive();
let reloadDuration=0,reloadAttempted=false;
let aim={x:.5,y:.5};
let view=player,polys=[],lines=[];
function tone(freq,duration=.09,type='sawtooth',volume=.035,end=60){if(!sound)return;try{audio??=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),audio.currentTime+duration);g.gain.setValueAtTime(volume,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration)}catch{}}
function notify(message,duration=2){$('notification').textContent=message;noteTime=duration}
function renderOverdriveHud(){const button=$('overdrive-button');if(!button)return;const ready=overdriveState.streak>=5&&overdriveState.active<=0;button.disabled=state!=='playing'||!ready;button.dataset.state=overdriveState.active>0?'active':ready?'ready':'charging';button.textContent=overdriveState.active>0?'超载 '+overdriveState.active.toFixed(1)+'s':ready?'E 超载 · 就绪':'连杀 '+overdriveState.streak+' / 5'+(overdriveState.window>0?' · '+overdriveState.window.toFixed(1)+'s':'');button.setAttribute('aria-label',overdriveState.active>0?'超载已启动，剩余 '+overdriveState.active.toFixed(1)+' 秒':ready?'连杀超载就绪，按 E 或点击启动':'连杀进度 '+overdriveState.streak+' / 5')}
function activateOverdriveAction(){if(state!=='playing'||!activateOverdrive(overdriveState))return;notify(role==='blade'?'相位刃过载 · 挥砍加速':'武器过载 · 射速提升',1.4);tone(760,.22,'triangle',.04,1300);sync()}
let attackFx=[];function impactFx(x,y,z,color='#93ffe2',radius=.6,ground=false){attackFx.push({x,y,z,color,radius,ground,life:.3,total:.3});if(attackFx.length>40)attackFx.shift()}
let impacts=[];let skillCD=0,riftWarnings=[],riftTimer=0,riftWarningText='';function setRiftWarning(message){if(message===riftWarningText)return;riftWarningText=message;const node=$('rift-warning');node.textContent=message;node.hidden=!message;node.className=message.startsWith('已离开')?'safe':'danger'}
let report=newReport(),feedback=[],detailsReturn='playing',hookInfo=null;
let damageCue=null,huntContract=null,tacticalEvent=null,capacitors=[],sectorEvent=null;
const dodgeState=createDodge();let dodgeWindow=null;
function renderDodgeEffect(){const hidden=state!=='playing'||dodgeState.remaining<=0;const effect=$('dodge-effect');if(effect.hidden!==hidden)effect.hidden=hidden}
function renderDodgeHud(){
 const button=$('dodge-button'),active=dodgeState.remaining>0;
 const phase=active?'active':grapple?'hook':dodgeState.cooldown>1e-8?'cooldown':'ready';
 const label=active?'相位中':grapple?'牵引中':phase==='cooldown'?'闪避 '+dodgeState.cooldown.toFixed(1)+'s':'空格 闪避就绪';
 const counter=dodgeCounterRemaining(dodgeState,gameTime),counterLabel=counter>0?'反击 '+counter.toFixed(1)+'s\n'+label:label;
 if(button.textContent!==counterLabel)button.textContent=counterLabel;
 button.dataset.counter=String(counter>0);$('crosshair').setAttribute('data-counter',String(counter>0));
 button.disabled=state!=='playing'||phase!=='ready';
 if(button.dataset.state!==phase)button.dataset.state=phase;
 button.setAttribute('aria-label',active?'相位闪避中':grapple?'挂钩牵引中，暂不可闪避':phase==='cooldown'?'相位闪避冷却 '+dodgeState.cooldown.toFixed(1)+' 秒':'相位闪避就绪，按空格或点击');
 if(counter>0)button.setAttribute('aria-label','相位反击剩余 '+counter.toFixed(1)+' 秒，下一次主攻击伤害增加 50%；'+(active?'相位闪避中':'闪避冷却 '+dodgeState.cooldown.toFixed(1)+' 秒'));
 renderDodgeEffect();
}
function activateDodge(){
 if(state!=='playing'||grapple)return false;
 const f=Number(!!(keys.KeyW||keys.ArrowUp))-Number(!!(keys.KeyS||keys.ArrowDown)),s=Number(!!keys.KeyD)-Number(!!keys.KeyA);
 if(!beginDodge(dodgeState,player,f,s))return false;
 tone(550,.12,'triangle',.025,180);renderDodgeHud();return true;
}
function clearAwareness(){damageCue=null;$('target-panel').hidden=true;$('damage-direction').hidden=true;$('damage-source').textContent='';$('crosshair').setAttribute('data-target','none')}
function worldTarget(ray,eye=1.7,excluded=new Set(),range=LASER_RANGE){
 const enemy=targetOnRay(player.x,player.z,ray.dx,ray.dz,enemies.filter(e=>!excluded.has(e)),covers,ray.slope,eye);
 const distance=enemy?(enemy.x-player.x)*ray.dx+(enemy.z-player.z)*ray.dz:Infinity;
 const tank=capacitorRayTarget(player,ray,capacitors,covers,eye,Math.min(range,distance));
 return tank||(enemy&&distance<=range?{target:enemy,distance}:null)
}
function triggerCapacitor(tank){
 if(!armCapacitor(tank))return;
 combatFeedback('capacitor','能量罐蓄爆 · 安全脉冲');hitMark=.12;$('hitmarker').setAttribute('data-kind','pulse');tone(520,.1,'triangle',.025,920)
}
function advanceHuntTimer(dt){if(advanceHuntContract(huntContract,dt)){renderHuntObjective(true);combatFeedback('hunt','猎杀时限已过 · 目标仍在战斗')}else renderHuntObjective();}
function updateCapacitors(dt){
 // A lethal contact at this step's endpoint freezes all later detonations.
 if(state!=='playing'){for(const t of capacitors)if(t.status==='arming')t.remaining=Math.max(0,t.remaining-dt);return}
 const detonations=advanceCapacitors(capacitors,dt,covers);
 for(const tank of detonations){
  report.detonations++;
  for(const e of enemies)if(e.hp>0&&capacitorBlastReaches(tank,e,covers))strikeEnemy(e,tank.damage,true,false);
  for(const b of bolts)if(b.life>0&&!(b.delay>0)&&capacitorBlastReaches(tank,b,covers)){
   b.life=0;report.pulseClears++;combatFeedback('pulse-clear','脉冲净弹 +'+report.pulseClears);impactFx(b.x,b.y,b.z,'#a8f4ff',.4)
  }
  impactFx(tank.x,.12,tank.z,'#a8f4ff',tank.radius,true);
  combatFeedback('pulse','脉冲爆破');tone(110,.22,'triangle',.035,40)
 }
 if(detonations.length){bolts=bolts.filter(b=>b.life>0);sync()}
}
function updateSectorEvent(dt){
 if(!sectorEvent)return;
 const step=advanceSectorEvent(sectorEvent,dt,player);
 if(step.warning){combatFeedback('sector-warning',sectorEvent.cue+' · '+sectorEvent.counterplay);tone(520,.12,'triangle',.02,780)}
 if(step.impact){
  if(sectorEvent.damage){
   for(const e of enemies)if(e.hp>0&&sectorEventAffects(sectorEvent,e,covers))strikeEnemy(e,sectorEvent.damage,true,false);
   if(sectorEventAffects(sectorEvent,player,covers))takeDamage(sectorEvent.damage,sectorEvent.name,sectorEvent.kind==='lane'?{x:-23,z:sectorEvent.target.z}:sectorEvent.target);
  }
  impactFx(sectorEvent.target.x,.12,sectorEvent.target.z,sectorEvent.color,sectorEvent.radius||6,true);
  combatFeedback('sector-event',sectorEvent.name+' · 环境脉冲');tone(180,.15,'triangle',.018,sectorEvent.kind==='ring'?540:90);
  sync();
 }
}
function renderAwareness(){
 const ray=aimRay(.5,.5,W,H,H*(aiming?1.15:.85),player.yaw,player.pitch),eye=1.7+Math.sin(walk)*.035;
 const target=worldTarget(ray,eye)?.target;
 $('target-panel').hidden=!target;
 let status='none';
 if(target){
  const reachable=role!=='blade'||slashHits(player,target,covers,stats.slashRange);
  const exposed=weakpointHit(player.x,player.z,ray.dx,ray.dz,ray.slope,target,eye);
  const protector=refractionSource(target,enemies,covers);
  status=target.type==='capacitor'?'capacitor':exposed&&reachable?'weakpoint':!reachable?'distant':protector?'protected':target.type==='weaver'?'support':'reachable';
  $('target-name').textContent=target.name||'入侵者';
  $('target-meta').textContent=Math.ceil(target.hp)+' / '+target.maxHp+' HP · '+Math.hypot(target.x-player.x,target.z-player.z).toFixed(1)+' 米'+(exposed?' · 核心暴露':'')+(role==='blade'?' · '+(reachable?'可挥砍':'挥砍距离外'):'');
  if(protector)$('target-meta').textContent+='\n折射护盾 −35% · 织盾者';
  else if(target.type==='weaver')$('target-meta').textContent+='\n支援单位 · 击杀解除护盾';
  $('target-health').style.transform='scaleX('+Math.max(0,Math.min(1,target.hp/target.maxHp))+')';
   if(target.type==='capacitor'){$('target-meta').textContent=Math.hypot(target.x-player.x,target.z-player.z).toFixed(1)+'m · '+(target.status==='arming'?target.remaining.toFixed(1)+'s 后引爆':role==='blade'&&!reachable?'靠近挥砍 / Q 引爆':'攻击引爆')+'\n6.5m · 不伤玩家';$('target-health').style.transform='scaleX('+(target.status==='arming'?target.remaining/target.fuse:1)+')'}
  $('target-panel').setAttribute('data-state',status);
 }
 $('crosshair').setAttribute('data-target',status);
 const visible=damageCue&&damageCue.life>0;
 $('damage-direction').hidden=!visible;
 if(visible){
  const angle=Math.atan2(Math.sin(damageCue.heading-player.yaw),Math.cos(damageCue.heading-player.yaw));
  const direction=Math.abs(angle)>Math.PI*.75?'后方':Math.abs(angle)<Math.PI*.25?'前方':angle>0?'右侧':'左侧';
  $('damage-direction').style.transform='translate(-50%,-50%) rotate('+angle+'rad)';
  $('damage-direction').style.opacity=Math.min(1,damageCue.life*2);
  $('damage-direction').setAttribute('data-kind',damageCue.kind);
  $('damage-source').textContent=direction+' · '+damageCue.source+(damageCue.kind==='shield'?' · 护盾吸收':'');
 }else $('damage-source').textContent='';
}
function combatFeedback(kind,message){const old=feedback.find(f=>f.kind===kind);if(old){old.message=message;old.life=1}else feedback.push({kind,message,life:1});feedback=feedback.slice(-3)}
function lootMessage(kind){const info=lootTypes[kind],effect=lootEffect(kind,role);if(kind==='repair')return info.name+' · 生命 +'+effect.heal;if(kind==='coolant')return role==='blade'?info.name+' · 挂钩冷却 -'+Math.abs(effect.hookCooldown)+'s':info.name+' · Q 冷却 -'+Math.abs(effect.skillCooldown)+'s / 弹匣 +'+effect.ammo;return info.name+' · 护盾 +'+effect.shield+'（'+effect.shieldTime+'s）'}

function applyLoot(kind,x,z,label=''){
 const effect=lootEffect(kind,role);
 if(effect.heal)hp=Math.min(stats.maxHp,hp+effect.heal);
 if(effect.skillCooldown)skillCD=Math.max(0,skillCD+effect.skillCooldown);
 if(effect.ammo)ammo=Math.min(stats.magazine,ammo+effect.ammo);
 if(effect.hookCooldown)hookCD=Math.max(0,hookCD+effect.hookCooldown);
 if(effect.shield){shield=Math.max(shield,effect.shield);shieldTime=Math.max(shieldTime,effect.shieldTime)}
 impactFx(x,.7,z,lootTypes[kind].color,.9);
 const message=(label?label+' · ':'')+lootMessage(kind);
 combatFeedback('loot',message);notify(message,1.6);
}
function renderHuntObjective(force=false){
 if(!huntContract)return;
 const {status,target}=huntContract;
 const text=status==='active'?'猎杀目标 · '+target.name+' · '+Math.ceil(huntContract.remaining)+'s':status==='complete'?'猎杀完成 · 补给已发放':target.hp>0?'时限已过 · 目标仍在战斗':'时限已过 · 目标已击败';
 const node=$('objective');
 if(!force&&node.textContent===text)return;
 node.textContent=text;node.setAttribute('data-contract',status);
}
function renderTacticalHud(){
 const panel=$('tactical-panel'),button=$('tactical-button');
 panel.hidden=!tacticalEvent;
 if(!tacticalEvent){button.hidden=true;return}
 const e=tacticalEvent,live=e.status==='available'||e.status==='charging',distance=tacticalDistance(e,player),near=distance<=e.radius;
 panel.dataset.state=e.status;
 $('tactical-title').textContent=e.name;
 $('tactical-deadline').textContent=live?Math.ceil(e.remaining)+'s':'';
 const heading=Math.atan2(e.x-player.x,e.z-player.z)-player.yaw,angle=Math.atan2(Math.sin(heading),Math.cos(heading));
 const direction=Math.abs(angle)>Math.PI*.75?'后方':Math.abs(angle)<Math.PI*.25?'前方':angle>0?'右侧':'左侧';
 const status=e.status==='available'?(near?'范围内 · 按 F 或点击启动':direction+' '+distance.toFixed(1)+'m · 靠近启动'):tacticalLabel(e,player);
 $('tactical-status').textContent=status;
 $('tactical-reward').textContent='奖励：'+lootMessage(e.reward);
 const progress=$('tactical-progress');progress.style.transform='scaleX('+Math.max(0,Math.min(1,e.progress/e.channel))+')';
 progress.parentElement?.setAttribute('aria-valuenow',String(Math.round(e.progress/e.channel*100)));
 button.hidden=!live;
 button.disabled=state!=='playing'||!near||e.status==='charging';
 button.dataset.state=e.status;
 button.textContent=e.status==='charging'?(near?'保持在范围内':'返回终端范围'):near?'F 启动终端':'前往终端';
 button.setAttribute('aria-label',e.status==='charging'?'战术终端充能中，保持在范围内':near?'按 F 或点击启动战术终端':'战术终端位于'+direction+' '+distance.toFixed(1)+' 米');
}
function completeTacticalEvent(){
 if(!tacticalEvent||tacticalEvent.status!=='complete'||tacticalEvent.rewardClaimed)return;
 tacticalEvent.rewardClaimed=true;
 applyLoot(tacticalEvent.reward,tacticalEvent.x,tacticalEvent.z,'终端奖励');
}
function interactTactical(){
 if(state!=='playing'||!tacticalEvent)return false;
 const started=beginTacticalEvent(tacticalEvent,player);
 if(started){notify(tacticalEvent.name+' 启动中 · 保持在终端范围内',1.2);sync();}
 return started;
}
function updateTactical(dt,from=player){
 const result=advanceTacticalEvent(tacticalEvent,player,dt,from);
 if(result.completed){completeTacticalEvent();sync()}
 else if(result.expired){combatFeedback('tactical',tacticalEvent.name+' 已失效 · 继续清场');sync()}
}
function grantHuntReward(enemy){
 const kind=chooseLoot(lootRandom,'boss');
 huntContract.reward=kind;
 applyLoot(kind,enemy.x,enemy.z,'猎杀补给');
 renderHuntObjective(true);
}
function spawnLoot(enemy){const kind=chooseLoot(lootRandom,enemy.type);if(!kind)return;loot.push({kind,x:enemy.x,z:enemy.z,phase:lootRandom()*Math.PI*2,life:14});if(loot.length>8)loot.shift()}
function lootContact(item,from,to){return sweepMovingCircle(item.x,item.z,item.x,item.z,from,to,1.35)}
function collectLoot(dt,from=player){
 let changed=false;
 for(const item of loot){
  const lifetime=item.life,contact=lootContact(item,from,player);item.life-=dt;
  if(lifetime>0&&contact<=1+1e-9&&contact*dt<lifetime){applyLoot(item.kind,item.x,item.z);item.collected=true;changed=true}
  else if(item.life<=0)item.collected=true;
 }
 loot=loot.filter(item=>!item.collected);if(changed)sync();
}
function renderSectorEvent(){
 const panel=$('sector-event'),event=sectorEvent;
 panel.hidden=!event||event.phase==='cooldown';
 if(!event||panel.hidden)return;
 const warning=event.phase==='warning',affected=sectorEventAffects(event,player,covers);
 const action=event.kind==='slow'?'离开绿圈，敌我减速':event.kind==='pull'?'离开力场或借掩体':event.kind==='lane'?'离开横线或躲掩体':event.kind==='ring'?'离开金环或躲掩体':event.kind==='shards'?'穿过间隙或借掩体':'离开圆区或躲掩体';
 $('sector-event-title').textContent=event.name+(warning?' · 预警':' · 生效');
 $('sector-event-status').textContent=warning?'预警 '+event.remaining.toFixed(1)+'s · '+event.counterplay:action;
 $('sector-event-compact').textContent=event.remaining.toFixed(1)+'s · '+action;
 panel.dataset.phase=event.phase;panel.dataset.exposed=String(affected);
 panel.style.setProperty?.('--event-color',event.color);
 const total=warning?SECTOR_EVENT_WARNING:event.duration||.48;
 $('sector-event-progress').style.transform='scaleX('+Math.max(0,Math.min(1,1-event.remaining/total))+')';
}

let infoClock=0,radarClock=0;function renderCombatInfo(){renderAwareness();sync();renderOverdriveHud();$('skill-button').textContent='Q '+(role==='blade'?'刃波':'过载射击')+(skillCD>0?' '+skillCD.toFixed(1)+'s':' 就绪');const groups=threatGroups(enemies,player,Math.atan(W/(2*focal)));$('threats').textContent=groups.map(g=>(g.direction==='左侧'?'← ':g.direction==='右侧'?'→ ':'↓ ')+g.direction+' '+g.count+' 个蓄力 · '+g.names.join(' / ')+' '+Math.max(0,g.time).toFixed(1)+'s').join('   ');$('combat-feedback').textContent=feedback.map(f=>f.message).join(' · ');if(role==='blade'){const ray=aimRay(.5,.5,W,H,H*.85,player.yaw,player.pitch);hookInfo=dodgeState.remaining>0?{state:'cooldown',label:'相位闪避中 · 暂不可挂钩'}:hookPreview(player,ray,covers,stats.hookRange,hookCD,!!grapple);$('hook-preview').hidden=false;$('hook-preview').textContent=hookInfo.label;$('hook-preview').setAttribute('data-state',hookInfo.state)}else{$('hook-preview').hidden=true;hookInfo=null}}
function openDetails(){if(state!=='playing'&&state!=='paused')return;edgeLook=null;detailsReturn=state;state='details';renderDodgeHud();renderShieldHud();clearCombatInput();document.exitPointerLock?.();$('overlay').hidden=true;$('touch').hidden=true;$('details').hidden=false;const attrs=$('detail-attributes');attrs.replaceChildren();for(const [label,value] of attributeRows(stats,role)){const item=document.createElement('div');item.textContent=label+'  '+value;attrs.append(item)}const list=$('detail-buffs');list.replaceChildren();for(const b of buffs){const count=stats.chosen.filter(id=>id===b.id).length,item=document.createElement('div');item.className='detail-buff'+(count?' acquired':'');item.textContent=b.name+' '+(count?roman(count):'未获得')+(b.role&&b.role!==role?' · 其他角色专属':'')+' — '+buffDescription(b,role)+(b.max?'（最多 '+b.max+' 层）':'');list.append(item)}$('detail-perf').textContent='平均帧间隔 '+(report.frames?report.frameTotal/report.frames:0).toFixed(1)+'ms · 峰值弹丸 '+report.peakBolts+' · 本局伤害 '+Math.round(report.damage)}
function closeDetails(){if(state!=='details')return;$('details').hidden=true;state='playing';last=performance.now();renderDodgeHud();if(detailsReturn==='paused'){pause();return}$('touch').hidden=!matchMedia('(pointer:coarse)').matches;lock()}
$('details-button').onclick=openDetails;$('details-close').onclick=closeDetails;
function renderReport(){const names={drone:'无人机',grunt:'普通兵',elite:'精英',weaver:'织盾者',mini:'小头目',boss:'首领'};$('run-report').hidden=false;$('report-summary').textContent=roles[role].name+' · 第 '+wave+' 波 · '+Math.floor(gameTime)+' 秒';$('report-stats').textContent='造成伤害 '+Math.round(report.damage)+' · 承受伤害 '+Math.round(report.taken)+' · 暴击 '+report.crits+' · 技能 '+report.skills+' · 斩弹 '+report.parries+' · 护盾吸收 '+Math.round(report.absorbed)+' · 闪避 '+report.dodges+' · 反击 '+report.counterattacks+' · 引爆 '+report.detonations+' · 净弹 '+report.pulseClears;$('report-kills').textContent=Object.entries(report.kills).map(([k,v])=>names[k]+' '+v).join(' / ');$('report-source').textContent='致命来源：'+report.lastSource+'；累计受伤：'+(Object.entries(report.sources).map(([k,v])=>k+' '+Math.round(v)).join(' / ')||'无');$('report-buffs').textContent='本局强化：'+(buffs.filter(b=>stats.chosen.includes(b.id)).map(b=>b.name+' '+roman(stats.chosen.filter(id=>id===b.id).length)).join(' / ')||'无');$('report-waves').textContent='到达波次：'+report.waves.map(w=>'第'+w.wave+'波 '+w.time+'s').join(' / ')}
function takeDamage(amount,source='未知攻击',origin=null,hitAt=gameTime){if(state!=='playing')return;if(dodgeState.remaining>0||(dodgeWindow&&hitAt>=dodgeWindow.from&&hitAt<dodgeWindow.until-1e-8)){if(amount>0&&registerDodgeEvade(dodgeState,hitAt)){report.dodges++;combatFeedback('dodge','相位闪避 · 反击充能 3 秒');tone(850,.1,'triangle',.025,1200);renderDodgeHud()}return}if(stats.dodge>0&&rand()<stats.dodge){report.dodges++;combatFeedback('dodge','量子闪避');return}let damage=amount*(1-stats.armor);const absorbed=Math.min(shield,damage);shield-=absorbed;damage-=absorbed;report.absorbed+=absorbed;if(absorbed>0)combatFeedback('shield','护盾吸收 '+Math.round(absorbed));const actual=Math.min(hp,damage);report.taken+=actual;report.sources[source]=(report.sources[source]||0)+actual;if(actual>0)report.lastSource=source;hp=Math.max(0,hp-damage);if(origin&&(actual>0||absorbed>0)){damageCue={heading:Math.atan2(origin.x-player.x,origin.z-player.z),life:1,source,kind:actual>0?'health':'shield'}}hitFlash=.65;shake=5;tone(70,.2,'sawtooth',.06,30);sync();if(hp<=0)pause(true)}
function strikeEnemy(e,base,secondary=false,allowLeech=true,multiplier=1){
 if(e.hp<=0)return;
 const critical=!secondary&&stats.crit>0&&rand()<stats.crit,protector=!secondary&&refractionSource(e,enemies,covers);
 if(critical){report.crits++;combatFeedback('crit','暴击 ×2')}
 const damage=(secondary?base:base*multiplier*(e.hp/e.maxHp<.3?1+stats.execute:1)*(critical?2:1))*(protector?REFRACTION.multiplier:1),actual=Math.min(e.hp,damage);
 report.damage+=actual;
 impactFx(e.x,1.5,e.z,protector?REFRACTION.color:critical?'#ffe699':'#9affdf',critical?.8:.45);
 e.hp-=damage;e.flash=.18;hitMark=.18;
 $('hitmarker').setAttribute('data-kind',critical?'critical':protector?'refraction':'hit');
 if(protector)combatFeedback('refraction','折射护盾 · 直击减伤 35%');
 if(allowLeech)hp=Math.min(stats.maxHp,hp+actual*stats.leech);
 if(e.hp<=0){
  if(completeHuntContract(huntContract,e))grantHuntReward(e);else if(huntContract?.target===e&&huntContract.status==='expired')renderHuntObjective(true);
  kills++;if(state==='playing')registerOverdriveKill(overdriveState);renderOverdriveHud();
  hitMark=.3;$('hitmarker').setAttribute('data-kind','kill');combatFeedback('kill','击杀 '+(e.name||'入侵者'));
  if(e.type==='weaver')combatFeedback('refraction','织盾者击破 · 其护盾连接已解除');
  report.kills[e.type||'grunt']=(report.kills[e.type||'grunt']||0)+1;hp=Math.min(stats.maxHp,hp+stats.killheal);
  if(enemies.some(t=>t!==e&&t.hp>0))spawnLoot(e);
  for(let i=0;i<8;i++)sparks.push({x:e.x,y:1,z:e.z,vx:(rand()-.5)*5,vy:rand()*4,vz:(rand()-.5)*5,life:.5,color:'#8bffe8'});
 }
 if(!secondary&&stats.chain>0){
  const target=enemies.filter(t=>t!==e&&t.hp>0&&Math.hypot(t.x-e.x,t.z-e.z)<=4).sort((a,b)=>Math.hypot(a.x-e.x,a.z-e.z)-Math.hypot(b.x-e.x,b.z-e.z)).find(t=>{const d=Math.hypot(t.x-e.x,t.z-e.z)||1;return !covers.some(c=>rayBox(e.x,e.z,(t.x-e.x)/d,(t.z-e.z)/d,c)<d)});
  if(target){beams.push({a:[e.x,1.5,e.z],b:[target.x,1.5,target.z],life:.15});strikeEnemy(target,base*stats.chain,true)}
 }
}
function strikeAlongRay(e,base,ray,eye){const exposed=weakpointHit(player.x,player.z,ray.dx,ray.dz,ray.slope,e,eye);if(exposed){e.attack=null;e.cool=Math.max(e.cool||0,1.2);impactFx(e.x,1.45*(e.scale||1),e.z,'#fff1a8',1)}strikeEnemy(e,base,false,true,exposed?1.5:1);if(exposed){combatFeedback('weakpoint',e.hp>0?'核心破击 · 蓄力攻击已打断':'核心破击 · 目标消灭');if(e.hp>0)$('hitmarker').setAttribute('data-kind','weakpoint')}return exposed}

let bladeSwing=null,comboStage=-1,comboGap=99;
let selectedRole='rifle',role='rifle',slashTime=0,hookCD=0,grapple=null,shield=0,shieldTime=0;
function loadBattlefield(sector,relocate=false){battlefield=createBattlefield(sector.id);covers=battlefield.covers;chase=createNavigator(covers);if(relocate)player={...battlefield.entry}}
function selectSector(id){
 if(state!=='menu')return;
 const index=sectors.findIndex(s=>s.id===id);selectedSector=index<0?0:index;
 const sector=sectors[selectedSector];loadBattlefield(sector);enemies=[];
 $('sector-select').value=sector.id;$('sector-description').textContent=sector.description+' 战区状况：'+createSectorEvent(sector.id,2).name+'，'+createSectorEvent(sector.id,2).counterplay+'。';
 $('sector-preview-name').textContent=sector.label;$('sector-preview-detail').textContent=sector.route;
 $('sector-preview-number').textContent=String(selectedSector+1).padStart(2,'0')+' / 06';
 $('sector-card').style.setProperty?.('--sector-accent',sector.accent);
}
$('sector-select').onchange=event=>selectSector(event?.currentTarget?.value??$('sector-select').value);
selectSector('dock');
function selectRole(next){if(state!=='menu')return;selectedRole=next;for(const id of ['rifle','blade'])$('role-'+id).setAttribute('aria-pressed',String(next===id));$('role-info').textContent=roles[next].name+' / '+roles[next].hint;$('control-help').textContent=roles[next].hint+' · 空格 闪避 · E 连杀超载 · F 战术终端 · Tab 强化详情'}
$('role-rifle').onclick=()=>selectRole('rifle');$('role-blade').onclick=()=>selectRole('blade');
function consumePrimaryCounter(){const scale=consumeDodgeCounter(dodgeState,gameTime);if(scale>1){report.counterattacks++;combatFeedback('counter','相位反击 · 主攻击 +50%');tone(960,.12,'triangle',.035,360)}return scale}
function slash(){if(state!=='playing'||shotCD>0)return;const counter=consumePrimaryCounter();shotCD=.42*(stats.interval/.14)*overdriveIntervalScale(overdriveState);const from=swingPose(bladeSwing);comboStage=nextStage(comboStage,comboGap);comboGap=0;bladeSwing={stage:comboStage,elapsed:0,duration:shotCD,from};slashTime=.24;recoil=1;tone(440,.15,'sawtooth',.05,110);for(const e of enemies)if(e.hp>0&&slashHits(player,e,covers,stats.slashRange)){const d=Math.hypot(e.x-player.x,e.z-player.z)||1;strikeAlongRay(e,(stats.damage+35)*counter,{dx:(e.x-player.x)/d,dz:(e.z-player.z)/d,slope:Math.tan(player.pitch)},1.7)}for(const t of capacitors)if(t.status!=='spent'&&slashHits(player,t,covers,stats.slashRange))triggerCapacitor(t);parry();sync()}

function parry(candidates=bolts,pose=player){let count=0;for(const b of candidates){if(b.life>0&&!(b.delay>0)&&slashHits(pose,b,covers,stats.slashRange)){b.life=0;impactFx(b.x,b.y,b.z,'#baffef',.7);count++;for(let i=0;i<3;i++)sparks.push({x:b.x,y:b.y,z:b.z,vx:(rand()-.5)*5,vy:rand()*3,vz:(rand()-.5)*5,life:.3,color:'#aaffed'})}}if(count){report.parries+=count;combatFeedback('parry','斩弹 +'+count);hp=Math.min(stats.maxHp,hp+count*stats.parryheal);skillCD=Math.max(0,skillCD-count*stats.parrycharge);hitMark=.1;$('hitmarker').setAttribute('data-kind','parry');tone(950,.07,'triangle',.03,500)}}
function renderShieldHud(){
 const panel=$('shield-status'),active=shield>0&&shieldTime>0,expiring=active&&shieldTime<=1+1e-9;
 const amount=Math.ceil(shield),seconds=Math.max(.1,Math.ceil((shieldTime-1e-9)*10)/10).toFixed(1);
 panel.dataset.state=active?(expiring?'expiring':'active'):'inactive';
 panel.setAttribute('aria-hidden',String(!active));
 panel.setAttribute('aria-label',active?'护盾 '+amount+'，剩余 '+seconds+' 秒'+(expiring?'，即将消退':''):'');
 $('shield-label').textContent=active?(expiring?'将消退 · ':'护盾 ')+amount:'';
 $('shield-time').textContent=active?seconds+'s':'';
}
function launchHook(){if(state!=='playing'||role!=='blade'||hookCD>0||grapple||dodgeState.remaining>0)return;const ray=aimRay(.5,.5,W,H,H*.85,player.yaw,player.pitch),preview=hookPreview(player,ray,covers,stats.hookRange,hookCD,!!grapple);if(preview.state!=='ready'){notify(preview.label,1.5);return}grapple=preview.target;if(stats.hookshield>0){shield=Math.max(shield,stats.hookshield);shieldTime=Math.max(shieldTime,4)}hookCD=3*(stats.reloadTime/1.45);tone(700,.15,'triangle',.04,250);sync()}
let buffHudKey=null;
function sync(){$('battlefield-name').textContent=battlefield.sector.name;renderDodgeHud();renderHuntObjective();renderTacticalHud();renderOverdriveHud();renderSectorEvent(); const buffKey=stats.chosen.join(',');if(buffKey!==buffHudKey){renderBuffHud($('buff-tiles'),stats.chosen,buffs.map(b=>({...b,desc:buffDescription(b,role)})),tag=>document.createElement(tag));buffHudKey=buffKey;} renderShieldHud(); $('buff-count').textContent='强化 '+stats.chosen.length;$('loot-status').textContent=loot.length?'资源 '+loot.length+' · 靠近拾取':'资源待机';const boss=enemies.find(e=>e.hp>0&&(e.type==='boss'||e.type==='mini'));$('boss-panel').hidden=!boss;if(boss){$('boss-name').textContent=boss.name;$('boss-hp').style.width=(boss.hp/boss.maxHp*100)+'%';$('boss-value').textContent=Math.ceil(boss.hp)+' / '+boss.maxHp;} $('health').textContent=Math.ceil(hp);$('health-bar').style.width=(hp/stats.maxHp*100)+'%';$('max-health').textContent=stats.maxHp;$('health-bar').style.background=hp<30?'#ff608c':'#93ffe6';$('ammo').textContent=String(ammo).padStart(2,'0');$('magazine').textContent=stats.magazine;$('reserve').textContent=reserve;$('wave').textContent=String(wave).padStart(2,'0');$('remaining').textContent='敌人 '+enemies.filter(e=>e.hp>0).length;$('kills').textContent='击杀 '+String(kills).padStart(2,'0');renderWeaponGuidance();$('weapon-title').textContent=role==='blade'?'PHASE / 激光刀与挂钩':'LX-30 / 脉冲激光步枪';$('weapon-readout').hidden=role==='blade';if(role==='blade'){$('ammo').textContent=hookCD>0?hookCD.toFixed(1):'READY';$('reserve').textContent='挂钩'}}
function tacticalSpot(){const spots=battlefield.terminals;const valid=spots.filter(([x,z])=>!blocked(x,z,covers,.7)&&Math.hypot(x-player.x,z-player.z)>5);return valid[Math.floor(rand()*valid.length)]||[0,8]}
function spawnWave(){clearReload();clearDodge(dodgeState);dodgeWindow=null;clearAwareness();attackFx=[];impacts=[];loot=[];grapple=null;huntContract=null;tacticalEvent=null;attackCursor=0;wave++;const nextSector=sectorForWave(wave,selectedSector),transfer=nextSector.id!==battlefield.sector.id;if(transfer||wave===1)loadBattlefield(nextSector,wave>1);sectorEvent=createSectorEvent(battlefield.sector.id,wave,player);capacitors=createCapacitors(wave,covers,battlefield.capacitors);riftWarnings=[];setRiftWarning('');riftTimer=isRiftAlertWave(wave)?5:0;report.waves.push({wave,time:Math.floor(gameTime)});$('objective').textContent=battlefield.sector.name+' · 消灭入侵者';$('objective').setAttribute('data-contract','none');reserve+=wave===1?0:90;if(wave>1){if(role==='rifle')({ammo,reserve}=reload(ammo,reserve,stats.magazine));reloading=0;skillCD=0;hookCD=0;shotCD=0;slashTime=0;bladeSwing=null;comboStage=-1;comboGap=99}hp=Math.min(stats.maxHp,hp+20);enemies=waveTypes(wave).map(type=>{const info=enemyStats(type,wave);let x,z,best=null;for(let attempt=0;attempt<160;attempt++){x=(rand()-.5)*39;z=15+rand()*28;if(blocked(x,z,covers,info.scale*.7))continue;const distance=Math.hypot(x-player.x,z-player.z);if(!best||distance>best.distance)best={x,z,distance};if(distance>=10)break}if(best&&(blocked(x,z,covers,info.scale*.7)||Math.hypot(x-player.x,z-player.z)<10)){x=best.x;z=best.z}return{...info,x,z,maxHp:info.hp,cool:1.5+rand()*3,phase:rand()*6,flash:0}});huntContract=createHuntContract(wave,enemies);const [tx,tz]=tacticalSpot();tacticalEvent=createTacticalEvent(wave,tx,tz);if(huntContract||tacticalEvent)renderHuntObjective(true);bolts=[];notify('第 '+String(wave).padStart(2,'0')+' 波 / '+(transfer?'已转移至 '+battlefield.sector.name+' · ':'')+(isRiftAlertWave(wave)?'裂隙警报波':wave%5===0?'首领降临':wave%3===0?'小头目出现':'入侵信号已锁定'),3);sync()}
let upgradeWave=-1,rerollUsed=false,currentOffers=[];
function renderBuffOptions(exclude=[]){currentOffers=offerBuffs(buffRandom,role,stats,exclude);const container=$('buff-options');container.replaceChildren();for(const buff of currentOffers){const button=document.createElement('button');button.className='buff-card';button.innerHTML='<small>'+buff.category+' / '+roman(stats.chosen.filter(id=>id===buff.id).length+1)+(buff.max?' · '+roman(buff.max)+' 上限':'')+'</small><h3>'+buff.name+'</h3><p>'+buffDescription(buff,role)+'</p><strong class="buff-preview">'+buffPreview(stats,buff.id,role)+'</strong><strong class="buff-select">选择强化</strong>';button.onclick=()=>{if(state!=='upgrade')return;applyBuff(stats,buff.id);if(buff.id==='health')hp=Math.min(stats.maxHp,hp+40);$('upgrade').hidden=true;state='playing';last=performance.now();spawnWave();sync();lock()};container.append(button)}$('reroll-buffs').disabled=rerollUsed;$('reroll-status').textContent=rerollUsed?'本波免费刷新已使用':'本波可免费刷新 1 次'}
function rerollUpgrades(){if(state!=='upgrade'||rerollUsed)return;rerollUsed=true;renderBuffOptions(currentOffers.map(b=>b.id));}
function showUpgrades(){clearAwareness();edgeLook=null;state='upgrade';renderDodgeHud();renderShieldHud();clearCombatInput();document.exitPointerLock?.();$('touch').hidden=true;$('upgrade').hidden=false;$('upgrade-wave').textContent='第 '+wave+' 波已清除 · 下一波：'+(waveTypes(wave+1).includes('boss')?'首领来袭':waveTypes(wave+1).includes('mini')?'小头目来袭':'常规入侵')+' · '+waveTypes(wave+1).length+' 个目标 · '+(sectorForWave(wave+1,selectedSector).id!==battlefield.sector.id?'战区转移：'+sectorForWave(wave+1,selectedSector).name+' · 返回安全入口 · ':'')+'整备：恢复 20 生命、补充备弹、重置技能冷却';if(upgradeWave!==wave){upgradeWave=wave;rerollUsed=false}renderBuffOptions();}
$('reroll-buffs').onclick=rerollUpgrades;

let edgeLook=null,touchPos=null;
const touchHolds=new Map();
const keyboardHolds=new Set();
let mouseShooting=false;
function syncMovementKey(code){keys[code]=keyboardHolds.has(code)||[...touchHolds.keys()].some(button=>button.dataset.key===code)}
function syncShooting(){shooting=mouseShooting||touchHolds.has($('touchFire'))}
function clearCombatInput(){
 keys={};keyboardHolds.clear();mouseShooting=false;shooting=false;aiming=false;edgeLook=null;touchPos=null;
 const held=[...touchHolds];touchHolds.clear();
 for(const [button,id] of held)if(button.hasPointerCapture?.(id))button.releasePointerCapture(id);
}
function bindTouchHold(button,press,release){
 button.onpointerdown=e=>{
  if(state!=='playing'||touchHolds.has(button))return;
  e.preventDefault();touchHolds.set(button,e.pointerId);button.setPointerCapture(e.pointerId);press();
 };
 const end=e=>{if(touchHolds.get(button)!==e.pointerId)return;touchHolds.delete(button);release()};
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=end;
}
function lock(){edgeLook=null;if(matchMedia('(pointer:coarse)').matches)return;try{const result=canvas.requestPointerLock?.();result?.catch(()=>notify('鼠标移动直接转向 · 画面边缘可持续转向',4))}catch{notify('鼠标移动直接转向',3)}}
function start(){upgradeWave=-1;rerollUsed=false;currentOffers=[];clearReload();clearDodge(dodgeState);dodgeWindow=null;clearOverdrive(overdriveState);clearAwareness();infoClock=0;radarClock=0;attackFx=[];buffSeed=(Math.random()*4294967296)>>>0;skillCD=0;bladeSwing=null;comboStage=-1;comboGap=99;report=newReport();feedback=[];hookInfo=null;$('details').hidden=true;$('run-report').hidden=true;role=selectedRole;$('control-help').textContent=roles[role].hint+' · 空格 闪避 · E 连杀超载 · F 战术终端 · Tab 强化详情';slashTime=0;hookCD=0;grapple=null;shield=0;shieldTime=0;attackCursor=0;$('touchReload').textContent=role==='blade'?'挂钩':'换弹';$('touchFire').textContent=role==='blade'?'挥砍':'开火';huntContract=null;tacticalEvent=null;state='playing';last=performance.now();stats=freshStats();aim={x:.5,y:.5};$('upgrade').hidden=true;hp=100;ammo=30;reserve=120;kills=0;wave=0;gameTime=0;reloading=0;shotCD=0;waveTimer=0;hitFlash=0;bolts=[];sparks=[];beams=[];loot=[];clearCombatInput();recoil=0;shake=0;hitMark=0;player={x:0,z:-11,yaw:0,pitch:0};$('menu').hidden=true;$('sector-card').hidden=true;$('help').hidden=true;$('overlay').hidden=true;$('hud').hidden=false;$('touch').hidden=!matchMedia('(pointer:coarse)').matches;document.body.classList.add('playing');$('connection').textContent='作战中';renderOverdriveHud();spawnWave();lock();tone(180,.4,'sine',.05,600)}
function pause(dead=false){edgeLook=null;if(state!=='playing')return;$('run-report').hidden=!dead;if(dead){renderReport();clearOverdrive(overdriveState);clearDodge(dodgeState)}state=dead?'dead':'paused';renderDodgeHud();renderShieldHud();renderOverdriveHud();clearCombatInput();document.exitPointerLock?.();$('overlay').hidden=false;$('overlay-title').textContent=dead?'信号丢失':'作战暂停';$('overlay-info').textContent=dead?`坚持 ${Math.floor(gameTime)} 秒 · 击杀 ${kills} · 抵达第 ${wave} 波`:'作战暂停。相位闪避规避命中后，3 秒内下一次主攻击伤害 +50%；Q 不消耗反击。';$('resume').hidden=dead;$('touch').hidden=true}
function resume(){if(state!=='paused')return;state='playing';last=performance.now();renderDodgeHud();renderOverdriveHud();$('overlay').hidden=true;$('touch').hidden=!matchMedia('(pointer:coarse)').matches;lock()}
function suspendRun(){clearCombatInput();if(state==='details'&&detailsReturn==='playing')detailsReturn='paused';else pause()}
function clearReload(){reloading=0;reloadDuration=0;reloadAttempted=false}
function reloadProgress(){return reloadDuration>0?Math.max(0,Math.min(1,1-reloading/reloadDuration)):0}
function finishReload(precision=false){
 ({ammo,reserve}=reload(ammo,reserve,stats.magazine));clearReload();
 if(precision)combatFeedback('reload','精准装填 · 能量匣就绪');
 tone(precision?880:550,.08,'triangle',.03,precision?1200:800);sync()
}
function doReload(){
 if(role==='blade'||state!=='playing')return;
 if(reloading>0){
  if(reloadAttempted)return;
  reloadAttempted=true;const progress=reloadProgress();
  if(progress>=.45-1e-9&&progress<=.65+1e-9)finishReload(true);else sync();
  return
 }
 if(ammo>=stats.magazine||reserve===0)return;
 reloadDuration=stats.reloadTime;reloading=reloadDuration;reloadAttempted=false;
 tone(220,.2,'triangle',.025,500);sync()
}
function renderWeaponGuidance(){
 const action=$('reload-action'),track=$('reload-timing'),label=$('reload-label');
 action.hidden=role==='blade';track.hidden=reloading<=0||role==='blade';
 $('combo-guide').hidden=role!=='blade';
 if(role==='blade'){
  const guide=comboGuidance(comboStage,comboGap);
  $('combo-current').textContent='当前 '+guide.current;$('combo-next').textContent='下一刀 '+guide.next;
  $('combo-time').textContent=guide.current==='待机'?'左键开始连斩':'衔接 '+guide.remaining.toFixed(2)+'s';
  $('combo-meter').style.transform='scaleX('+guide.ratio+')';
  label.textContent='左键 斩弹 · 右键 挂钩';return
 }
 const progress=reloadProgress(),timing=reloading>0&&!reloadAttempted&&progress>=.45-1e-9&&progress<=.65+1e-9;
 action.dataset.state=reloading>0?(reloadAttempted?'missed':timing?'window':'waiting'):'ready';
 action.disabled=state!=='playing'||(reloading>0?reloadAttempted:ammo>=stats.magazine||reserve===0);
 label.textContent=reloading>0?'能量匣充能 '+Math.round(progress*100)+'%':'SHIFT 冲刺';
 $('reload-action-label').textContent=reloading>0?(reloadAttempted?'已尝试 · 继续装填':timing?'现在按 R · 精准装填':'等待亮区 · 再按 R'):'R 换弹';
 action.setAttribute('aria-label',reloading>0?label.textContent+'，'+$('reload-action-label').textContent:'换弹，按 R 或点击');
 $('reload-cursor').style.left=(progress*100)+'%';
 track.setAttribute('aria-valuenow',String(Math.round(progress*100)));
 $('touchReload').textContent=reloading>0?(reloadAttempted?'装填中':timing?'精准':'装填'):'换弹'
}
function activeSkill(){
 if(state!=='playing'||skillCD>0||shotCD>0||reloading)return;
 if(role==='rifle'&&ammo<4){notify('过载射击需要 4 发弹药',1.2);return}
 if(role==='rifle')ammo-=4;
 const skill=skillProfile(stats,role);skillCD=skill.cooldown;shotCD=Math.max(stats.interval,.25);report.skills++;
 const hit=new Set(),coreHit=new Set();
 if(role==='blade'){
  const ray=aimRay(.5,.5,W,H,H*.85,player.yaw,player.pitch),eye=1.7+Math.sin(walk)*.035;
  const core=worldTarget(ray,eye,new Set(),22)?.target,coreDistance=core?(core.x-player.x)*ray.dx+(core.z-player.z)*ray.dz:Infinity;
  if(core&&coreDistance<=22&&weakpointHit(player.x,player.z,ray.dx,ray.dz,ray.slope,core,eye)){hit.add(core);coreHit.add(core);strikeAlongRay(core,skill.damage,ray,eye)}
 }
 for(const offset of (role==='blade'?[-.16,0,.16]:[0])){
  const ray=aimRay(.5,.5,W,H,H*.85,player.yaw+offset,player.pitch),eye=1.7+Math.sin(walk)*.035,range=role==='blade'?22:LASER_RANGE;
  let distance=Math.min(range,...covers.map(b=>rayBox(player.x,player.z,ray.dx,ray.dz,b,ray.slope,eye)));
  for(let i=0;i<(role==='blade'?1:stats.pierce+2);i++){
   if(role==='blade'&&offset===0&&coreHit.size)break;
   const selection=worldTarget(ray,eye,hit,range),e=selection?.target;if(!e)break;
   const d=selection.distance;if(d>distance)break;hit.add(e);if(e.type==='capacitor'){triggerCapacitor(e);distance=d;break}strikeAlongRay(e,skill.damage,ray,eye)
  }
  beams.push({a:[player.x,eye,player.z],b:[player.x+ray.dx*distance,eye+ray.slope*distance,player.z+ray.dz*distance],life:.3,kind:role==='blade'?'blade':'overload',color:role==='blade'?'#8affdf':'#ffcb79',width:6})
 }
 if(role==='blade'){slashTime=.24;parry()}recoil=1;tone(240,.25,'sawtooth',.05,900);combatFeedback('skill',role==='blade'?'刃波释放':'过载射击');sync()
}
$('dodge-button').onclick=activateDodge;$('skill-button').onclick=activeSkill;$('overdrive-button').onclick=activateOverdriveAction;$('tactical-button').onclick=interactTactical;
function fire(){if(role==='blade'){slash();return}if(state!=='playing'||reloading||shotCD>0)return;if(ammo===0){doReload();if(reserve===0){notify('能量耗尽 · 尝试冲过这一波',1);shotCD=.4}return}ammo--;const counter=consumePrimaryCounter();shotCD=stats.interval*overdriveIntervalScale(overdriveState);recoil=1;shake=1.4;tone(880,.12,'sawtooth',.035,90);const {dx,dz,slope}=aimRay(.5,.5,W,H,H*(aiming?1.15:.85),player.yaw,player.pitch),eye=1.7+Math.sin(walk)*.035;let distance=Math.min(LASER_RANGE,...covers.map(b=>rayBox(player.x,player.z,dx,dz,b,slope,eye)));const hit=new Set();for(let i=0;i<=stats.pierce;i++){const selection=worldTarget({dx,dz,slope},eye,hit),e=selection?.target;if(!e)break;hit.add(e);distance=selection.distance;if(e.type==='capacitor'){triggerCapacitor(e);break}strikeAlongRay(e,stats.damage*counter,{dx,dz,slope},eye);tone(480,.06,'triangle',.03,180)}beams.push({a:[player.x+Math.cos(player.yaw)*.28,1.35,player.z-Math.sin(player.yaw)*.28],b:[player.x+dx*distance,eye+slope*distance,player.z+dz*distance],life:.09,color:counter>1?'#ffd48a':undefined});sync()}

$('start').onclick=start;$('restart').onclick=start;$('resume').onclick=resume;$('pauseButton').onclick=()=>pause();$('home').onclick=()=>{clearReload();clearDodge(dodgeState);dodgeWindow=null;clearAwareness();state='menu';renderDodgeHud();$('overlay').hidden=true;$('hud').hidden=true;$('menu').hidden=false;$('sector-card').hidden=false;$('help').hidden=false;$('touch').hidden=true;$('upgrade').hidden=true;$('details').hidden=true;$('run-report').hidden=true;document.body.classList.remove('playing');$('connection').textContent='系统就绪';clearOverdrive(overdriveState);renderOverdriveHud();huntContract=null;tacticalEvent=null;sectorEvent=null;capacitors=[];enemies=[];bolts=[];loot=[];impacts=[];attackFx=[];sparks=[];beams=[];riftWarnings=[];setRiftWarning('');riftTimer=0;clearCombatInput();selectSector(sectors[selectedSector].id)};$('sound').onclick=()=>{sound=!sound;$('sound').textContent='声音 '+(sound?'ON':'OFF')};
addEventListener('keydown',e=>{
if(e.code==='Tab'&&(state==='menu'||state==='paused'))return;
if(e.code!=='Escape'&&(e.target?.matches?.('input,select,textarea')||(e.target?.matches?.('button')&&['Space','Enter'].includes(e.code))))return;
if(['KeyW','KeyA','KeyS','KeyD','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Tab'){e.preventDefault();if(e.repeat)return;if(state==='details')closeDetails();else openDetails();return}if(e.code==='Escape'){if(e.repeat)return;if(state==='details'){closeDetails();return}if(state==='playing')pause();else resume();return}if(state==='upgrade'&&['Digit1','Digit2','Digit3'].includes(e.code)){$('buff-options').children[Number(e.code.slice(-1))-1]?.click();return}if(e.code==='Space'&&!e.repeat)activateDodge();if(e.code==='KeyQ'&&!e.repeat)activeSkill();if(e.code==='KeyE'&&!e.repeat)activateOverdriveAction();if(e.code==='KeyF'&&!e.repeat)interactTactical();if(e.code==='KeyR'&&!e.repeat)doReload();if(state==='playing'){keyboardHolds.add(e.code);syncMovementKey(e.code)}});addEventListener('keyup',e=>{keyboardHolds.delete(e.code);syncMovementKey(e.code)});addEventListener('blur',suspendRun);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendRun()});document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&state==='playing'&&!matchMedia('(pointer:coarse)').matches)pause()});
canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('mousedown',e=>{if(state!=='playing')return;if(!document.pointerLockElement&&e.button===0)lock();if(e.button===0){mouseShooting=true;syncShooting();fire()}if(e.button===2){if(role==='blade')launchHook();else aiming=true}});addEventListener('mouseup',e=>{if(e.button===0){mouseShooting=false;syncShooting()}if(e.button===2)aiming=false});addEventListener('mousemove',e=>{if(state!=='playing')return;if(!document.pointerLockElement&&e.target&&e.target!==canvas){edgeLook=null;return}if(!document.pointerLockElement&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY))edgeLook={x:e.clientX,y:e.clientY};else edgeLook=null;player.yaw+=e.movementX*.0024*lookSensitivity;player.pitch=Math.max(-.8,Math.min(.8,player.pitch-e.movementY*.002*lookSensitivity));aim={x:.5,y:.5}});
canvas.addEventListener('mouseleave',()=>{mouseShooting=false;syncShooting();aiming=false;edgeLook=null});document.addEventListener('pointerlockerror',()=>{if(state==='playing')notify('边缘转向已启用：将鼠标停在画面边缘可持续转向 · 点击战场重试鼠标锁定',5)});
canvas.addEventListener('touchstart',e=>{
 if(state!=='playing'||touchPos)return;
 const t=e.changedTouches[0];if(t)touchPos={id:t.identifier,x:t.clientX,y:t.clientY};
},{passive:true});
canvas.addEventListener('touchmove',e=>{
 if(!touchPos||state!=='playing')return;
 const t=[...e.changedTouches].find(t=>t.identifier===touchPos.id);if(!t)return;
 player.yaw+=(t.clientX-touchPos.x)*.006*lookSensitivity;
 player.pitch=Math.max(-.8,Math.min(.8,player.pitch-(t.clientY-touchPos.y)*.004*lookSensitivity));
 touchPos.x=t.clientX;touchPos.y=t.clientY;e.preventDefault();
},{passive:false});
function releaseLookTouch(e){if(touchPos&&[...e.changedTouches].some(t=>t.identifier===touchPos.id))touchPos=null}
canvas.addEventListener('touchend',releaseLookTouch);canvas.addEventListener('touchcancel',releaseLookTouch);
document.querySelectorAll('[data-key]').forEach(b=>bindTouchHold(b,()=>syncMovementKey(b.dataset.key),()=>syncMovementKey(b.dataset.key)));
$('reload-action').onclick=doReload;$('touchReload').onclick=()=>role==='blade'?launchHook():doReload();
bindTouchHold($('touchFire'),()=>{syncShooting();fire()},syncShooting);
// Stop at combat event boundaries so releases, contacts, timers and pulses agree
// even when a frame contains several of them. New projectiles start at release time.
function lookStep(dt){
 const next={...player};
 if(edgeLook&&!document.pointerLockElement){
  const edge=(v,size)=>v<48?-Math.min(1,(48-v)/48):v>size-48?Math.min(1,(v-size+48)/48):0;
  next.yaw+=edge(edgeLook.x,W)*dt*1.8*lookSensitivity;
  next.pitch=Math.max(-.8,Math.min(.8,next.pitch-edge(edgeLook.y,H)*dt*1.3*lookSensitivity));
 }
 return next;
}
function chargeStep(enemy,playerTo,dt,playerFrom=playerTo){
 const pull=pullFromSectorEvent(sectorEvent,enemy,dt,covers);
 return advanceCharge(enemy,playerTo,dt,covers,playerFrom,{x:pull.x-enemy.x,z:pull.z-enemy.z});
}
function nextCombatStep(dt){
 let step=dt;
 const boundary=seconds=>{if(Number.isFinite(seconds))step=Math.min(step,Math.max(1e-8,seconds))};
 const previewMovement=()=>{
  while(true){
   const motion=playerMovement(lookStep(step),keys,stats.speed,sectorEvent,covers,dodgeState,grapple,step);
   const contact=Math.min(motion.wasDodging?motion.phaseTime:Infinity,motion.walkTime);
   if(contact>=step||step<=1e-8)return motion;
   boundary(contact);
  }
 };
 if(shooting&&shotCD>0)boundary(shotCD);
 if(shooting&&reloading>0)boundary(reloading);
 if(dodgeState.remaining>0)boundary(dodgeState.remaining);
 if(role==='blade'&&slashTime>0)boundary(slashTime);
 // Attraction curves both paths; resolve its short active phase more finely.
 if(sectorEvent?.kind==='pull'&&sectorEvent.phase==='active')boundary(1/240);
 for(const tank of capacitors)if(tank.status==='arming')boundary(tank.remaining);if(sectorEvent)boundary(sectorEvent.remaining);
 for(const warning of riftWarnings)boundary(warning.remaining);
 previewMovement();
 for(const e of enemies){
  if(e.hp<=0)continue;
  if(e.attack)boundary(e.attack.remaining);
  if(e.dash){
   boundary(e.dash.remaining);
   if(!e.dash.hit){
    const motion=previewMovement(),charge=chargeStep(e,motion.player,step,player);
    if(charge.hit)boundary(charge.contactTime);
   }
  }
 }
 if(tacticalEvent&&['available','charging'].includes(tacticalEvent.status)){
  boundary(tacticalEvent.remaining);
  const motion=previewMovement(),result=advanceTacticalEvent({...tacticalEvent},motion.player,step,player);
  if(result.completed)boundary(result.completedAt);
 }
 for(const item of loot){
  if(item.life<=0)continue;
  boundary(item.life);const motion=previewMovement(),duration=step;
  boundary(lootContact(item,player,motion.player)*duration);
 }
 for(const b of bolts){
  if(b.life<=0)continue;
  if(b.delay>0){boundary(b.delay);continue}
  boundary(b.life);
  const motion=previewMovement(),duration=step;
  const velocity=b.homing&&b.life>4?steerRocket(b,motion.player,step):b,speed=Math.hypot(velocity.vx,velocity.vz);
  boundary(sweepMovingCircle(b.x,b.z,b.x+velocity.vx*duration,b.z+velocity.vz*duration,player,motion.player)*duration);
  if(role==='blade'&&slashTime>0)boundary(sweepSlash(player,motion.player,b,{x:b.x+velocity.vx*duration,z:b.z+velocity.vz*duration},covers,stats.slashRange)*duration);
  if(speed>0){
   for(const cover of covers)boundary(rayBox(b.x,b.z,velocity.vx/speed,velocity.vz/speed,cover)/speed);
  }
 }
 return step;
}
function update(dt){
 if(state!=='playing'){updateStep(dt);return}
 let remaining=Math.max(0,dt);
 do{
  const step=nextCombatStep(remaining);
  updateStep(step);updateCapacitors(step);if(state==='playing')updateSectorEvent(step);
  if(state==='playing'&&shooting)fire();
  if(state==='playing'&&enemies.length&&enemies.every(e=>e.hp<=0))showUpgrades();
  remaining=Math.max(0,remaining-step);
 }while(remaining>1e-9&&state==='playing');
}
function updateStep(dt){if(state!=='playing'&&state!=='menu')return;time+=dt;recoil=Math.max(0,recoil-dt*7);hitFlash=Math.max(0,hitFlash-dt*2);hitMark=Math.max(0,hitMark-dt);shake=Math.max(0,shake-dt*10);if(state!=='playing')return;const playerFrom={...player},parryDuration=role==='blade'?Math.min(slashTime,dt):0;Object.assign(player,lookStep(dt));advanceOverdrive(overdriveState,dt);gameTime+=dt;advanceHuntTimer(dt);if(damageCue)damageCue.life=Math.max(0,damageCue.life-dt);for(const f of attackFx)f.life-=dt;attackFx=attackFx.filter(f=>f.life>0);skillCD=Math.max(0,skillCD-dt);comboGap+=dt;if(role==='blade')renderWeaponGuidance();if(bladeSwing)bladeSwing.elapsed+=dt;for(const f of feedback)f.life-=dt;feedback=feedback.filter(f=>f.life>0);report.peakBolts=Math.max(report.peakBolts,bolts.filter(b=>b.life>0).length);if(stats.regen>0)hp=Math.min(stats.maxHp,hp+stats.regen*dt);if(shieldTime>0){shieldTime-=dt;if(shieldTime<=0){shield=0;sync()}}if(role==='blade'){hookCD=Math.max(0,hookCD-dt);slashTime=Math.max(0,slashTime-dt)}shotCD=Math.max(0,shotCD-dt);if(noteTime>0){noteTime-=dt;if(noteTime<=0)$('notification').textContent=''}if(reloading>0){reloading=Math.max(0,reloading-dt);if(reloading===0)finishReload();else renderWeaponGuidance()}const motion=playerMovement(player,keys,stats.speed,sectorEvent,covers,dodgeState,grapple,dt);Object.assign(player,motion.player);Object.assign(dodgeState,motion.dodge);grapple=motion.grapple;dodgeWindow=motion.wasDodging?{from:gameTime-dt,until:gameTime-dt+motion.phaseTime}:null;walk+=motion.walk;renderDodgeEffect();collectLoot(dt,playerFrom);updateTactical(dt,playerFrom);if(riftWarnings.length){const step=advanceRiftWarnings(riftWarnings,dt);riftWarnings=step.active;const warning=riftWarnings[0];if(warning){const inside=Math.hypot(player.x-warning.target.x,player.z-warning.target.z)<=warning.radius;setRiftWarning(inside?'裂隙警报 · 立即离开紫色落点':'已离开裂隙落点 · 爆炸即将发生')}else setRiftWarning('');for(const warning of step.detonated){const targets=riftBlastTargets(warning,player,enemies);impacts.push({x:warning.target.x,z:warning.target.z,radius:warning.radius,life:.45,color:warning.color});for(const e of targets.enemies)strikeEnemy(e,warning.enemyDamage,true,false);if(targets.playerHit)takeDamage(warning.playerDamage,'裂隙爆炸',warning.target,gameTime+warning.remaining)}}else if(isRiftAlertWave(wave)){riftTimer-=dt;if(riftTimer<=0){riftWarnings=[createRiftWarning(player)];riftTimer=10;setRiftWarning('裂隙警报 · 立即离开紫色落点');tone(330,.18,'triangle',.025,880)}}if(state!=='playing')return;
const releasedBolts=[];let activeWarnings=countActiveThreatWarnings(enemies,sectorEvent,riftWarnings,dt);for(const e of enemies){e.flash=Math.max(0,e.flash-dt);if(e.hp<=0)continue;let dx=player.x-e.x,dz=player.z-e.z,dist=Math.hypot(dx,dz);if((dist>(e.type==='weaver'?9:3)||!hasSight(e,player,covers))&&!e.attack&&!e.dash){const v=(e.speed+wave*.04)*sectorEventMoveScale(sectorEvent,e,covers)*dt,target=chase(e,player),tx=target.x-e.x,tz=target.z-e.z,d=Math.hypot(tx,tz)||1,step=Math.min(v,d),strafe=e.type==='drone'&&!e.route?Math.sin(time*1.7+e.phase)*.7:0,nx=e.x+(tx/d+tz/d*strafe)*step,nz=e.z+(tz/d-tx/d*strafe)*step;if(!blocked(nx,nz,covers,.65)){e.x=nx;e.z=nz}}if(!e.dash&&sectorEvent?.kind==='pull'&&sectorEvent.phase==='active'){const pull=pullFromSectorEvent(sectorEvent,e,dt,covers);e.x=pull.x;e.z=pull.z;dx=player.x-e.x;dz=player.z-e.z;dist=Math.hypot(dx,dz)}if(e.dash){const dash=e.dash,step=chargeStep(e,player,dt,playerFrom);if(step.hit){takeDamage(e.damage*1.5,'相位冲锋',step.contact,gameTime-dt+step.contactTime);dash.hit=true}e.x=step.x;e.z=step.z;dash.remaining=Math.max(0,dash.remaining-dt);if(step.done)e.dash=null;if(state!=='playing')break;continue}
if(e.attack){const attack=e.attack;attack.remaining-=dt;if(attack.remaining<=1e-9){releasedBolts.push(...releaseAttack(e,attack));if(attack.kind==='dash'){const d=Math.hypot(attack.target.x-e.x,attack.target.z-e.z)||1;e.dash={dx:(attack.target.x-e.x)/d,dz:(attack.target.z-e.z)/d,remaining:Math.min(.85,d/18+.1),hit:false}}if(attack.kind==='bombard'||attack.kind==='melee'){impacts.push({...attack.target,radius:attack.radius,life:.45,color:attack.color});if(Math.hypot(player.x-attack.target.x,player.z-attack.target.z)<attack.radius&&(attack.kind!=='melee'||hasSight(attack.target,player,covers)))takeDamage(e.damage*1.35,attack.name,e,gameTime+attack.remaining)}e.attack=null;activeWarnings--;const rage=e.type==='boss'&&e.hp<e.maxHp*.5;e.cool=Math.max(1,e.delay)*(rage?.65:1);tone(130,.12,'triangle',.012,50)}}else{e.cool-=dt}if(state!=='playing')break}
if(state==='playing'){
 const order=attackOrder(enemies,attackCursor);attackCursor=(attackCursor+1)%Math.max(1,enemies.length);
 for(const index of order){const e=enemies[index];if(e.hp<=0||e.attack||e.dash)continue;const dist=Math.hypot(player.x-e.x,player.z-e.z);if(e.cool<=0&&dist<50&&hasSight(e,player,covers)&&(activeWarnings<2||e.type==='mini'||e.type==='boss')){e.attack=planAttack(e,player);activeWarnings++;}}
}
for(const impact of impacts)impact.life-=dt;impacts=impacts.filter(i=>i.life>0);

for(const b of bolts){if(state!=='playing')break;if(b.life<=0)continue;if(b.delay>0){b.delay-=dt;continue}if(b.homing&&b.life>4){const v=steerRocket(b,player,dt);b.vx=v.vx;b.vz=v.vz}const nx=b.x+b.vx*dt,nz=b.z+b.vz*dt;const dist=Math.hypot(nx-b.x,nz-b.z),speed=Math.hypot(b.vx,b.vz),wall=speed>0?Math.min(Infinity,...covers.map(c=>rayBox(b.x,b.z,b.vx/speed,b.vz/speed,c)))/dist:Infinity,hit=sweepMovingCircle(b.x,b.z,nx,nz,playerFrom,player);
if(parryDuration>0){
 const active=dt>0?parryDuration/dt:1,to={...player,x:playerFrom.x+(player.x-playerFrom.x)*active,z:playerFrom.z+(player.z-playerFrom.z)*active,yaw:playerFrom.yaw+(player.yaw-playerFrom.yaw)*active,pitch:playerFrom.pitch+(player.pitch-playerFrom.pitch)*active};
 const intercept=sweepSlash(playerFrom,to,b,{x:b.x+(nx-b.x)*active,z:b.z+(nz-b.z)*active},covers,stats.slashRange)*active;
 if(intercept<=Math.min(1,hit)+1e-9&&intercept<wall){
  b.x+=(nx-b.x)*intercept;b.z+=(nz-b.z)*intercept;
  parry([b],{...player,x:playerFrom.x+(player.x-playerFrom.x)*intercept,z:playerFrom.z+(player.z-playerFrom.z)*intercept,yaw:playerFrom.yaw+(player.yaw-playerFrom.yaw)*intercept,pitch:playerFrom.pitch+(player.pitch-playerFrom.pitch)*intercept});
  continue;
 }
}
if(Math.min(wall,hit)<=1+1e-9){const t=Math.min(1,Math.min(wall,hit));b.x+=(nx-b.x)*t;b.z+=(nz-b.z)*t;b.life=0;impactFx(b.x,b.y,b.z,b.color||'#ff709f',b.homing?1:.45);if(hit<wall){takeDamage(b.damage||12,b.source||'敌方弹丸',{x:player.x-b.vx,z:player.z-b.vz},gameTime-dt+t*dt);if(hp<=0)break}continue}b.x=nx;b.z=nz;b.life-=dt;}bolts=bolts.filter(b=>b.life>0);if(state==='playing')bolts.push(...releasedBolts);report.peakBolts=Math.max(report.peakBolts,bolts.length);for(const s of sparks){s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.vy-=9*dt;s.life-=dt}sparks=sparks.filter(s=>s.life>0);for(const b of beams)b.life-=dt;beams=beams.filter(b=>b.life>0);
}

function cameraPoint(p){let dx=p[0]-view.x,dz=p[2]-view.z,dy=p[1]-(1.7+(state==='playing'?Math.sin(walk)*.035:0)),s=Math.sin(view.yaw),c=Math.cos(view.yaw),x=dx*c-dz*s,z=dx*s+dz*c,cp=Math.cos(view.pitch),sp=Math.sin(view.pitch);return[x,dy*cp-z*sp,z*cp+dy*sp]}
function screen(p){return[W/2+p[0]/p[2]*focal,H*.5-p[1]/p[2]*focal]}
function polygon(points,color,glow=false){let pts=points.map(cameraPoint),out=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],ia=a[2]>.15,ib=b[2]>.15;if(ia)out.push(a);if(ia!==ib){let t=(.15-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.15])}}if(out.length<3)return;polys.push({pts:out.map(screen),z:out.reduce((a,p)=>a+p[2],0)/out.length,color,glow})}
function line(a,b,color,width=1,glow=false){a=cameraPoint(a);b=cameraPoint(b);if(a[2]<.15&&b[2]<.15)return;if(a[2]<.15||b[2]<.15){if(a[2]>b[2])[a,b]=[b,a];const t=(.15-a[2])/(b[2]-a[2]);a=a.map((v,i)=>v+(b[i]-v)*t)}lines.push({a:screen(a),b:screen(b),color,width,glow,z:(a[2]+b[2])/2})}
function box(x,y,z,w,h,d,color='#152b3c',accent=null){let a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2],up=p=>[p[0],p[1]+h,p[2]];polygon([a,b,up(b),up(a)],color);polygon([b,c,up(c),up(b)],color);polygon([c,e,up(e),up(c)],color);polygon([e,a,up(a),up(e)],color);polygon([up(a),up(b),up(c),up(e)],'#203749');if(accent){polygon([[x-w/2,y+h*.73,z-d/2-.012],[x+w/2,y+h*.73,z-d/2-.012],[x+w/2,y+h*.79,z-d/2-.012],[x-w/2,y+h*.79,z-d/2-.012]],accent,true)}}
function alien(e){drawEnemy(e,{polygon,line},time,view);if(e.hp>0&&e.type&&e.type!=='grunt'){const p=cameraPoint([e.x,2.9*(e.scale||1),e.z]);if(p[2]>.15){const v=screen(p),width=Math.min(95,400/p[2]);lines.push({a:[v[0]-width/2,v[1]],b:[v[0]-width/2+width*e.hp/e.maxHp,v[1]],color:e.type==='elite'?'#ffb95c':'#e4c7ff',width:3,z:p[2],glow:true})}}}

function sky(){drawSpaceSky(ctx,W,H,battlefield.sector,view,stars,time)}
function groundRing(x,z,r,color,width=2){for(let i=0;i<40;i++){const a=i*Math.PI/20,b=(i+1)*Math.PI/20;line([x+Math.sin(a)*r,.08,z+Math.cos(a)*r],[x+Math.sin(b)*r,.08,z+Math.cos(b)*r],color,width,true)}}
function drawAttacks(){const api={line,polygon,groundRing};for(const e of enemies)if(e.hp>0&&e.attack)drawWarning(e.attack,e,api,time);for(const warning of riftWarnings)drawWarning(warning,warning,api,time);drawSectorEvent(sectorEvent,api,time);for(const impact of impacts){drawImpact({...impact,y:.1,ground:true,total:.45},{line,groundRing});if(impact.life>.2){line([impact.x,.1,impact.z],[impact.x,12,impact.z],impact.color,10,true);line([impact.x,.1,impact.z],[impact.x,12,impact.z],'#fff0e2',3,true)}}for(const fx of attackFx)drawImpact(fx,api)}
function drawLootNodes(){for(const item of loot){const info=lootTypes[item.kind],lift=.55+Math.sin(time*3.5+item.phase)*.12;groundRing(item.x,item.z,.42,info.color,2);box(item.x,lift,item.z,.22,.28,.22,info.color);line([item.x,lift+.28,item.z],[item.x,lift+.58,item.z],info.color,2,true);line([item.x-.16,lift+.43,item.z],[item.x+.16,lift+.43,item.z],info.color,2,true)}}
function drawTacticalNode(){if(!tacticalEvent||tacticalEvent.status==='complete'||tacticalEvent.status==='expired')return;const e=tacticalEvent,pulse=.9+Math.sin(time*4)*.12,color=e.color;groundRing(e.x,e.z,e.radius,color,2);groundRing(e.x,e.z,.72*pulse,color,1);box(e.x,.55,e.z,.42,.5,.42,color);line([e.x,.55,e.z],[e.x,1.55,e.z],color,3,true);line([e.x-.28,1.15,e.z],[e.x+.28,1.15,e.z],color,2,true);if(e.status==='charging'){groundRing(e.x,e.z,.72*Math.min(1,e.progress/e.channel), '#f6ffbd',3)}}

function scene(){polys=[];lines=[];drawArena(battlefield,{box,line,polygon},time);
for(const b of covers)drawSceneCover(b,{polygon,line,box},battlefield.sector);drawTacticalNode();for(const t of capacitors)drawCapacitor(t,{box,line,groundRing},time);
drawLootNodes();for(const e of enemies)alien(e);drawRefractionLinks(enemies,covers,{line},time,view);
drawAttacks();if(role==='blade'&&hookInfo?.state==='ready'){const a=hookInfo.target.anchor;groundRing(a[0],a[2],.45,'#b1ffb0',3);box(a[0],a[1],a[2],.12,.12,.12,'#c8ffd0')}if(grapple)line([player.x,1.2,player.z],grapple.anchor,'#8dffe4',3,true);for(const b of bolts)drawProjectile(b,{polygon,line},time);for(const b of beams)drawBeam(b,{polygon,line});for(const s of sparks){const p=cameraPoint([s.x,s.y,s.z]);if(p[2]>.15){const v=screen(p);lines.push({a:v,b:[v[0]+2,v[1]+2],color:s.color,width:3,z:p[2],glow:true})}}
const all=[...polys.map(p=>({...p,type:0})),...lines.map(p=>({...p,type:1}))].sort((a,b)=>b.z-a.z);for(const p of all){ctx.globalAlpha=Math.max(.25,1-p.z/190);if(p.glow){ctx.shadowColor=p.color;ctx.shadowBlur=7}if(p.type===0){ctx.beginPath();p.pts.forEach((v,i)=>i?ctx.lineTo(...v):ctx.moveTo(...v));ctx.closePath();ctx.fillStyle=p.color;ctx.fill()}else{ctx.strokeStyle=p.color;ctx.lineWidth=p.width;ctx.beginPath();ctx.moveTo(...p.a);ctx.lineTo(...p.b);ctx.stroke()}ctx.shadowBlur=0}ctx.globalAlpha=1}
function path(points,fill,stroke=null){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}}
function bladeWeapon(){const pose=swingPose(bladeSwing),scale=Math.min(W/1000,H/700),c=Math.cos(pose.angle),sn=Math.sin(pose.angle),tipX=pose.tx*W,tipY=pose.ty*H;const wristX=tipX-(-108*c+366*sn)*scale,wristY=tipY-(-108*sn-366*c)*scale;const trail=swingTrail(bladeSwing);if(trail.length>1){ctx.save();ctx.beginPath();trail.forEach((p,i)=>i?ctx.lineTo(p.tx*W,p.ty*H):ctx.moveTo(p.tx*W,p.ty*H));for(let i=trail.length-1;i>=0;i--){const p=trail[i];ctx.lineTo((p.tx*.8+.5*.2)*W,(p.ty*.8+.5*.2)*H)}ctx.closePath();ctx.fillStyle='#6dffdb28';ctx.fill();ctx.lineCap='round';for(let i=1;i<trail.length;i++){ctx.globalAlpha=i/trail.length*.6;ctx.strokeStyle='#72ffe0';ctx.shadowColor='#4fffd0';ctx.shadowBlur=20;ctx.lineWidth=3+i*1.7;ctx.beginPath();ctx.moveTo(trail[i-1].tx*W,trail[i-1].ty*H);ctx.lineTo(trail[i].tx*W,trail[i].ty*H);ctx.stroke()}ctx.restore()}
ctx.save();ctx.translate(wristX,wristY);ctx.scale(scale,scale);ctx.rotate(pose.angle);path([[-6,115],[-32,40],[-12,8],[18,4],[46,87]],'#203f50','#6faaa9');path([[-23,49],[-4,43],[5,62],[-17,69]],'#71ffe0');path([[10,100],[-14,10],[12,-5],[47,85]],'#253b50','#6a8c9b');path([[-22,10],[-30,-20],[20,-35],[38,-8]],'#172c3d','#86c4c7');ctx.shadowBlur=22;ctx.shadowColor='#6dffe4';path([[-10,-22],[-105,-315],[-108,-366],[-72,-321],[12,-29]],'#a2ffed','#e9fff8');ctx.shadowBlur=0;path([[-8,-25],[-96,-310],[-82,-313],[12,-29]],'#27becc');ctx.restore()}

function weapon(){if(role==='blade'){bladeWeapon();return}ctx.save();const sc=Math.min(W/1100,H/700),reloadMove=reloading>0?Math.sin(reloadProgress()*Math.PI)*180:0;ctx.translate(W*(aiming?.54:.69)+Math.sin(walk)*3,H+reloadMove+recoil*20);ctx.scale(sc,sc);ctx.rotate(reloading>0?.15:0);path([[40,30],[0,-135],[60,-170],[133,-92],[186,30]],'#18283b','#526675');path([[35,-92],[69,-109],[146,-18],[170,30],[87,30]],'#273646');path([[35,-95],[70,-110],[87,-85],[55,-64]],'#3c5266');path([[-80,-78],[-100,-142],[-50,-195],[145,-165],[245,-60],[199,25],[92,25],[47,-48]],'#0c1726','#5d798d');path([[-100,-142],[-50,-195],[145,-165],[178,-130],[17,-148],[-36,-103]],'#2a4355','#6f8e9c');path([[-50,-195],[-60,-223],[-30,-238],[137,-202],[151,-164]],'#152e40','#718b95');path([[-60,-223],[-30,-238],[137,-202],[117,-188]],'#345467');path([[-65,-216],[-127,-253],[-119,-278],[-80,-291],[13,-237],[-28,-216]],'#112a3c','#6b94a3');path([[-127,-253],[-119,-278],[-80,-291],[-86,-262]],'#2f4b5e');path([[-119,-278],[-80,-291],[-85,-272],[-112,-263]],'#09222b','#77ffdf');ctx.shadowBlur=15;ctx.shadowColor='#80ffdf';path([[-110,-274],[-87,-281],[-90,-274],[-109,-267]],'#afffea');path([[-24,-170],[105,-143],[111,-134],[-23,-159]],'#81ffe3');ctx.shadowBlur=0;path([[78,-200],[79,-244],[105,-253],[132,-230],[131,-186]],'#132c39','#5d8c96');path([[86,-239],[105,-245],[122,-229],[121,-216],[88,-223]],'#163e48','#80ffdf');path([[29,-124],[104,-107],[99,-71],[24,-88]],'#05141f','#446777');ctx.save();ctx.translate(39,-101);ctx.rotate(.22);ctx.fillStyle='#8fffe7';ctx.font='18px Consolas';ctx.fillText(String(ammo).padStart(2,'0'),0,0);ctx.font='7px Consolas';ctx.fillText('LX—30',0,13);ctx.restore();for(let i=0;i<5;i++)path([[134+i*9,-117+i*4],[138+i*9,-114+i*4],[145+i*9,-93+i*4],[141+i*9,-96+i*4]],'#4a6677');if(recoil>.6){ctx.shadowColor='#91ffe9';ctx.shadowBlur=30;path([[-115,-274],[-158,-309],[-118,-295],[-126,-338],[-99,-294],[-68,-310],[-90,-274]],'#d9fff4');ctx.shadowBlur=0}ctx.restore()}
function drawRadar(){drawBattleRadar(radar,{player,battlefield,enemies,capacitors,tacticalEvent,huntContract})}

// Keep render cadence independent from small, bounded simulation steps.
function advanceFrame(dt){
 if(state!=='playing'){update(dt);return}
 let remaining=dt;
 do{
  const step=Math.min(remaining,1/60);
  update(step);remaining=Math.max(0,remaining-step);
 }while(remaining>1e-9&&state==='playing');
}
let last=performance.now();function frame(now){if(state==='playing'){report.frames++;report.frameTotal+=Math.min(now-last,250)}const dt=Math.max(0,Math.min((now-last)/1000,.1));last=now;advanceFrame(dt);view=state==='menu'?{x:-4,z:-12,yaw:.15+Math.sin(time*.08)*.06,pitch:.08}:player;focal=H*(aiming?1.15:.85);ctx.save();if(shake){const sx=(rand()-.5)*shake,sy=(rand()-.5)*shake;if(screenShake>0)ctx.translate(sx*screenShake,sy*screenShake)}sky();if(state==='menu'&&!enemies.length)enemies=[{x:4,z:13,hp:60,phase:0,flash:0},{x:12,z:21,hp:60,phase:2,flash:0},{x:-1,z:30,hp:60,phase:3,flash:0}].filter(e=>!blocked(e.x,e.z,covers,.7));scene();if(state!=='menu')weapon();ctx.restore();if(hitFlash){ctx.fillStyle=`rgba(245,32,91,${hitFlash*.32})`;ctx.fillRect(0,0,W,H)}$('hitmarker').style.opacity=hitMark>0?1:0;if(state==='playing'){infoClock+=dt;radarClock+=dt;if(infoClock>=.05){renderCombatInfo();infoClock=0}if(radarClock>=.1){drawRadar();radarClock=0}}requestAnimationFrame(frame)}requestAnimationFrame(frame);

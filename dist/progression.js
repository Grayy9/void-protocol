export const buffs=[{id:'damage',name:'超载光束',desc:'激光伤害 +10',icon:'01'},{id:'rate',name:'脉冲加速',desc:'射击间隔缩短 12%（最低 0.05 秒）',icon:'02'},{id:'health',name:'生命扩容',desc:'最大生命 +25，立即恢复 40',icon:'03'},{id:'speed',name:'相位步伐',desc:'移动速度 +12%',icon:'04'},{id:'reload',name:'快充回路',desc:'换弹时间缩短 15%（最低 0.4 秒）',icon:'05'},{id:'armor',name:'纳米装甲',desc:'减伤 +10%（最高 60%）',icon:'06'}];
buffs.push(
{id:'regen',name:'自愈纳米群',short:'自愈',desc:'每秒恢复 1 点生命',category:'续航',max:5},
{id:'killheal',name:'战场收割',short:'收割',desc:'每次击杀恢复 3 点生命',category:'续航',max:5},
{id:'dodge',name:'量子闪避',short:'闪避',desc:'8% 概率免疫一次伤害，最高 40%',category:'防御',max:5},
{id:'crit',name:'弱点解析',short:'暴击',desc:'暴击率 +10%，暴击造成双倍伤害，最高 60%',category:'火力',max:6},
{id:'leech',name:'能量虹吸',short:'虹吸',desc:'命中回复实际伤害的 3%，最高 18%',category:'续航',max:6},
{id:'pierce',name:'贯穿棱镜',short:'穿透',desc:'激光额外穿透 1 个敌人，最多额外 3 个',category:'步枪专属',role:'rifle',max:3},
{id:'execute',name:'终结协议',short:'斩杀',desc:'对生命低于 30% 的敌人额外造成 20% 伤害',category:'步枪专属',role:'rifle',max:3},
{id:'chain',name:'电弧跃迁',short:'电弧',desc:'命中向 4 米内另一敌人传导 20% 基础伤害',category:'步枪专属',role:'rifle',max:3},
{id:'reach',name:'延展光刃',short:'长刃',desc:'挥砍及斩弹距离 +0.7 米',category:'相位刃专属',role:'blade',max:3},
{id:'parryheal',name:'碎光回流',short:'回流',desc:'每斩除一枚弹丸恢复 0.7 点生命',category:'相位刃专属',role:'blade',max:5},
{id:'hookrange',name:'长索模块',short:'长索',desc:'挂钩射程 +6 米',category:'相位刃专属',role:'blade',max:3},
{id:'hookshield',name:'牵引屏障',short:'屏障',desc:'发射挂钩获得 20 点护盾，持续 4 秒',category:'相位刃专属',role:'blade',max:3},
{id:'skillpower',name:'技能增幅器',short:'增幅',desc:'Q 主动技能伤害 +20% 基础值，可叠加至 +100%',category:'技能',max:5},
{id:'skillcooldown',name:'技能快充',short:'快充',desc:'Q 主动技能冷却缩短 12%',category:'技能',max:5},
{id:'magazine',name:'扩容能量匣',short:'扩容',desc:'步枪弹匣容量 +6 发，整备时从备弹补充',category:'步枪专属',role:'rifle',max:5},
{id:'parrycharge',name:'碎弹充能',short:'充能',desc:'每斩除一枚弹丸，Q 剩余冷却减少 0.2 秒',category:'相位刃专属',role:'blade',max:3});
for(let i=0;i<buffs.length;i++){buffs[i].icon=String(i+1).padStart(2,'0');buffs[i].category??='基础强化'}
export function freshStats(){return{damage:30,interval:.14,maxHp:100,speed:1,reloadTime:1.45,armor:0,regen:0,killheal:0,dodge:0,crit:0,leech:0,pierce:0,execute:0,chain:0,slashRange:4.6,parryheal:0,hookRange:30,hookshield:0,skillPower:1,skillCooldown:1,magazine:30,parrycharge:0,chosen:[]}}
export function applyBuff(s,id){const buff=buffs.find(b=>b.id===id);if(!buff||(buff.max&&s.chosen.filter(chosen=>chosen===id).length>=buff.max))return s;if(id==='damage')s.damage+=10;if(id==='rate')s.interval=Math.max(.05,s.interval*.88);if(id==='health')s.maxHp+=25;if(id==='speed')s.speed*=1.12;if(id==='reload')s.reloadTime=Math.max(.4,s.reloadTime*.85);if(id==='armor')s.armor=Math.min(.6,s.armor+.1);if(id==='regen')s.regen+=1;if(id==='killheal')s.killheal+=3;if(id==='dodge')s.dodge=Math.min(.4,s.dodge+.08);if(id==='crit')s.crit=Math.min(.6,s.crit+.1);if(id==='leech')s.leech=Math.min(.18,s.leech+.03);if(id==='pierce')s.pierce=Math.min(3,s.pierce+1);if(id==='execute')s.execute=Math.min(.6,s.execute+.2);if(id==='chain')s.chain=Math.min(.6,s.chain+.2);if(id==='reach')s.slashRange=Math.min(6.7,s.slashRange+.7);if(id==='parryheal')s.parryheal=Math.min(3.5,s.parryheal+.7);if(id==='hookrange')s.hookRange=Math.min(48,s.hookRange+6);if(id==='hookshield')s.hookshield=Math.min(60,s.hookshield+20);if(id==='skillpower')s.skillPower=Math.min(2,s.skillPower+.2);if(id==='skillcooldown')s.skillCooldown*=.88;if(id==='magazine')s.magazine=Math.min(60,s.magazine+6);if(id==='parrycharge')s.parrycharge=Math.min(.6,s.parrycharge+.2);s.chosen.push(id);return s}
export function offerBuffs(random=Math.random,role='rifle',stats=freshStats(),exclude=[]){
 const eligible=buffs.filter(b=>(!b.role||b.role===role)&&(!b.max||stats.chosen.filter(id=>id===b.id).length<b.max)&&!(b.id==='armor'&&stats.armor>=.6)&&!(b.id==='rate'&&stats.interval<=.05)&&!(b.id==='reload'&&stats.reloadTime<=.4));
 let pool=eligible.filter(b=>!exclude.includes(b.id)),out=[];
 while(out.length<3){if(!pool.length)pool=eligible.filter(b=>!out.includes(b));if(!pool.length)break;out.push(pool.splice(Math.min(pool.length-1,Math.floor(random()*pool.length)),1)[0])}
 return out;
}
export function waveTypes(wave){let out=Array.from({length:Math.min(4+wave*2,20)},(_,i)=>wave>=4&&i%5===4?'drone':wave>=2&&i%4===0?'elite':'grunt');if(wave>=6&&wave%3===0)out[out.indexOf('grunt')]='weaver';if(wave%5===0)out.push('boss');else if(wave%3===0)out.push('mini');return out}
export function enemyStats(type,wave){const base={weaver:{name:'织盾者',hp:160,scale:1.05,color:'#346d91',speed:.85,damage:10,shots:3,delay:3.8},drone:{name:'巡猎无人机',hp:95,scale:1,color:'#378a97',speed:1.5,damage:14,shots:2,delay:3.4},grunt:{name:'入侵者',hp:60,scale:1,color:'#6b3c77',speed:1,damage:12,shots:1,delay:3.2},elite:{name:'精英 · 猎杀者',hp:140,scale:1.15,color:'#b64c31',speed:1.65,damage:16,shots:2,delay:2.6},mini:{name:'小头目 · 虚空执刑官',hp:450,scale:1.65,color:'#a48127',speed:.85,damage:20,shots:3,delay:2.4},boss:{name:'首领 · 星骸吞噬者',hp:1100,scale:2.3,color:'#722f98',speed:.7,damage:25,shots:5,delay:2.7}}[type];return{...base,hp:Math.round(base.hp*(1+(wave-1)*.08)),type}}

export function buffDescription(buff,role){if(buff.id==='damage')return '武器基础伤害 +10';if(role==='blade'&&buff.id==='rate')return '挥砍间隔缩短 12%';if(role==='blade'&&buff.id==='reload')return '挂钩冷却缩短 15%';return buff.desc}
export function skillProfile(s,role){return{damage:(role==='blade'?s.damage+25:s.damage*2.5)*s.skillPower,cooldown:(role==='blade'?6:8)*s.skillCooldown}}
export function buffPreview(s,id,role){
 const next={...s,chosen:[...s.chosen]};applyBuff(next,id);
 const number=n=>Number(n.toFixed(2)).toString(),percent=n=>Math.round(n*100)+'%',seconds=n=>n.toFixed(3)+' 秒';
 const value=stats=>{
  switch(id){
   case 'damage':return['武器伤害',number(stats.damage+(role==='blade'?35:0))];
   case 'rate':return['攻击间隔',seconds(role==='blade'?.42*stats.interval/.14:stats.interval)];
   case 'health':return['最大生命',String(stats.maxHp)];
   case 'speed':return['移动速度',number(5*stats.speed)+' 米/秒'];
   case 'reload':return[role==='blade'?'挂钩冷却':'换弹时间',seconds(role==='blade'?3*stats.reloadTime/1.45:stats.reloadTime)];
   case 'armor':return['装甲减伤',percent(stats.armor)];
   case 'regen':return['每秒自愈',number(stats.regen)];
   case 'killheal':return['击杀回复',number(stats.killheal)];
   case 'dodge':return['闪避率',percent(stats.dodge)];
   case 'crit':return['暴击率',percent(stats.crit)];
   case 'leech':return['伤害吸血',percent(stats.leech)];
   case 'pierce':return['额外穿透',stats.pierce+' 个'];
   case 'execute':return['低血斩杀增伤',percent(stats.execute)];
   case 'chain':return['电弧伤害比例',percent(stats.chain)];
   case 'reach':return['挥砍/斩弹距离',number(stats.slashRange)+' 米'];
   case 'parryheal':return['每枚斩弹回复',number(stats.parryheal)];
   case 'hookrange':return['挂钩射程',stats.hookRange+' 米'];
   case 'hookshield':return['挂钩护盾',stats.hookshield+' 点'];
   case 'skillpower':return['Q 技能伤害',number(skillProfile(stats,role).damage)];
   case 'skillcooldown':return['Q 技能冷却',seconds(skillProfile(stats,role).cooldown)];
   case 'magazine':return['弹匣容量',stats.magazine+' 发'];
   case 'parrycharge':return['每枚斩弹回充',number(stats.parrycharge)+' 秒'];
  }
 };
 const before=value(s),after=value(next);return before[0]+' '+before[1]+' → '+after[1];
}

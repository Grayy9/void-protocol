import {blocked} from './combat.js';

export const sectors=[
 {id:'dock',name:'霓虹船坞',label:'NEON DOCK',accent:'#77ffe1',sky:'#102238',floor:'#122333',ground:'#0e1b2b',haze:'#46788e',planet:['#6194a5','#234a62','#071423'],description:'货运吊机与泊船灯带。错列货箱提供交叉火力和侧翼绕行路线。',route:'错列掩体 · 均衡交火'},
 {id:'reactor',name:'日冕反应堆',label:'SOLAR REACTOR',accent:'#ffb86b',sky:'#3b1b20',floor:'#382629',ground:'#211b23',haze:'#c2653e',planet:['#ffc775','#b44b27','#321b23'],description:'炽热日冕照亮冷却管阵。中央通路被反应单元截断，可沿两翼包抄。',route:'双翼通道 · 中央拦截'},
 {id:'rift',name:'虚空裂隙',label:'VOID FRACTURE',accent:'#c79bff',sky:'#23183d',floor:'#29213d',ground:'#17172b',haze:'#7356ba',planet:['#ac8bdf','#33284d','#0d1120'],description:'破碎天体与巨型跃迁环。交错隔离墙打断长射线，适合移动接敌。',route:'交错屏障 · 迂回推进'},
 {id:'ice',name:'冰晶采掘场',label:'CRYO EXTRACTION',accent:'#9deaff',sky:'#1c3d58',floor:'#304858',ground:'#213947',haze:'#79b8cf',planet:['#d1edf0','#688eaa','#243f58'],description:'冰川、晶簇与采掘钻塔。斜向采掘设备切分战场，外缘保留开阔射界。',route:'斜向掩体 · 外圈游击'},
 {id:'garden',name:'轨道温室',label:'ORBITAL GARDEN',accent:'#beef8d',sky:'#163b37',floor:'#253e35',ground:'#152d2b',haze:'#6aa780',planet:['#b3d9a0','#3e856f','#163d48'],description:'生态穹顶俯瞰绿色行星。成排培育舱形成三条通路，可借中央花床切换侧翼。',route:'三路穿行 · 花床转火'},
 {id:'ruins',name:'异星圣所',label:'ALIEN SANCTUM',accent:'#f5d090',sky:'#392e3e',floor:'#45404b',ground:'#2c2b38',haze:'#aa8173',planet:['#e8b3a0','#65485e','#241c34'],description:'日蚀下的巨碑与悬浮星仪。对称石台形成环绕战场，围绕中央祭坛争夺视线。',route:'环形侧路 · 石台对峙'}
];

export function sectorForWave(wave,start=0){
 const offset=Number.isInteger(start)&&start>=0&&start<sectors.length?start:0;
 const stage=Number.isFinite(wave)?Math.floor(Math.max(0,wave-1)/3):0;
 return sectors[(stage+offset)%sectors.length];
}
const layouts={
 dock:{covers:[[-8,3,5,3],[8,9,5,3],[-7,20,4,4],[7,31,5,3],[-15,35,3,6],[15,21,3,5]],capacitors:[[-4,5],[0,9],[3,22],[7,25],[-12,28],[-16,25]]},
 reactor:{covers:[[-10,5,4,10],[10,5,4,10],[0,18,8,4],[-12,30,5,8],[12,30,5,8],[0,40,8,3]],capacitors:[[-4,6],[4,6],[-8,19],[8,19],[-4,32],[4,32]]},
 rift:{covers:[[-9,3,7,3],[7,11,8,3],[-7,22,8,3],[8,32,8,3],[-13,39,4,5],[0,43,5,3]],capacitors:[[0,4],[1,10],[-1,22],[1,30],[-7,35],[6,42]]},
 ice:{covers:[[-12,1,4,6],[10,5,5,4],[-4,13,7,4],[10,23,4,7],[-12,29,5,5],[-2,37,8,4]],capacitors:[[-6,2],[4,9],[-10,16],[4,24],[-5,29],[6,38]]},
 garden:{covers:[[-10,5,5,8],[10,5,5,8],[-10,23,5,8],[10,23,5,8],[0,16,5,3],[0,36,5,3]],capacitors:[[-3,4],[3,8],[-4,22],[4,26],[-7,36],[7,36]]},
 ruins:{covers:[[-11,6,4,4],[11,6,4,4],[-7,21,4,4],[7,21,4,4],[0,32,8,5],[-14,38,4,6],[14,38,4,6]],capacitors:[[-5,6],[5,6],[0,18],[-1,24],[-8,33],[8,33]]}
};
export function createBattlefield(id='dock'){
 const sector=sectors.find(s=>s.id===id)||sectors[0],layout=layouts[sector.id];
 const covers=layout.covers.map(([x,z,w,d])=>({x,z,w,d}));
 const terminals=[];
 for(const x of [-16,-6,0,6,16])for(const z of [8,22,36])if(!blocked(x,z,covers,1))terminals.push([x,z]);
 return{sector,covers,capacitors:layout.capacitors.map(p=>p.slice()),terminals,entry:{x:0,z:-11,yaw:0,pitch:0}};
}

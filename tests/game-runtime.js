import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const dependencies={};
for(const match of source.matchAll(/^import .*? from '(.*?)';/gm)){
 Object.assign(dependencies,await import(new URL('../dist/'+match[1],import.meta.url)));
}
export function gameRuntime(){
 const events={},nodes={},drawing=new Proxy({},{get:(_,name)=>name==='createLinearGradient'||name==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});
 const node=()=>({style:{},hidden:false,children:[],textContent:'',setAttribute(name,value){this[name]=value},getContext:()=>drawing,addEventListener:(name,fn)=>events['canvas:'+name]=fn,replaceChildren(){this.children=[]},append(child){this.children.push(child)}});
 const document={getElementById:id=>nodes[id]??=node(),querySelectorAll:()=>[],addEventListener:(name,fn)=>events['document:'+name]=fn,createElement:node,body:{classList:{add(){},remove(){}}},exitPointerLock(){}};
 const sandbox={...dependencies,document,innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener:(name,fn)=>events[name]=fn,matchMedia:()=>({matches:false}),performance:{now:()=>0},requestAnimationFrame(){},console,Math};
 sandbox.window=sandbox;
 vm.createContext(sandbox);
 vm.runInContext(source.replace(/^import .*?;\r?\n/gm,''),sandbox);
 const run=code=>vm.runInContext(code,sandbox);
 run('start();sound=false');
 return{run,events,nodes};
}

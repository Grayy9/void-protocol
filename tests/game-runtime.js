import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
const dependencies={};
for(const match of source.matchAll(/^import .*? from '(.*?)';/gm)){
 Object.assign(dependencies,await import(new URL('../dist/'+match[1],import.meta.url)));
}
export function gameRuntime(){
 const events={},nodes={},drawing=new Proxy({},{get:(_,name)=>name==='createLinearGradient'||name==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});
 const node=()=>({style:{},hidden:false,children:[],dataset:{},textContent:'',setAttribute(name,value){this[name]=value},setPointerCapture(id){this.capturedPointer=id},getContext:()=>drawing,addEventListener:(name,fn)=>events['canvas:'+name]=fn,replaceChildren(){this.children=[]},append(child){this.children.push(child)}});
 const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const keyButtons=[...html.matchAll(/<button\b[^>]*data-key="([^"]+)"[^>]*>/g)].map(match=>{const button=node();button.dataset.key=match[1];return button});
 const document={getElementById:id=>nodes[id]??=node(),querySelectorAll:selector=>selector==='[data-key]'?keyButtons:[],addEventListener:(name,fn)=>events['document:'+name]=fn,createElement:node,body:{classList:{add(){},remove(){}}},exitPointerLock(){}};
 const sandbox={...dependencies,document,innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener:(name,fn)=>events[name]=fn,matchMedia:()=>({matches:false}),performance:{now:()=>0},requestAnimationFrame(){},console,Math};
 sandbox.window=sandbox;
 vm.createContext(sandbox);
 vm.runInContext(source.replace(/^import .*?;\r?\n/gm,''),sandbox);
 const run=code=>vm.runInContext(code,sandbox);
 run('start();sound=false');
 return{run,events,nodes,keyButtons};
}

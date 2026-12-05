import fs from 'node:fs';
import vm from 'node:vm';
import {readModuleSyntax} from '../scripts/module-graph.mjs';

const source=fs.readFileSync(new URL('../dist/game.js',import.meta.url),'utf8');
export async function loadNamedImports(source,baseURL){
 const dependencies={};
 for(const reference of readModuleSyntax(source,String(baseURL)).imports){
  const namespace=await import(new URL(reference.specifier,baseURL));
  for(const {imported,local} of reference.bindings){
   if(!Object.hasOwn(namespace,imported))throw new Error(`Missing named export ${imported} in ${reference.specifier}`);
   dependencies[local]=namespace[imported];
  }
 }
 return dependencies;
}
const dependencies=await loadNamedImports(source,new URL('../dist/game.js',import.meta.url));
export function gameRuntime(storedValues=new Map(),drawingCalls=null,{reducedMotion=false,coarse=false,AudioContext}={}){
 const events={},nodes={},canvasListenerOptions={},drawing=new Proxy({},{get:(target,name)=>Object.hasOwn(target,name)?target[name]:name==='createLinearGradient'||name==='createRadialGradient'?()=>({addColorStop(){}}):(...args)=>{drawingCalls?.push({name,args,fillStyle:target.fillStyle,strokeStyle:target.strokeStyle})}});
 const node=()=>({style:{},hidden:false,children:[],dataset:{},textContent:'',scrollTop:0,scrollLeft:0,focus(options){document.activeElement=this;this.focusOptions=options},click(){if(!this.disabled)this.onclick?.({type:'click',target:this})},setAttribute(name,value){this[name]=value},setPointerCapture(id){this.capturedPointer=id},getContext:()=>drawing,addEventListener(name,fn,options){events['canvas:'+name]=fn;canvasListenerOptions[name]=options},replaceChildren(){this.children=[]},append(child){this.children.push(child)}});
 const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const keyButtons=[...html.matchAll(/<button\b[^>]*data-key="([^"]+)"[^>]*>/g)].map(match=>{const button=node();button.dataset.key=match[1];return button});
 const document={getElementById:id=>nodes[id]??=node(),querySelectorAll:selector=>selector==='[data-key]'?keyButtons:[],addEventListener:(name,fn)=>events['document:'+name]=fn,createElement:node,body:{classList:{add(){},remove(){}}},exitPointerLock(){}};
 const localStorage={getItem:key=>storedValues.has(key)?storedValues.get(key):null,setItem:(key,value)=>storedValues.set(key,String(value))};
 const sandbox={...dependencies,document,localStorage,innerWidth:1280,innerHeight:720,devicePixelRatio:1,addEventListener:(name,fn)=>events[name]=fn,matchMedia:query=>({matches:query==='(prefers-reduced-motion: reduce)'&&reducedMotion||query==='(pointer:coarse)'&&coarse}),performance:{now:()=>0},requestAnimationFrame(){},console,Math};
 sandbox.window=sandbox;
 if(AudioContext!==undefined)sandbox.AudioContext=AudioContext;
 vm.createContext(sandbox);
 vm.runInContext(source.replace(/^import .*?;\r?\n/gm,''),sandbox);
 const run=code=>vm.runInContext(code,sandbox);
 run('start()');
 return{run,events,nodes,keyButtons,storedValues,canvasListenerOptions};
}

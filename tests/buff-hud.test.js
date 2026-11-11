import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buffStacks,roman,renderBuffHud} from '../dist/buff-hud.js';
test('same buffs share a tile and stacks use Roman numerals past five',()=>{assert.deepEqual([1,2,3,4,5,6,9,10,14].map(roman),['I','II','III','IV','V','VI','IX','X','XIV']);assert.deepEqual(buffStacks(['damage','health','damage']),[{id:'damage',count:2,label:'II'},{id:'health',count:1,label:'I'}])});
test('HUD displays stack in its badge and clears on restart',()=>{const element=()=>({children:[],setAttribute(){},append(n){this.children.push(n)},replaceChildren(){this.children=[]}}),hud=element(),buffs=[{id:'damage',name:'超载光束',desc:'伤害 +10'}];renderBuffHud(hud,Array(5).fill('damage'),buffs,element);assert.equal(hud.children.length,1);assert.equal(hud.children[0].children[1].textContent,'V');assert.equal(hud.hidden,false);renderBuffHud(hud,[],buffs,element);assert.equal(hud.children.length,0);assert.equal(hud.hidden,true)});

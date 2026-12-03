import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../dist/style.css',import.meta.url),'utf8')+fs.readFileSync(new URL('../dist/menu-entry.css',import.meta.url),'utf8');

test('deployment action stays outside the scrollable menu and has a fixed layout class',()=>{
 const menu=html.match(/<main id="menu">([\s\S]*?)<\/main>/)?.[1];
 assert.ok(menu,'deployment menu exists');
 assert.doesNotMatch(menu,/<button id="start"/);
 assert.match(html,/<\/main>\s*<button id="start" class="primary menu-start"/);
 assert.match(css,/\.menu-start\{[^}]*position:fixed/);
 assert.match(css,/body\.playing \.menu-start\{display:none\}/);
});

test('desktop menu reserves clear space above the fixed action at all height bands',()=>{
 assert.match(css,/@media\(min-width:701px\) and \(min-height:701px\)\{[^}]*body:has\(\.sector-control\) #menu\{[^}]*bottom:160px/);
 assert.match(css,/@media\(max-height:700px\)\{[^}]*body:has\(\.sector-control\) #menu\{[^}]*bottom:150px/);
 assert.match(css,/@media\(max-height:500px\) and \(min-width:701px\)\{[^}]*body:has\(\.sector-control\) #menu\{[^}]*bottom:84px/);
});

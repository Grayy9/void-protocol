import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntime} from './game-runtime.js';

for(const [screen,transition,title] of [['paused','pause()','作战暂停'],['dead','pause(true)','信号丢失']]){
 test(`${screen} entry discards both retained dialog scroll offsets`,()=>{
  const {run}=gameRuntime();
  run('$("overlay-dialog").scrollTop=61;$("overlay-dialog").scrollLeft=23');
  run(transition);
  assert.equal(run('state'),screen);
  assert.equal(run('$("overlay-dialog").scrollTop'),0);
  assert.equal(run('$("overlay-dialog").scrollLeft'),0);
 });

 test(`${screen} entry focuses the updated visible heading after resetting scroll`,()=>{
  const {run,nodes}=gameRuntime();
  run('$("pauseButton").focus();$("overlay-dialog").scrollTop=61;$("overlay-dialog").scrollLeft=23');
  const heading=run('$("overlay-title")'),focus=heading.focus;
  let atFocus;
  heading.focus=function(options){
   atFocus={title:this.textContent,overlayHidden:nodes.overlay.hidden,reportHidden:nodes['run-report'].hidden,resumeHidden:nodes.resume.hidden,touchHidden:nodes.touch.hidden,top:nodes['overlay-dialog'].scrollTop,left:nodes['overlay-dialog'].scrollLeft};
   focus.call(this,options);
  };
  run(transition);
  assert.equal(run('document.activeElement===$("overlay-title")'),true);
  assert.equal(heading.focusOptions.preventScroll,true);
  assert.deepEqual(atFocus,{title,overlayHidden:false,reportHidden:screen!=='dead',resumeHidden:screen==='dead',touchHidden:true,top:0,left:0});
 });

 test(`${screen} rejects repeated pause calls without moving the reader or focus`,()=>{
  const {run,nodes}=gameRuntime();run(transition);
  run('$("overlay-dialog").scrollTop=143;$("overlay-dialog").scrollLeft=19;$("home").focus()');
  run('pause();pause(true)');
  assert.equal(run('state'),screen);
  assert.equal(nodes['overlay-title'].textContent,title);
  assert.equal(nodes['run-report'].hidden,screen!=='dead');
  assert.equal(nodes['overlay-dialog'].scrollTop,143);
  assert.equal(nodes['overlay-dialog'].scrollLeft,19);
  assert.equal(run('document.activeElement===$("home")'),true);
 });
}

test('returning from details to pause restores the reading start and stays paused',()=>{
 const {run,nodes}=gameRuntime();run('pause();openDetails()');
 assert.equal(run('state'),'details');
 run('$("overlay-dialog").scrollTop=91;$("overlay-dialog").scrollLeft=17;$("details-close").focus();closeDetails()');
 assert.equal(run('state'),'paused');
 assert.equal(nodes.details.hidden,true);
 assert.equal(nodes.overlay.hidden,false);
 assert.equal(nodes['overlay-dialog'].scrollTop,0);
 assert.equal(nodes['overlay-dialog'].scrollLeft,0);
 assert.equal(run('document.activeElement===$("overlay-title")'),true);
 assert.equal(nodes['overlay-title'].focusOptions.preventScroll,true);
});

test('home and redeploy cannot carry a previous reading position into a new pause',()=>{
 const {run,nodes}=gameRuntime();run('pause()');
 run('$("overlay-dialog").scrollTop=61;$("overlay-dialog").scrollLeft=11');
 nodes.home.click();assert.equal(run('state'),'menu');
 nodes.start.click();assert.equal(run('state'),'playing');
 run('$("pauseButton").focus()');nodes.pauseButton.click();
 assert.equal(run('state'),'paused');
 assert.equal(nodes['overlay-dialog'].scrollTop,0);
 assert.equal(nodes['overlay-dialog'].scrollLeft,0);
 assert.equal(run('document.activeElement===$("overlay-title")'),true);
 assert.equal(nodes['overlay-title'].focusOptions.preventScroll,true);
});

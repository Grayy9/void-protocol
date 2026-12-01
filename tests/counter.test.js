import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as dodge from '../dist/dodge.js';

test('a phase counter lasts three combat seconds from its contact timestamp and expires at the boundary',()=>{
 const state=dodge.createDodge();
 assert.equal(dodge.registerDodgeEvade(state,10),true);
 assert.equal(dodge.dodgeCounterRemaining(state,10),3);
 assert.equal(dodge.dodgeCounterRemaining(state,12.5),.5);
 assert.equal(dodge.consumeDodgeCounter(state,13),1);
 assert.equal(dodge.dodgeCounterRemaining(state,13),0);
});

test('the next attack consumes one 50 percent counter and later contacts in the same dodge cannot rearm it',()=>{
 const state=dodge.createDodge();dodge.beginDodge(state,{yaw:0});
 assert.equal(dodge.registerDodgeEvade(state,1),true);
 assert.equal(dodge.consumeDodgeCounter(state,1.1),1.5);
 assert.equal(dodge.consumeDodgeCounter(state,1.1),1);
 assert.equal(dodge.registerDodgeEvade(state,1.15),false);
 assert.equal(dodge.dodgeCounterRemaining(state,1.15),0);
});

test('clearing the dodge clears counter readiness and a new maneuver can earn a fresh one',()=>{
 const state=dodge.createDodge();dodge.registerDodgeEvade(state,2);dodge.clearDodge(state);
 assert.equal(dodge.dodgeCounterRemaining(state,2),0);
 assert.equal(dodge.registerDodgeEvade(state,3),true);
 assert.equal(dodge.consumeDodgeCounter(state,4),1.5);
});

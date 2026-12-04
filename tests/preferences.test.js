import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPreferences} from '../dist/platform/preferences.js';

const sensitivityKey = 'void-protocol-look-sensitivity';
const shakeKey = 'void-protocol-screen-shake';

function setup(options) {
 const ids = [
  'look-sensitivity', 'look-sensitivity-value', 'look-sensitivity-pause', 'look-sensitivity-pause-value',
  'screen-shake', 'screen-shake-value', 'screen-shake-pause', 'screen-shake-pause-value',
 ];
 const nodes = Object.fromEntries(ids.map(id => [id, {value:'', textContent:''}]));
 const preferences = createPreferences({lookup:id => nodes[id], ...options});
 return {preferences, nodes};
}

function memoryStorage(saved = new Map()) {
 return {
  getItem:key => saved.get(key) ?? null,
  setItem:(key, value) => saved.set(key, value),
 };
}

test('preferences keep values independent across instances', () => {
 const first = setup().preferences;
 const second = setup().preferences;
 first.setLookSensitivity(1.6);
 second.setScreenShake(.3);
 assert.equal(first.lookSensitivity, 1.6);
 assert.equal(first.screenShake, 1);
 assert.equal(second.lookSensitivity, 1);
 assert.equal(second.screenShake, .3);
});

test('preferences use defaults when the storage provider throws and still accept updates', () => {
 const {preferences} = setup({storage() { throw new Error('Storage is disabled'); }});
 assert.equal(preferences.lookSensitivity, 1);
 assert.equal(preferences.screenShake, 1);
 preferences.setLookSensitivity(.8);
 preferences.setScreenShake(0);
 assert.equal(preferences.lookSensitivity, .8);
 assert.equal(preferences.screenShake, 0);
});

test('preferences fall back to defaults when storage reads throw', () => {
 const storage = () => ({getItem() { throw new Error('Storage reads are blocked'); }});
 const {preferences} = setup({storage, reducedMotion:true});
 assert.equal(preferences.lookSensitivity, 1);
 assert.equal(preferences.screenShake, 0);
});

test('preferences publish changes when storage writes throw', () => {
 const changes = [];
 const storage = () => ({
  getItem:() => null,
  setItem() { throw new Error('Storage is full'); },
 });
 const {preferences, nodes} = setup({storage, onChange:values => changes.push(values)});
 preferences.setScreenShake(.4);
 assert.equal(preferences.screenShake, .4);
 assert.equal(nodes['screen-shake-pause-value'].textContent, '40%');
 assert.deepEqual(changes, [{lookSensitivity:1, screenShake:.4}]);
});

test('settings round to one decimal place, clamp and default invalid values', () => {
 const {preferences} = setup();
 for (const [input, expectedSensitivity, expectedShake] of [
  ['.76', .8, .8], ['-1', .5, 0], ['3', 2, 1], ['invalid', 1, 1], [Infinity, 1, 1],
 ]) {
  preferences.setLookSensitivity(input);
  preferences.setScreenShake(input);
  assert.equal(preferences.lookSensitivity, expectedSensitivity);
  assert.equal(preferences.screenShake, expectedShake);
 }
});

test('reduced motion defaults shake to zero and preserves an explicit saved preference', () => {
 const storage = memoryStorage(new Map([[shakeKey, '.64']]));
 assert.equal(setup({reducedMotion:true}).preferences.screenShake, 0);
 const {preferences} = setup({storage:() => storage, reducedMotion:true});
 assert.equal(preferences.screenShake, .6);
 preferences.setScreenShake('invalid');
 assert.equal(preferences.screenShake, 0);
});

test('initializing controls from storage does not write or report a change', () => {
 const saved = new Map([[sensitivityKey, '1.57'], [shakeKey, '0']]);
 const writes = [];
 const changes = [];
 const storage = () => ({
  getItem:key => saved.get(key) ?? null,
  setItem:(key, value) => writes.push([key, value]),
 });
 const {preferences, nodes} = setup({storage, onChange:values => changes.push(values)});
 assert.equal(preferences.lookSensitivity, 1.6);
 assert.equal(preferences.screenShake, 0);
 assert.equal(nodes['look-sensitivity-value'].textContent, '1.6×');
 assert.equal(nodes['screen-shake-pause-value'].textContent, '0%');
 assert.deepEqual(writes, []);
 assert.deepEqual(changes, []);
});

test('setters can update live preferences without storing them', () => {
 const saved = new Map();
 const {preferences} = setup({storage:() => memoryStorage(saved)});
 preferences.setLookSensitivity(1.8, false);
 preferences.setScreenShake(.2, false);
 assert.equal(preferences.lookSensitivity, 1.8);
 assert.equal(preferences.screenShake, .2);
 assert.equal(saved.size, 0);
});

test('menu and pause inputs synchronize live preferences, displays and stored strings', () => {
 const saved = new Map();
 const changes = [];
 const {preferences, nodes} = setup({storage:() => memoryStorage(saved), onChange:values => changes.push(values)});
 nodes['look-sensitivity'].oninput({currentTarget:{value:'1.64'}});
 assert.equal(preferences.lookSensitivity, 1.6);
 nodes['screen-shake-pause'].value = '.34';
 nodes['screen-shake-pause'].oninput();
 assert.equal(preferences.screenShake, .3);

 for (const suffix of ['', '-pause']) {
  assert.equal(nodes[`look-sensitivity${suffix}`].value, '1.6');
  assert.equal(nodes[`look-sensitivity${suffix}-value`].value, '1.6×');
  assert.equal(nodes[`look-sensitivity${suffix}-value`].textContent, '1.6×');
  assert.equal(nodes[`screen-shake${suffix}`].value, '0.3');
  assert.equal(nodes[`screen-shake${suffix}-value`].value, '30%');
  assert.equal(nodes[`screen-shake${suffix}-value`].textContent, '30%');
 }
 assert.deepEqual(saved, new Map([[sensitivityKey, '1.6'], [shakeKey, '0.3']]));
 assert.deepEqual(changes, [{lookSensitivity:1.6, screenShake:1}, {lookSensitivity:1.6, screenShake:.3}]);
});

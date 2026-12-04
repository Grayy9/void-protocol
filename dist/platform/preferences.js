const LOOK_SENSITIVITY_KEY = 'void-protocol-look-sensitivity';
const SCREEN_SHAKE_KEY = 'void-protocol-screen-shake';

function normalize(value, min, max, fallback) {
 const number = Number(value);
 return Number.isFinite(number) ? Math.round(Math.max(min, Math.min(max, number)) * 10) / 10 : fallback;
}

function bindControls(lookup, id, setValue, format) {
 const controls = [id, `${id}-pause`].map(inputId => {
  const input = lookup(inputId);
  const output = lookup(`${inputId}-value`);
  input.oninput = event => setValue(event?.currentTarget?.value ?? input.value);
  return {input, output};
 });
 return value => {
  const inputValue = value.toFixed(1);
  const outputValue = format(value);
  for (const {input, output} of controls) {
   input.value = inputValue;
   output.value = outputValue;
   output.textContent = outputValue;
  }
 };
}

export function createPreferences({lookup, storage, reducedMotion = false, onChange = () => {}}) {
 const defaultShake = reducedMotion ? 0 : 1;
 const normalizeSensitivity = value => normalize(value, .5, 2, 1);
 const normalizeShake = value => normalize(value, 0, 1, defaultShake);
 let lookSensitivity = read(LOOK_SENSITIVITY_KEY, normalizeSensitivity);
 let screenShake = read(SCREEN_SHAKE_KEY, normalizeShake);

 function read(key, normalizeValue) {
  try {
   return normalizeValue(storage?.()?.getItem(key) ?? undefined);
  } catch {
   return normalizeValue(undefined);
  }
 }

 function save(key, value) {
  try {
   storage?.()?.setItem(key, value.toFixed(1));
  } catch {}
 }

 const renderSensitivity = bindControls(lookup, 'look-sensitivity', setLookSensitivity, value => `${value.toFixed(1)}×`);
 const renderShake = bindControls(lookup, 'screen-shake', setScreenShake, value => `${Math.round(value * 100)}%`);
 renderSensitivity(lookSensitivity);
 renderShake(screenShake);

 function setLookSensitivity(value, persist = true) {
  lookSensitivity = normalizeSensitivity(value);
  renderSensitivity(lookSensitivity);
  if (persist) save(LOOK_SENSITIVITY_KEY, lookSensitivity);
  onChange({lookSensitivity, screenShake});
 }

 function setScreenShake(value, persist = true) {
  screenShake = normalizeShake(value);
  renderShake(screenShake);
  if (persist) save(SCREEN_SHAKE_KEY, screenShake);
  onChange({lookSensitivity, screenShake});
 }

 return {
  get lookSensitivity() { return lookSensitivity; },
  get screenShake() { return screenShake; },
  setLookSensitivity,
  setScreenShake,
 };
}

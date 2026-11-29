/** Per-tab calculator continuity. Only inputs and view choices are saved.
 * Every restored answer is recomputed by the exact engine and verified again. */
import { parseInteger, MAX_FACTOR_COMPONENT, abs } from './gaussian.js';

export const SESSION_VERSION = 1;
export const INPUT_IDS = Object.freeze(['alpha-re', 'alpha-im', 'beta-re', 'beta-im']);
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const modes = new Set(['gcd', 'factor']);
const methods = new Set(['division', 'subtraction']);
const safeIndex = value => Number.isSafeInteger(value) && value >= 0 && value <= 10000 ? value : 0;

/** Validate a saved request before it can start a worker. Never restore result objects. */
export function normalizeComputation(value) {
  if (!isObject(value) || !modes.has(value.operation)) return null;
  try {
    const pair = source => {
      if (!isObject(source)) throw new TypeError('Missing Gaussian coordinates.');
      return { re: parseInteger(source.re).toString(), im: parseInteger(source.im).toString() };
    };
    const alpha = pair(value.alpha);
    if (value.operation === 'factor') {
      if ((alpha.re === '0' && alpha.im === '0') ||
          abs(BigInt(alpha.re)) > MAX_FACTOR_COMPONENT || abs(BigInt(alpha.im)) > MAX_FACTOR_COMPONENT) return null;
      return { operation: 'factor', alpha };
    }
    if (!methods.has(value.method)) return null;
    return { operation: 'gcd', method: value.method, alpha, beta: pair(value.beta) };
  } catch { return null; }
}

/** Current editable fields may differ from the last calculated input, or be incomplete. */
export function inputsMatchComputation(inputs, computation) {
  const request = normalizeComputation(computation);
  if (!request || !isObject(inputs)) return false;
  try {
    if (parseInteger(inputs['alpha-re']).toString() !== request.alpha.re ||
        parseInteger(inputs['alpha-im']).toString() !== request.alpha.im) return false;
    return request.operation === 'factor' ||
      (parseInteger(inputs['beta-re']).toString() === request.beta.re &&
       parseInteger(inputs['beta-im']).toString() === request.beta.im);
  } catch { return false; }
}

export function normalizeSession(value) {
  if (!isObject(value) || value.version !== SESSION_VERSION || !modes.has(value.mode) ||
      !methods.has(value.gcdMethod) || !isObject(value.inputs)) return null;
  const inputs = {};
  for (const key of INPUT_IDS) {
    if (typeof value.inputs[key] !== 'string' || value.inputs[key].length > 4096) return null;
    inputs[key] = value.inputs[key];
  }
  let computation = normalizeComputation(value.computation);
  if (computation && (computation.operation !== value.mode ||
      (value.mode === 'gcd' && computation.method !== value.gcdMethod))) computation = null;
  const view = isObject(value.view) ? value.view : {};
  const openStepDetails = {};
  if (isObject(view.openStepDetails)) for (const [key, flags] of Object.entries(view.openStepDetails).slice(0, 1001)) {
    if (/^(0|[1-9]\d{0,3})$/.test(key) && Array.isArray(flags))
      openStepDetails[key] = flags.slice(0, 30).map(flag => flag === true);
  }
  const resumeAnchor = typeof view.resumeAnchor === 'string' &&
    /^(?:walkthrough-step-[1-9]\d{0,4}(?:-part-[1-9]\d{0,2})?|lattice-panel)$/.test(view.resumeAnchor)
    ? view.resumeAnchor : '';
  return {
    version: SESSION_VERSION, mode: value.mode, gcdMethod: value.gcdMethod, inputs, computation,
    exampleIndex: safeIndex(value.exampleIndex),
    view: {
      selected: safeIndex(view.selected), showAll: view.showAll === true,
      latticeView: view.latticeView === 'relative' ? 'relative' : 'actual',
      latticeOpen: view.latticeOpen === true, notationOpen: view.notationOpen === true,
      conventionsOpen: view.conventionsOpen === true, exportOpen: view.exportOpen === true,
      openStepDetails, resumeAnchor
    }
  };
}

export function readCalculationSession(storage, key) {
  try {
    const text = storage?.getItem(key);
    if (typeof text !== 'string' || text.length > 100000) return null;
    return normalizeSession(JSON.parse(text));
  } catch { return null; }
}

export function saveCalculationSession(storage, key, value) {
  try {
    const session = normalizeSession(value);
    if (!storage || !session) return false;
    const text = JSON.stringify(session);
    if (text.length > 100000) return false;
    storage.setItem(key, text);
    return true;
  } catch { return false; }
}

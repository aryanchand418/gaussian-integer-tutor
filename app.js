/* Browser interface. All calculations use the unchanged exact-arithmetic engine. */
import {
  G, parseInteger, norm, eq, abs, divExact,
  checkDivision, checkBezout, reconstruct, toJSON, MAX_FACTOR_COMPONENT
} from './gaussian.js';
import { mountPractice } from './practice.js';
import { gcdTeaching } from './teaching.js';
import { setRichText, inlineMath as M, displayMath as D, texGaussian as T, texParen as P } from './math.js';
import { renderQuotientDiagram } from './teaching-ui.js';
import { buildWalkthrough, walkthroughTranscript } from './walkthrough.js';
import { renderWalkthroughStage } from './walkthrough-ui.js';
import { MAX_SUBTRACTIONS, verifySubtractionResult } from './subtraction.js';
import { buildSubtractionWalkthrough, subtractionTranscript } from './subtraction-teaching.js';
import { renderSubtractionStage } from './subtraction-ui.js';
import { INPUT_IDS, normalizeComputation, inputsMatchComputation, readCalculationSession, saveCalculationSession } from './calculation-session.js';

const $ = id => document.getElementById(id);
const state = { lastRequest: null, restoreSnapshot: null, resumeAnchor: '', mode: 'gcd', gcdMethod: 'division', worker: null, pending: null, sequence: 0, last: null, shown: 0, selected: 0, showAll: false, openStepDetails: {}, teaching: null, stages: [], printSnapshot: null };

let persistenceReady = false;
const sessionKey = `gaussian-tutor:${new URL('.', import.meta.url).pathname}:calculation:v1`;
let sessionStorageForCalculator = null;
try { sessionStorageForCalculator = window.sessionStorage; } catch { /* Storage is optional. */ }
const previousSession = readCalculationSession(sessionStorageForCalculator, sessionKey);

// EDIT EXAMPLE LABELS / COORDINATES HERE. Coordinates remain strings, not Numbers.
const examples = [
  { label: 'Course GCD: 35 + 5i and 12 − 12i', mode: 'gcd', method: 'division', a: ['35','5'], b: ['12','-12'], note: 'Midterm 2 preparation: several divisions and a final normalization.' },
  { label: 'Lecture 15 subtraction: 11 + 7i and 7 − 6i', mode: 'gcd', method: 'subtraction', a: ['11','7'], b: ['7','-6'], note: 'Lecture 15, pages 5–6: six unit subtractions. The walkthrough shows the four choices, norm decrease, and coefficient updates at each subtraction.' },
  { label: 'Compare by division: 11 + 7i and 7 − 6i', mode: 'gcd', method: 'division', a: ['11','7'], b: ['7','-6'], note: 'The same Lecture 15 inputs using division and rounding: three divisions. Both methods give the same canonical GCD; Bézout coefficients need not be unique.' },
  { label: 'Course GCD: 10 − 20i and 22 + i', mode: 'gcd', method: 'division', a: ['10','-20'], b: ['22','1'], note: `Homework 7: a GCD of ${M('2+\\mathrm{i}')}, with an exact Bézout certificate.` },
  { label: 'GCD with zero: 0 and 3 + 4i', mode: 'gcd', a: ['0','0'], b: ['3','4'], note: 'A zero input is allowed. The other input determines the GCD up to a unit.' },
  { label: 'GCD convention: 0 and 0', mode: 'gcd', a: ['0','0'], b: ['0','0'], note: `See the explicit ${M('\\gcd(0,0)=0')} convention and its certificate.` },
  { label: 'A rounding tie: 1 and 1 + i', mode: 'gcd', method: 'division', a: ['1','0'], b: ['1','1'], note: 'The first division lands at half-integer coordinates. Other valid quotients are possible.' },
  { label: 'Factor: −12 + 14i', mode: 'factor', a: ['-12','14'], note: 'Homework 7: repeated factors above 2, then factors above 5 and 17.' },
  { label: 'Factor with a unit: −9 + 2i', mode: 'factor', a: ['-9','2'], note: 'Quiz 4: the leading unit is essential to reconstruct the original number.' },
  { label: 'Factor: 5 + 14i', mode: 'factor', a: ['5','14'], note: 'Midterm 2 preparation: two Gaussian primes with different prime norms.' },
  { label: 'Prime on an axis: 3', mode: 'factor', a: ['3','0'], note: '3 is Gaussian prime although its norm is 9.' },
  { label: 'A unit: −i', mode: 'factor', a: ['0','-1'], note: 'A unit has no Gaussian prime factors. It remains as the leading unit.' },
  { label: 'Zero: no prime factorization', mode: 'factor', a: ['0','0'], note: 'Calculate to see why the zero input has no Gaussian-prime factorization.' },
  { label: 'Larger input: 999983 + 999979i', mode: 'factor', a: ['999983','999979'], note: 'A larger bounded example. Cancel is available while a calculation is running.' }
];

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) setRichText(element, text);
  if (className) element.className = className;
  return element;
}
function paragraph(parent, text, className) { const p = node('p', text, className); parent.append(p); return p; }
function currentInputs() { return Object.fromEntries(INPUT_IDS.map(id => [id, $(id).value])); }
function updateStaleWarning() {
  $('result-stale').hidden = !state.last || inputsMatchComputation(currentInputs(), state.lastRequest);
}
function rememberCalculation() {
  if (!persistenceReady || state.printSnapshot) return;
  saveStepDisclosureState();
  const restoring = state.restoreSnapshot;
  saveCalculationSession(sessionStorageForCalculator, sessionKey, {
    version: 1, mode: state.mode, gcdMethod: state.gcdMethod, inputs: currentInputs(),
    computation: state.lastRequest ?? restoring?.computation ?? state.pending,
    exampleIndex: Number($('example-select').value),
    view: restoring?.view ?? {
      selected: state.selected, showAll: state.showAll, openStepDetails: state.openStepDetails,
      latticeView: $('lattice-view').value, latticeOpen: $('lattice-disclosure').open,
      notationOpen: $('notation-guide').open,
      conventionsOpen: Boolean($('calculator-conventions')?.open),
      exportOpen: Boolean(document.querySelector('.export-panel')?.open), resumeAnchor: state.resumeAnchor
    }
  });
}
function restoreOpenPanels(view) {
  $('notation-guide').open = view.notationOpen;
  if ($('calculator-conventions')) $('calculator-conventions').open = view.conventionsOpen;
  const exportPanel = document.querySelector('.export-panel');
  if (exportPanel) exportPanel.open = view.exportOpen;
  $('lattice-view').value = view.latticeView;
  $('lattice-disclosure').open = view.latticeOpen && !$('lattice-disclosure').hidden;
  renderSelectedLattice();
}
function resumeReadingPosition() {
  if (!state.last) return;
  // The second frame runs after the general fragment navigation helper.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const target = $(state.resumeAnchor) ?? $(`walkthrough-step-${state.selected+1}`) ?? $('trace-heading');
    const focusTarget = target.matches('h3,h4,h5,h6') ? target : target.querySelector('h3,h4,h5,h6') ?? target;
    focusTarget.tabIndex = -1;
    focusTarget.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start', behavior: 'auto' });
  }));
}
function setStatus(message, busy = false) {
  $('calculation-status').textContent = message;
  $('calculation-status').classList.toggle('busy', busy);
}
function clearErrors() {
  $('calculation-error').hidden = true;
  $('calculation-error').textContent = '';
  $('division-retry').hidden = true;
  for (const id of ['alpha-re','alpha-im','beta-re','beta-im']) {
    $(id).removeAttribute('aria-invalid');
    $(`${id}-error`).textContent = '';
    $(`${id}-error`).hidden = true;
  }
}
function fieldError(id, message) {
  $(id).setAttribute('aria-invalid', 'true');
  $(`${id}-error`).textContent = message;
  $(`${id}-error`).hidden = false;
}
function showError(message, focus = true) {
  $('calculation-error').textContent = message;
  $('calculation-error').hidden = false;
  if (focus) $('calculation-error').focus();
}
function updatePreview() {
  try {
    const a = G(parseInteger($('alpha-re').value), parseInteger($('alpha-im').value));
    if (state.mode === 'gcd') {
      const b = G(parseInteger($('beta-re').value), parseInteger($('beta-im').value));
      setRichText($('input-preview'), `${M(`\\alpha = ${T(a)}`)}; ${M(`\\beta = ${T(b)}`)}`);
    } else setRichText($('input-preview'), M(`\\alpha = ${T(a)}`));
  } catch { $('input-preview').textContent = 'Enter valid integer coordinates to preview your input.'; }
}
function setBusy(busy) {
  $('calculate-button').disabled = busy;
  $('cancel-button').hidden = !busy;
  for (const id of ['alpha-re','alpha-im','beta-re','beta-im','mode-gcd','mode-factor','gcd-method','example-select','load-example']) {
    $(id).disabled = busy || (state.mode === 'factor' && id.startsWith('beta-'));
  }
}
function resetResult() {
  state.last = null;
  state.lastRequest = null;
  state.resumeAnchor = '';
  if ($('step-quick-nav')) $('step-quick-nav').hidden = true;
  state.teaching = null;
  state.stages = [];
  state.shown = 0;
  state.selected = 0;
  state.showAll = false;
  state.openStepDetails = {};
  $('trace-list').replaceChildren();
  $('result-content').hidden = true;
  $('empty-result').hidden = false;
  $('lattice-panel').hidden = true;
  $('lattice-disclosure').hidden = true;
  $('copy-fallback').hidden = true;
  $('export-status').textContent = '';
  $('result-stale').hidden = true;
}
function setMode(mode) {
  if (state.pending) cancelCalculation();
  state.mode = mode;
  for (const button of document.querySelectorAll('[data-mode]')) {
    const active = button.dataset.mode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  }
  $('beta-fieldset').hidden = mode === 'factor';
  $('gcd-notation').hidden = mode !== 'gcd';
  $('factor-notation').hidden = mode !== 'factor';
  $('gcd-method-picker').hidden = mode !== 'gcd';
  $('gcd-method').value = state.gcdMethod;
  const subtractive = state.gcdMethod === 'subtraction';
  $('division-notation').hidden = subtractive;
  $('subtraction-notation').hidden = !subtractive;
  $('gcd-method-help').textContent = subtractive
    ? `Lecture 15, pages 5–6: compare four unit subtractions, choose the smallest new norm, and update the coefficients. This teaching mode shows up to ${MAX_SUBTRACTIONS} subtractions; use division for longer runs.`
    : 'Divide and round to a Gaussian-integer quotient, then calculate a remainder and update the coefficients. This method usually needs fewer iterations.';
  setRichText($('alpha-legend'), `${mode === 'gcd' ? 'First number' : 'Number to factor'} · ${M('\\alpha = a + b\\mathrm{i}')}`);
  $('mode-description').textContent = mode === 'gcd'
    ? 'Enter two Gaussian integers. Find a greatest common divisor and coefficients that certify it.'
    : 'Enter one nonzero Gaussian integer. Find its prime factors, leading unit, and exact division steps.';
  setRichText($('symbol-key'), mode === 'gcd'
    ? subtractive
      ? `${M('\\alpha')} and ${M('\\beta')} are fixed original inputs. ${M('A')} and ${M('B')} are the two changing rows. ${M('\\varepsilon')} is the chosen unit: ${M('1,\\mathrm{i},-1,-\\mathrm{i}')}. No quotient rounding is used in this method.`
      : `${M('\\alpha')} and ${M('\\beta')} always mean your original inputs. In each division, ${M('q')} is the chosen quotient and ${M('r')} is the remainder.`
    : `${M('\\alpha')} always means your original input. The current unfactored part changes after each exact division.`);
  setRichText($('input-limit'), mode === 'gcd'
    ? `GCD: at most 100 decimal digits in each coordinate.${subtractive ? ` Lecture mode has a ${MAX_SUBTRACTIONS}-subtraction teaching limit.` : ''}`
    : `Factorization: ${M('|a|')} and ${M('|b|')} must each be at most 1,000,000.`);
  $('calculate-button').textContent = mode === 'gcd' ? 'Find GCD' : 'Factor this number';
  clearErrors(); resetResult(); setBusy(false); updatePreview(); setStatus('Ready when you are.');
  rememberCalculation();
}
function setGcdMethod(method) {
  if (!['division','subtraction'].includes(method)) return;
  state.gcdMethod = method;
  setMode('gcd');
}
function readRequest() {
  const ids = state.mode === 'gcd' ? ['alpha-re','alpha-im','beta-re','beta-im'] : ['alpha-re','alpha-im'];
  const values = {};
  let firstInvalid = null;
  for (const id of ids) {
    try {
      values[id] = parseInteger($(id).value);
      if (state.mode === 'factor' && abs(values[id]) > MAX_FACTOR_COMPONENT) {
        throw new RangeError('For factorization, use an integer between −1,000,000 and 1,000,000.');
      }
    } catch (error) { fieldError(id, error.message); firstInvalid ??= id; }
  }
  if (!firstInvalid && state.mode === 'factor' && values['alpha-re'] === 0n && values['alpha-im'] === 0n) {
    firstInvalid = 'alpha-re';
    fieldError('alpha-re', 'Zero has no factorization into Gaussian primes. Enter a nonzero Gaussian integer.');
  }
  if (firstInvalid) {
    $(firstInvalid).focus();
    setStatus('Please correct the marked input.');
    return null;
  }
  const request = { id: ++state.sequence, operation: state.mode,
    alpha: { re: values['alpha-re'].toString(), im: values['alpha-im'].toString() } };
  if (state.mode === 'gcd') {
    request.beta = { re: values['beta-re'].toString(), im: values['beta-im'].toString() };
    request.method = state.gcdMethod;
  }
  return request;
}
function makeWorker() {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (worker !== state.worker || !state.pending || data.id !== state.pending.id) return;
    const completedRequest = state.pending;
    const operation = completedRequest.operation;
    const method = completedRequest.method;
    const restoration = state.restoreSnapshot;
    state.restoreSnapshot = null;
    state.pending = null;
    setBusy(false);
    if (!data.ok) {
      showError(data.message || 'The calculation could not be completed.');
      $('division-retry').hidden = data.code !== 'SUBTRACTION_LIMIT';
      setStatus(data.code === 'SUBTRACTION_LIMIT' ? 'The lecture method reached its teaching limit. Choose division to calculate these inputs.' : 'Calculation stopped. Please check the input.');
      rememberCalculation();
      return;
    }
    try {
      verifyResult(operation, data.result, method);
      state.last = { operation, method, result: data.result };
      state.lastRequest = normalizeComputation(completedRequest);
      state.stages = method === 'subtraction' ? buildSubtractionWalkthrough(data.result) : buildWalkthrough(operation, data.result);
      state.shown = 1;
      state.selected = restoration?.view.selected ?? 0;
      state.showAll = restoration?.view.showAll ?? false;
      state.openStepDetails = restoration?.view.openStepDetails ?? {};
      state.resumeAnchor = restoration?.view.resumeAnchor ?? '';
      renderResult();
      if (restoration) restoreOpenPanels(restoration.view);
      updateStaleWarning();
      setStatus(restoration ? 'Your calculation and reading position are restored. The exact checks passed again.' : 'Calculation complete. The exact checks passed.');
      rememberCalculation();
      if (restoration) {
        if (location.hash === '#resume-calculation' || /^#walkthrough-step-/.test(location.hash)) resumeReadingPosition();
      } else {
        $('result-title').focus({ preventScroll: true });
        const resultTop = $('result-panel').getBoundingClientRect().top;
        if (resultTop < 16 || resultTop > window.innerHeight * .65) {
          $('result-panel').scrollIntoView({ behavior: 'auto', block: 'start' });
        }
      }
    } catch (error) {
      resetResult();
      showError(`The calculation could not be verified: ${error.message}`);
      setStatus('No verified answer was displayed.');
      rememberCalculation();
    }
  };
  worker.onerror = () => {
    if (worker !== state.worker) return;
    worker.terminate(); state.worker = null; state.pending = null; state.restoreSnapshot = null;
    setBusy(false);
    showError('The calculation worker could not load or finish. Check that worker.js, gaussian.js, and subtraction.js are beside app.js, and open the page through HTTP or HTTPS. See README.txt for local preview instructions.');
    setStatus('Worker error. You can try the calculation again.');
    rememberCalculation();
  };
  return worker;
}
function calculate(event) {
  event.preventDefault();
  if (state.pending) return;
  clearErrors();
  const request = readRequest();
  if (!request) { rememberCalculation(); return; }
  resetResult();
  state.restoreSnapshot = null;
  try {
    if (!state.worker) state.worker = makeWorker();
    state.pending = request;
    setBusy(true); setStatus('Calculating with exact integers…', true);
    state.worker.postMessage(request);
    rememberCalculation();
  } catch (error) {
    state.pending = null;
    if (state.worker) state.worker.terminate();
    state.worker = null; setBusy(false);
    showError(`Could not start the calculation: ${error.message}`);
    setStatus('Calculation did not start.');
    rememberCalculation();
  }
}
function cancelCalculation() {
  if (state.worker) state.worker.terminate();
  state.worker = null; state.pending = null; state.restoreSnapshot = null; ++state.sequence;
  setBusy(false); setStatus('Calculation canceled. Enter another input whenever you are ready.');
  $('calculate-button').focus();
  rememberCalculation();
}
function verifyResult(operation, result, method) {
  if (operation === 'gcd') {
    if (method === 'subtraction') {
      if (result.method !== 'subtraction') throw new Error('The returned calculation used a different method.');
      verifySubtractionResult(result);
      return;
    }
    if (!checkBezout(result.alpha, result.beta, result.gcd, result.s, result.t).ok) throw new Error('The GCD certificate failed.');
    for (const step of result.steps) {
      if (!checkDivision(step.dividend, step.divisor, step.quotient, step.remainder).ok) throw new Error('A Euclidean division failed.');
    }
  } else if (!eq(reconstruct(result), result.input)) throw new Error('The prime powers did not reconstruct the input.');
}
function factorExpressionTex(result) {
  if (!result.factors.length) return T(result.unit);
  const terms = [];
  if (!eq(result.unit, G(1n))) terms.push(P(result.unit));
  for (const { prime, exponent } of result.factors) terms.push(`${P(prime)}${exponent === 1n ? '' : `^{${exponent}}`}`);
  return terms.join(' \\cdot ');
}
function renderFactorExpression(parent, result) {
  setRichText(parent, D(factorExpressionTex(result)) + (result.factors.length ? '' : 'A unit; no prime factors.'));
}
function renderResult() {
  const { operation, result } = state.last;
  $('empty-result').hidden = true;
  $('result-content').hidden = false;
  $('result-summary').replaceChildren();
  $('copy-fallback').hidden = true;
  $('export-status').textContent = '';
  $('result-title').textContent = operation === 'gcd' ? 'Greatest common divisor' : 'Prime factorization';
  $('lattice-disclosure').open = false;
  const summary = node('div', undefined, 'summary-box');
  if (operation === 'gcd') {
    state.teaching = state.last.method === 'subtraction' ? null : gcdTeaching(result);
    paragraph($('result-summary'), `Inputs: ${M(`\\alpha = ${T(result.alpha)}`)}; ${M(`\\beta = ${T(result.beta)}`)}`, 'help equation');
    paragraph($('result-summary'), state.last.method === 'subtraction'
      ? `Method: lecture unit subtraction · ${result.steps.length} subtraction${result.steps.length === 1 ? '' : 's'}. Source: Lecture 15, pages 5–6. Setup, normalization, and verification are separate teaching stages.`
      : `Method: division & rounding · ${result.steps.length} division${result.steps.length === 1 ? '' : 's'}. Setup, normalization, and verification are separate teaching stages.`, 'help');
    paragraph(summary, result.bothZero ? 'Answer · explicit both-zero convention' : 'Answer · canonical greatest common divisor', 'summary-label');
    paragraph(summary, D(`d = ${T(result.gcd)}`), 'summary-answer');
    const coefficients = paragraph(summary, `${M(`s = ${T(result.s)}`)}; ${M(`t = ${T(result.t)}`)}`, 'summary-coefficients');
    coefficients.setAttribute('aria-label', 'Bézout coefficients for the original inputs');
    paragraph(summary, `These coefficients satisfy ${M('s\\alpha+t\\beta=d')}. The walkthrough below starts with your inputs, derives these coefficients, and ends by checking the answer.`, 'summary-note');
  } else {
    paragraph($('result-summary'), `Original input: ${M(`\\alpha = ${T(result.input)}`)}`, 'help equation');
    paragraph(summary, 'Answer · exact prime factorization', 'summary-label');
    const answer = node('p', undefined, 'summary-answer');
    renderFactorExpression(answer, result); summary.append(answer);
    paragraph(summary, 'The walkthrough below starts with the norm, builds and tests the prime candidates in order, then finds the unit and checks the complete product.', 'summary-note');
  }
  $('result-summary').append(summary);
  const stepSelect = $('step-select');
  stepSelect.replaceChildren();
  state.stages.forEach((stage,index) => {
    const option = node('option', `${index+1}. ${stage.title}`);
    option.value = String(index); stepSelect.append(option);
  });
  renderTrace();
}
function saveStepDisclosureState() {
  for (const card of $('trace-list').querySelectorAll('[data-step-index]'))
    state.openStepDetails[card.dataset.stepIndex] = [...card.querySelectorAll('details')].map(d => d.open);
}
function renderTrace(remember = true) {
  if (!state.last) return;
  if (remember) saveStepDisclosureState();
  const { operation, result } = state.last;
  const total = state.stages.length;
  state.shown = Math.max(1, Math.min(state.shown, total));
  state.selected = Math.max(0, Math.min(state.selected, total-1));
  const subtractive = operation === 'gcd' && state.last.method === 'subtraction';
  $('trace-title').textContent = operation === 'gcd' ? (subtractive ? 'Lecture subtraction: start-to-finish steps' : 'GCD & Bézout: start-to-finish steps') : 'Factorization: start-to-finish steps';
  $('trace-progress').textContent = state.showAll
    ? `All ${total} steps are shown in order.`
    : `Step ${state.selected+1} of ${total}: ${state.stages[state.selected].title}.`;
  $('previous-step').disabled = state.selected === 0;
  $('next-step').disabled = state.selected >= total-1;
  $('all-steps').disabled = state.showAll;
  $('selected-step-only').hidden = !state.showAll;
  $('step-select').value = String(state.selected);
  $('trace-path').textContent = operation === 'gcd'
    ? subtractive
      ? 'Inputs and goal · initial coefficient rows · choose a row and a unit · subtraction and coefficient updates · stopping · normalization · verification'
      : 'Inputs and goal · initial coefficient rows · divisions and coefficient updates · stopping · normalization · verification'
    : 'Input and norm · ordinary prime factors · candidate construction and exact tests · remaining unit · final factorization · verification';
  const list = $('trace-list'); list.replaceChildren();
  const visibleIndices = state.showAll ? state.stages.map((_,i)=>i) : [state.selected];
  for (const i of visibleIndices) {
    const stage = state.stages[i];
    const card = node('article', undefined, 'step-card walkthrough-stage');
    card.dataset.stepIndex = String(i);
    card.dataset.stageKind = stage.kind;
    card.id = `walkthrough-step-${i+1}`;
    if (i === state.selected) card.classList.add('selected');
    const top = node('div', undefined, 'step-top');
    top.append(node('span', `Step ${i + 1} of ${total}`, 'step-index'));
    card.append(top);
    if (subtractive) renderSubtractionStage(card, stage, { result, stages: state.stages, index: i });
    else renderWalkthroughStage(card, stage, { operation, result, stages: state.stages, index: i, teaching: state.teaching });
    addStepOutline(card, i);
    if (operation === 'gcd' && Number.isInteger(stage.divisionIndex)) {
      const inspect = node('button', 'View this rounding on the lattice', 'btn btn-secondary btn-small no-print'); inspect.type = 'button';
      inspect.setAttribute('aria-label', `View rounding for walkthrough step ${i + 1} on the lattice`);
      inspect.addEventListener('click', () => {
        state.selected = i;
        $('step-select').value = String(i);
        $('previous-step').disabled = i === 0;
        $('next-step').disabled = i >= state.stages.length-1;
        $('trace-list').querySelectorAll('[data-step-index]').forEach(item => item.classList.toggle('selected', Number(item.dataset.stepIndex) === i));
        renderSelectedLattice();
        $('lattice-disclosure').open = true;
        $('lattice-title').focus({ preventScroll: true });
        $('lattice-panel').scrollIntoView({ behavior: 'auto', block: 'start' });
        state.resumeAnchor = 'lattice-panel';
        updateQuickNavigation();
        rememberCalculation();
      });
      card.append(inspect);
    }
    const opened = state.openStepDetails[i];
    if (opened) [...card.querySelectorAll('details')].forEach((d,index)=>{ d.open = opened[index] || false; });
    list.append(card);
  }
  renderSelectedLattice();
  $('walkthrough-end').textContent = state.showAll || state.selected === total-1
    ? 'End of the calculation. You can return to any step, try another input, or continue to Learn & Understand.'
    : `Continue with “Next step” to read step ${state.selected+2}, or choose “Show all steps” to read the complete calculation.`;
  $('next-step-bottom').hidden = state.showAll || state.selected === total-1;
  $('previous-step-bottom').hidden = state.showAll || state.selected === 0;
  $('step-position-bottom').textContent = state.showAll ? '' : `Step ${state.selected+1} of ${total}`;
  updateQuickNavigation();
  rememberCalculation();
}
function createQuickNavigation() {
  const bar = node('nav', undefined, 'step-quick-nav no-print');
  bar.id = 'step-quick-nav'; bar.hidden = true;
  bar.setAttribute('aria-label', 'Reading position and step navigation');
  const label = node('span', '', 'step-quick-position'); label.id = 'step-quick-position';
  const controls = node('div', undefined, 'button-row');
  for (const [id, text, direction] of [['step-quick-previous', 'Previous step', -1], ['step-quick-next', 'Next step', 1]]) {
    const button = node('button', text, 'btn btn-secondary btn-small');
    button.id = id; button.type = 'button'; button.setAttribute('aria-controls', 'trace-list');
    button.setAttribute('aria-label', `${text} in reading bar`);
    button.addEventListener('click', () => moveReadingPosition(state.selected + direction));
    controls.append(button);
  }
  bar.append(label, controls); $('trace-list').before(bar);
}
function updateQuickNavigation() {
  const bar = $('step-quick-nav');
  if (!bar) return;
  bar.hidden = !state.last;
  if (!state.last) return;
  $('step-quick-position').textContent = `Step ${state.selected+1} of ${state.stages.length}${state.showAll ? ' · all steps shown' : ''}`;
  $('step-quick-previous').disabled = state.selected === 0;
  $('step-quick-next').disabled = state.selected === state.stages.length-1;
}
function selectStageWithoutReplacing(index) {
  state.selected = Math.max(0, Math.min(index, state.stages.length-1));
  $('step-select').value = String(state.selected);
  $('previous-step').disabled = state.selected === 0;
  $('next-step').disabled = state.selected === state.stages.length-1;
  $('trace-list').querySelectorAll('[data-step-index]').forEach(card =>
    card.classList.toggle('selected', Number(card.dataset.stepIndex) === state.selected));
  updateQuickNavigation();
  renderSelectedLattice();
}
function moveReadingPosition(index) {
  if (!state.last) return;
  if (state.showAll) selectStageWithoutReplacing(index);
  else changeStep(index);
  state.resumeAnchor = `walkthrough-step-${state.selected+1}`;
  rememberCalculation();
  resumeReadingPosition();
}
function addStepOutline(card, index) {
  const parts = [...card.querySelectorAll(':scope > .walkthrough-substep')];
  if (parts.length < 3) return;
  const navigation = node('nav', undefined, 'step-subsections no-print');
  navigation.setAttribute('aria-label', `Within walkthrough step ${index+1}`);
  navigation.append(node('strong', 'Within this step:'));
  const links = node('ol');
  for (let i=0; i<parts.length; i++) {
    const heading = parts[i].querySelector('h4,h5,h6');
    if (!heading) continue;
    heading.id = `walkthrough-step-${index+1}-part-${i+1}`;
    heading.tabIndex = -1;
    const link = node('a', heading.textContent.replace(/^\d+\.\s*/, ''));
    link.href = `#${heading.id}`;
    link.addEventListener('click', event => {
      event.preventDefault();
      // Scrolling inside an expanded calculation must not close its other stages.
      selectStageWithoutReplacing(index);
      state.resumeAnchor = heading.id;
      try { history.replaceState(null, '', `#${heading.id}`); } catch { /* Fragment changes are optional. */ }
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start', behavior: 'auto' });
      rememberCalculation();
    });
    const item = node('li'); item.append(link); links.append(item);
  }
  navigation.append(links);
  parts[0].before(navigation);
}
function renderSelectedLattice() {
  const stage = state.stages[state.selected];
  if (state.last?.operation === 'gcd' && Number.isInteger(stage?.divisionIndex)) {
    renderLattice(state.last.result.steps[stage.divisionIndex], stage.divisionIndex);
  } else {
    $('lattice-panel').hidden = true;
    $('lattice-disclosure').hidden = true;
  }
}
function renderLattice(step, index) {
  $('lattice-disclosure').hidden = false;
  $('lattice-panel').hidden = false;
  renderQuotientDiagram({host: $('lattice-drawing'), title: $('lattice-title'),
    equation: $('lattice-equation'), explanation: $('lattice-explanation'),
    mode: $('lattice-view').value, step, index});
  $('lattice-title').textContent = `Rounding diagram · walkthrough step ${state.selected+1} (division ${index+1})`;
  $('lattice-disclosure').querySelector('summary').textContent = `Optional picture for step ${state.selected+1}: why this quotient is close enough`;
}
function transcript() {
  if (!state.last) return '';
  return state.last.method === 'subtraction' ? subtractionTranscript(state.last.result, state.stages) : walkthroughTranscript(state.last.operation, state.last.result, state.stages);
}
async function copyTranscript() {
  const text = transcript();
  if (!text) return;
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(text);
    $('copy-fallback').hidden = true;
    $('export-status').textContent = 'Complete transcript copied, including every step.';
  } catch {
    $('copy-text').value = text;
    $('copy-fallback').hidden = false;
    $('copy-text').focus(); $('copy-text').select();
    $('export-status').textContent = 'Automatic copying is unavailable here. The complete transcript is selected below; copy it with your usual keyboard or touch command.';
  }
}
function download(content, extension, mime) {
  if (!state.last) return;
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = node('a'); anchor.href = url; anchor.download = `gaussian-${state.last.operation}${state.last.method ? `-${state.last.method}` : ''}-transcript.${extension}`;
  document.body.append(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('export-status').textContent = `Complete ${extension.toUpperCase()} transcript downloaded.`;
}
function beforePrint() {
  if (!state.last || state.printSnapshot) return;
  saveStepDisclosureState();
  state.printSnapshot = { shown: state.shown, selected: state.selected, showAll: state.showAll,
    openStepDetails: Object.fromEntries(Object.entries(state.openStepDetails).map(([key,flags])=>[key,[...flags]])),
    otherDetails: [...$('result-panel').querySelectorAll('details')].filter(d => !d.closest('#trace-list')).map(d => [d,d.open]) };
  state.shown = state.stages.length; state.showAll = true; state.selected = 0;
  renderTrace(false);
  for (const d of document.querySelectorAll('#result-panel details')) d.open = true;
}
function afterPrint() {
  if (!state.printSnapshot) return;
  const snapshot = state.printSnapshot; state.printSnapshot = null;
  state.shown = snapshot.shown; state.selected = snapshot.selected; state.showAll = snapshot.showAll;
  state.openStepDetails = snapshot.openStepDetails;
  renderTrace(false);
  snapshot.otherDetails.forEach(([d,open])=>{d.open = open;});
}

for (const [index, example] of examples.entries()) {
  const option = node('option', example.label); option.value = String(index); $('example-select').append(option);
}
$('load-example').addEventListener('click', () => {
  const example = examples[Number($('example-select').value)];
  if (example.method) state.gcdMethod = example.method;
  setMode(example.mode);
  $('alpha-re').value = example.a[0]; $('alpha-im').value = example.a[1];
  if (example.b) { $('beta-re').value = example.b[0]; $('beta-im').value = example.b[1]; }
  setRichText($('example-note'), example.note);
  updatePreview();
  rememberCalculation();
  $('calculator-form').requestSubmit();
});
for (const button of document.querySelectorAll('[data-mode]')) button.addEventListener('click', () => setMode(button.dataset.mode));
$('gcd-method').addEventListener('change', () => setGcdMethod($('gcd-method').value));
$('division-retry').addEventListener('click', () => {
  setGcdMethod('division');
  $('calculator-form').requestSubmit();
});
for (const id of ['alpha-re','alpha-im','beta-re','beta-im']) $(id).addEventListener('input', () => {
  $(id).removeAttribute('aria-invalid'); $(`${id}-error`).hidden = true; updatePreview();
  updateStaleWarning();
  rememberCalculation();
});
$('calculator-form').addEventListener('submit', calculate);
$('cancel-button').addEventListener('click', cancelCalculation);
function changeStep(index) {
  if (!state.last) return;
  state.selected = Math.max(0, Math.min(index, state.stages.length-1));
  state.shown = Math.max(state.shown, state.selected+1);
  state.showAll = false;
  state.resumeAnchor = `walkthrough-step-${state.selected+1}`;
  renderTrace();
}
$('previous-step').addEventListener('click', () => changeStep(state.selected-1));
$('next-step').addEventListener('click', () => changeStep(state.selected+1));
$('previous-step-bottom').addEventListener('click', () => {
  changeStep(state.selected-1);
  $('trace-heading').scrollIntoView({behavior:'auto',block:'start'});
});
$('next-step-bottom').addEventListener('click', () => {
  changeStep(state.selected+1);
  $('trace-heading').scrollIntoView({behavior:'auto',block:'start'});
});
$('all-steps').addEventListener('click', () => {
  if (!state.last) return;
  state.shown = state.stages.length; state.showAll = true; renderTrace();
});
$('selected-step-only').addEventListener('click', () => { state.showAll = false; renderTrace(); });
$('step-select').addEventListener('change', () => changeStep(Number($('step-select').value)));
$('lattice-view').addEventListener('change', () => { renderSelectedLattice(); rememberCalculation(); });
let lastLatticeWidth = 0;
const latticeResizeObserver = new ResizeObserver(entries => {
  const width = entries[0].contentRect.width;
  const widthChanged = width !== lastLatticeWidth;
  lastLatticeWidth = width;
  if (width > 0 && widthChanged) renderSelectedLattice();
});
latticeResizeObserver.observe($('lattice-drawing'));
$('copy-transcript').addEventListener('click', copyTranscript);
$('download-transcript').addEventListener('click', () => download(transcript(), 'txt', 'text/plain'));
$('download-json').addEventListener('click', () => {
  if (state.last) download(toJSON({ schemaVersion: 3, operation: state.last.operation, method: state.last.method, integerEncoding: 'All exact integers are decimal strings in this JSON export.', result: state.last.result, walkthrough: state.stages }), 'json', 'application/json');
});
$('print-calculation').addEventListener('click', () => { if (state.last) window.print(); });
window.addEventListener('beforeprint', beforePrint);
window.addEventListener('afterprint', afterPrint);
window.addEventListener('pagehide', () => {
  rememberCalculation();
  if (state.worker) state.worker.terminate();
  state.worker = null; ++state.sequence;
  state.restoreSnapshot = null;
  if (state.pending) { state.pending = null; setBusy(false); setStatus('Calculation canceled while leaving the page.'); }
});
mountPractice($('practice-root'));
createQuickNavigation();
if (previousSession) {
  state.gcdMethod = previousSession.gcdMethod;
  setMode(previousSession.mode);
  for (const id of INPUT_IDS) $(id).value = previousSession.inputs[id];
  if (previousSession.exampleIndex < examples.length) {
    $('example-select').value = String(previousSession.exampleIndex);
    setRichText($('example-note'), examples[previousSession.exampleIndex].note);
  }
  updatePreview();
  restoreOpenPanels(previousSession.view);
  persistenceReady = true;
  if (previousSession.computation) {
    state.restoreSnapshot = previousSession;
    const request = { ...previousSession.computation, id: ++state.sequence };
    try {
      state.worker = makeWorker(); state.pending = request;
      setBusy(true); setStatus('Reopening your calculation and checking it again…', true);
      state.worker.postMessage(request);
    } catch {
      state.restoreSnapshot = null; state.pending = null;
      if (state.worker) state.worker.terminate();
      state.worker = null; setBusy(false);
      setStatus('Your inputs are restored. Choose the calculation button to try again.');
    }
  } else setStatus('Your previous inputs are restored.');
} else {
  setMode('gcd');
  persistenceReady = true;
}
rememberCalculation();
$('boot-message').hidden = true;

// A proof visit should resume the stage from which its link was opened.
// Save on ordinary changes as well, so refresh and the browser Back button work.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || !url.pathname.endsWith('/proofs.html')) return;
  const card = link.closest('[data-step-index]');
  if (card && state.last) {
    state.selected = Number(card.dataset.stepIndex);
    state.resumeAnchor = link.closest('.walkthrough-substep')?.querySelector('h5[id],h4[id]')?.id ?? card.id;
    updateQuickNavigation();
  }
  rememberCalculation();
}, true);
document.addEventListener('toggle', event => {
  if (event.target instanceof HTMLDetailsElement && event.target.closest('#calculator')) rememberCalculation();
}, true);
$('example-select').addEventListener('change', rememberCalculation);
window.addEventListener('hashchange', () => {
  if (location.hash === '#resume-calculation') resumeReadingPosition();
});
window.addEventListener('load', () => {
  if (location.hash === '#resume-calculation') resumeReadingPosition();
});

/* Browser interface. All calculations use the unchanged exact-arithmetic engine. */
import {
  G, parseInteger, norm, eq, abs, divExact,
  checkDivision, checkBezout, reconstruct, toJSON, MAX_FACTOR_COMPONENT
} from './gaussian.js';
import { mountPractice } from './practice.js';
import { gcdTeaching } from './teaching.js';
import { setRichText, inlineMath as M, displayMath as D, texGaussian as T, texParen as P } from './math.js';
import { renderGcdNormalization, renderBezoutOverview, renderGcdStep, renderFactorOverview,
  renderFactorStep, renderQuotientDiagram, teachingTranscript } from './teaching-ui.js';

const $ = id => document.getElementById(id);
const state = { mode: 'gcd', worker: null, pending: null, sequence: 0, last: null, shown: 0, selected: 0, showAll: false, openStepDetails: {}, teaching: null, printSnapshot: null };

// EDIT EXAMPLE LABELS / COORDINATES HERE. Coordinates remain strings, not Numbers.
const examples = [
  { label: 'Course GCD: 35 + 5i and 12 − 12i', mode: 'gcd', a: ['35','5'], b: ['12','-12'], note: 'Midterm 2 preparation: several divisions and a final normalization.' },
  { label: 'Course GCD: 10 − 20i and 22 + i', mode: 'gcd', a: ['10','-20'], b: ['22','1'], note: `Homework 7: a GCD of ${M('2+\\mathrm{i}')}, with an exact Bézout certificate.` },
  { label: 'GCD with zero: 0 and 3 + 4i', mode: 'gcd', a: ['0','0'], b: ['3','4'], note: 'A zero input is allowed. The other input determines the GCD up to a unit.' },
  { label: 'GCD convention: 0 and 0', mode: 'gcd', a: ['0','0'], b: ['0','0'], note: `See the explicit ${M('\\gcd(0,0)=0')} convention and its certificate.` },
  { label: 'A rounding tie: 1 and 1 + i', mode: 'gcd', a: ['1','0'], b: ['1','1'], note: 'The first division lands at half-integer coordinates. Other valid quotients are possible.' },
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
function setStatus(message, busy = false) {
  $('calculation-status').textContent = message;
  $('calculation-status').classList.toggle('busy', busy);
}
function clearErrors() {
  $('calculation-error').hidden = true;
  $('calculation-error').textContent = '';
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
  for (const id of ['alpha-re','alpha-im','beta-re','beta-im','mode-gcd','mode-factor','example-select','load-example']) {
    $(id).disabled = busy || (state.mode === 'factor' && id.startsWith('beta-'));
  }
}
function resetResult() {
  state.last = null;
  state.teaching = null;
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
  setRichText($('alpha-legend'), `${mode === 'gcd' ? 'First number' : 'Number to factor'} · ${M('\\alpha = a + b\\mathrm{i}')}`);
  $('mode-description').textContent = mode === 'gcd'
    ? 'Enter two Gaussian integers. Find a greatest common divisor and coefficients that certify it.'
    : 'Enter one nonzero Gaussian integer. Find its prime factors, leading unit, and exact division steps.';
  setRichText($('symbol-key'), mode === 'gcd'
    ? `${M('\\alpha')} and ${M('\\beta')} always mean your original inputs. In each division, ${M('q')} is the chosen quotient and ${M('r')} is the remainder.`
    : `${M('\\alpha')} always means your original input. The current unfactored part changes after each exact division.`);
  setRichText($('input-limit'), mode === 'gcd'
    ? 'GCD: at most 100 decimal digits in each coordinate.'
    : `Factorization: ${M('|a|')} and ${M('|b|')} must each be at most 1,000,000.`);
  $('calculate-button').textContent = mode === 'gcd' ? 'Find GCD' : 'Factor this number';
  clearErrors(); resetResult(); setBusy(false); updatePreview(); setStatus('Ready when you are.');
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
  if (state.mode === 'gcd') request.beta = { re: values['beta-re'].toString(), im: values['beta-im'].toString() };
  return request;
}
function makeWorker() {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (worker !== state.worker || !state.pending || data.id !== state.pending.id) return;
    const operation = state.pending.operation;
    state.pending = null;
    setBusy(false);
    if (!data.ok) {
      showError(data.message || 'The calculation could not be completed.');
      setStatus('Calculation stopped. Please check the input.');
      return;
    }
    try {
      verifyResult(operation, data.result);
      state.last = { operation, result: data.result };
      state.shown = Math.min(1, data.result.steps.length);
      state.selected = 0;
      renderResult();
      setStatus('Calculation complete. The exact checks passed.');
      state.renderedInputs = ['alpha-re','alpha-im', ...(operation === 'gcd' ? ['beta-re','beta-im'] : [])]
        .map(id => $(id).value.trim()).join('|');
      $('result-title').focus({ preventScroll: true });
      const resultTop = $('result-panel').getBoundingClientRect().top;
      if (resultTop < 16 || resultTop > window.innerHeight * .65) {
        $('result-panel').scrollIntoView({ behavior: 'auto', block: 'start' });
      }
    } catch (error) {
      resetResult();
      showError(`The calculation could not be verified: ${error.message}`);
      setStatus('No verified answer was displayed.');
    }
  };
  worker.onerror = () => {
    if (worker !== state.worker) return;
    worker.terminate(); state.worker = null; state.pending = null;
    setBusy(false);
    showError('The calculation worker could not load or finish. Check that worker.js and gaussian.js are beside app.js, and open the page through HTTP or HTTPS. See README.txt for local preview instructions.');
    setStatus('Worker error. You can try the calculation again.');
  };
  return worker;
}
function calculate(event) {
  event.preventDefault();
  if (state.pending) return;
  clearErrors();
  const request = readRequest();
  if (!request) return;
  resetResult();
  try {
    if (!state.worker) state.worker = makeWorker();
    state.pending = request;
    setBusy(true); setStatus('Calculating with exact integers…', true);
    state.worker.postMessage(request);
  } catch (error) {
    state.pending = null;
    if (state.worker) state.worker.terminate();
    state.worker = null; setBusy(false);
    showError(`Could not start the calculation: ${error.message}`);
    setStatus('Calculation did not start.');
  }
}
function cancelCalculation() {
  if (state.worker) state.worker.terminate();
  state.worker = null; state.pending = null; ++state.sequence;
  setBusy(false); setStatus('Calculation canceled. Enter another input whenever you are ready.');
  $('calculate-button').focus();
}
function verifyResult(operation, result) {
  if (operation === 'gcd') {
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
  $('certificate-panel').replaceChildren();
  $('prime-panel').replaceChildren();
  $('copy-fallback').hidden = true;
  $('export-status').textContent = '';
  $('result-title').textContent = operation === 'gcd' ? 'Greatest common divisor' : 'Prime factorization';
  $('certificate-disclosure').open = false;
  $('overview-disclosure').open = false;
  $('lattice-disclosure').open = false;
  $('step-options').open = false;
  $('certificate-summary').textContent = operation === 'gcd' ? 'Verify the GCD and Bézout identity' : 'Verify the factorization';
  $('overview-summary').textContent = operation === 'gcd' ? 'How the Bézout coefficients are found' : 'How the Gaussian prime candidates are chosen';
  $('overview-hint').textContent = operation === 'gcd' ? 'Update rule and complete coefficient table' : 'Norm factorization, prime tests, and exact divisibility';
  const summary = node('div', undefined, 'summary-box');
  if (operation === 'gcd') {
    state.teaching = gcdTeaching(result);
    paragraph($('result-summary'), `Inputs: ${M(`\\alpha = ${T(result.alpha)}`)}; ${M(`\\beta = ${T(result.beta)}`)}`, 'help equation');
    paragraph(summary, result.bothZero ? 'Explicit both-zero convention' : 'Canonical greatest common divisor', 'summary-label');
    paragraph(summary, D(`d = ${T(result.gcd)}`), 'summary-answer');
    const coefficientLine = paragraph(summary, `${M(`s = ${T(result.s)}`)}; ${M(`t = ${T(result.t)}`)}`, 'summary-coefficients');
    coefficientLine.setAttribute('aria-label', 'Bézout coefficients for the original inputs');
    paragraph(summary, `These coefficients satisfy ${M('s\\alpha+t\\beta=d')}. Open the verification below to check the identity.`, 'summary-note');
    $('result-summary').append(summary);
    const cert = $('certificate-panel');
    cert.append(node('h3', 'Bézout identity: the final answer'));
    paragraph(cert, `The coefficients ${M('s')} and ${M('t')} below multiply the fixed original inputs ${M('\\alpha')} and ${M('\\beta')}. The coefficient table and each division step explain how they were obtained.`);
    paragraph(cert, `${M(`s = ${T(result.s)}`)}; ${M(`t = ${T(result.t)}`)}`, 'equation');
    paragraph(cert, D(`\\begin{aligned}s\\alpha+t\\beta &= ${P(result.s)}${P(result.alpha)}\\\\&\\quad + ${P(result.t)}${P(result.beta)}\\\\&= ${T(result.gcd)}.\\end{aligned}`), 'equation');
    paragraph(cert, `The linear combination equals ${M('d')} exactly.`, 'check-line');
    if (result.bothZero) {
      paragraph(cert, `Both inputs are zero. We display ${M('\\gcd(0,0)=0')}, with ${M('1\\cdot0+0\\cdot0=0')}. No division by zero is performed.`, 'help');
    } else {
      paragraph(cert, `${M(`\\frac{\\alpha}{d} = ${T(divExact(result.alpha, result.gcd))}`)}; ${M(`\\frac{\\beta}{d} = ${T(divExact(result.beta, result.gcd))}`)}. Both quotients lie in ${M('\\mathbb{Z}[\\mathrm{i}]')}.`, 'check-line');

    }
    renderGcdNormalization(cert, result);
    renderBezoutOverview($('prime-panel'), result);
  } else {
    paragraph($('result-summary'), `Original input: ${M(`\\alpha = ${T(result.input)}`)}`, 'help equation');
    paragraph(summary, 'Exact prime factorization', 'summary-label');
    const answer = node('p', undefined, 'summary-answer'); renderFactorExpression(answer, result); summary.append(answer);
    $('result-summary').append(summary);
    const cert = $('certificate-panel');
    cert.append(node('h3', 'Reconstruction certificate'));
    paragraph(cert, D(`${factorExpressionTex(result)} = ${T(reconstruct(result))}`), 'equation');
    paragraph(cert, `Exact multiplication reconstructs ${M(T(result.input))}.`, 'check-line');
    paragraph(cert, `Leading unit: ${M(T(result.unit))}. Its norm is ${M(String(norm(result.unit)))}.`, 'check-line');
    const productOfNorms = result.factors.reduce((v, {prime, exponent}) => v * norm(prime) ** exponent, norm(result.unit));
    if (productOfNorms !== result.norm) throw new Error('The norm product failed.');
    paragraph(cert, `The product of factor norms is ${M(`${productOfNorms} = N(\\alpha)`)}. Norm agreement supports the exact product check above.`, 'check-line');
    if (!result.factors.length) paragraph(cert, 'The input is a unit, so there are no prime factors to remove. An empty product is 1; the leading unit retains the input.', 'help');
    renderPrimeCases(result);
  }
  const stepSelect = $('step-select');
  stepSelect.replaceChildren();
  result.steps.forEach((step,index) => {
    const option = node('option', `${operation === 'gcd' ? 'Division' : 'Factor removal'} ${index+1}`);
    option.value = String(index); stepSelect.append(option);
  });
  $('step-selector').hidden = result.steps.length === 0;
  $('step-options').hidden = result.steps.length === 0;
  $('trace-controls-help').hidden = result.steps.length === 0;
  renderTrace();
}
function renderPrimeCases(result) {
  renderFactorOverview($('prime-panel'), result);
}
function saveStepDisclosureState() {
  for (const card of $('trace-list').querySelectorAll('[data-step-index]'))
    state.openStepDetails[card.dataset.stepIndex] = [...card.querySelectorAll('details')].map(d => d.open);
}
function renderTrace(remember = true) {
  if (!state.last) return;
  if (remember) saveStepDisclosureState();
  const { operation, result } = state.last;
  const total = result.steps.length;
  state.shown = Math.max(0, Math.min(state.shown, total));
  $('trace-title').textContent = operation === 'gcd' ? 'Follow the Euclidean divisions' : 'Follow the exact prime divisions';
  if (total) state.selected = Math.max(0, Math.min(state.selected, total-1));
  $('trace-progress').textContent = !total ? 'No division steps are needed for this input.'
    : state.shown === 0 ? `${total} steps available. Choose Next step to begin.`
    : state.showAll ? `All ${total} steps shown.${operation === 'gcd' ? ` The lattice follows selected step ${state.selected+1}.` : ''}`
    : `Step ${state.selected+1} of ${total}.`;
  $('previous-step').disabled = !total || !state.shown || state.selected === 0;
  $('next-step').disabled = !total || (state.shown > 0 && state.selected >= total-1);
  $('all-steps').disabled = !total || state.showAll;
  $('selected-step-only').hidden = !state.showAll;
  $('restart-steps').disabled = state.shown === 0;
  $('step-select').value = String(state.selected);
  document.querySelector('label[for="step-select"]').textContent = operation === 'gcd' ? 'Choose a division step' : 'Choose a factor-removal step';
  const list = $('trace-list'); list.replaceChildren();
  if (!total) {
    paragraph(list, operation === 'gcd'
      ? (result.bothZero ? 'There is no nonzero divisor. The both-zero convention is stated above.' : `The second input ${M('\\beta')} is zero, so the first input ${M('\\alpha')} is already a GCD, with raw coefficients ${M('s = 1')} and ${M('t = 0')}. The normalization explanation above shows how its chosen unit changes the displayed GCD and coefficients.`)
      : 'There are no prime factors to divide out of a unit.', 'help');
  } else if (!state.shown) paragraph(list, 'Choose “Next step” to start, or “Show all” to read the complete trace.', 'help');
  const visibleIndices = !state.shown ? [] : state.showAll ? result.steps.map((_,i)=>i) : [state.selected];
  for (const i of visibleIndices) {
    const step = result.steps[i];
    const card = node('article', undefined, 'step-card');
    card.dataset.stepIndex = String(i);
    if (operation === 'gcd' && i === state.selected) card.classList.add('selected');
    const top = node('div', undefined, 'step-top');
    top.append(node('span', `Step ${i + 1}`, 'step-index'));
    if (operation === 'gcd') {
      const inspect = node('button', 'Explain this quotient on the lattice', 'btn btn-quiet btn-small'); inspect.type = 'button';
      inspect.setAttribute('aria-label', `Explain this quotient on the lattice, division step ${i + 1}`);
      inspect.addEventListener('click', () => {
        state.selected = i; renderTrace();
        $('lattice-disclosure').open = true;
        $('lattice-title').focus({ preventScroll: true });
        const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        $('lattice-panel').scrollIntoView({ behavior, block: 'nearest' });
      }); top.append(inspect);
    }
    card.append(top);
    if (operation === 'gcd') {
      renderGcdStep(card, step, state.teaching[i], i, total);
    } else {
      renderFactorStep(card, step, result, i);
    }
    const opened = state.openStepDetails[i];
    if (opened) [...card.querySelectorAll('details')].forEach((d,index)=>{ d.open = opened[index] || false; });
    list.append(card);
  }
  if (operation === 'gcd' && state.shown > 0) {
    renderLattice(result.steps[state.selected], state.selected);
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
}
function transcript() {
  return state.last ? teachingTranscript(state.last) : '';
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
  const anchor = node('a'); anchor.href = url; anchor.download = `gaussian-${state.last.operation}-transcript.${extension}`;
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
  state.shown = state.last.result.steps.length; state.showAll = true; state.selected = 0;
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
  setMode(example.mode);
  $('alpha-re').value = example.a[0]; $('alpha-im').value = example.a[1];
  if (example.b) { $('beta-re').value = example.b[0]; $('beta-im').value = example.b[1]; }
  setRichText($('example-note'), example.note);
  updatePreview();
  setStatus(`Example loaded. Choose “${$('calculate-button').textContent}” to run it.`);
  $('calculate-button').focus();
});
for (const button of document.querySelectorAll('[data-mode]')) button.addEventListener('click', () => setMode(button.dataset.mode));
for (const id of ['alpha-re','alpha-im','beta-re','beta-im']) $(id).addEventListener('input', () => {
  $(id).removeAttribute('aria-invalid'); $(`${id}-error`).hidden = true; updatePreview();
  if (state.last) {
    const current = ['alpha-re','alpha-im', ...(state.mode === 'gcd' ? ['beta-re','beta-im'] : [])]
      .map(key => $(key).value.trim()).join('|');
    $('result-stale').hidden = current === state.renderedInputs;
  }
});
$('calculator-form').addEventListener('submit', calculate);
$('cancel-button').addEventListener('click', cancelCalculation);
$('previous-step').addEventListener('click', () => {
  if (!state.last || state.selected === 0) return;
  state.selected--; state.showAll = false; renderTrace();
});
$('next-step').addEventListener('click', () => {
  if (!state.last || !state.last.result.steps.length) return;
  if (state.shown) state.selected = Math.min(state.selected+1, state.last.result.steps.length-1);
  else state.selected = 0;
  state.shown = Math.max(state.shown, state.selected+1); state.showAll = false; renderTrace();
});
$('all-steps').addEventListener('click', () => {
  if (!state.last) return; state.shown = state.last.result.steps.length;
  state.showAll = true; renderTrace();
});
$('selected-step-only').addEventListener('click', () => { state.showAll = false; renderTrace(); });
$('step-select').addEventListener('change', () => {
  if (!state.last) return;
  state.selected = Number($('step-select').value);
  state.shown = Math.max(state.shown, state.selected+1); state.showAll = false; renderTrace();
});
$('restart-steps').addEventListener('click', () => { state.shown = 0; state.selected = 0; state.showAll = false; renderTrace(); });
$('lattice-view').addEventListener('change', () => {
  if (state.last?.operation === 'gcd' && state.shown > 0)
    renderLattice(state.last.result.steps[state.selected], state.selected);
});
let lastLatticeWidth = 0;
const latticeResizeObserver = new ResizeObserver(entries => {
  const width = entries[0].contentRect.width;
  const widthChanged = width !== lastLatticeWidth;
  lastLatticeWidth = width;
  if (width > 0 && widthChanged) {
    if (state.last?.operation === 'gcd' && state.shown > 0)
      renderLattice(state.last.result.steps[state.selected], state.selected);
  }
});
latticeResizeObserver.observe($('lattice-drawing'));
$('copy-transcript').addEventListener('click', copyTranscript);
$('download-transcript').addEventListener('click', () => download(transcript(), 'txt', 'text/plain'));
$('download-json').addEventListener('click', () => {
  if (state.last) download(toJSON({ schemaVersion: 1, operation: state.last.operation, integerEncoding: 'All exact integers are decimal strings in this JSON export.', result: state.last.result }), 'json', 'application/json');
});
$('print-calculation').addEventListener('click', () => { if (state.last) window.print(); });
window.addEventListener('beforeprint', beforePrint);
window.addEventListener('afterprint', afterPrint);
window.addEventListener('pagehide', () => {
  if (state.worker) state.worker.terminate();
  state.worker = null; ++state.sequence;
  if (state.pending) { state.pending = null; setBusy(false); setStatus('Calculation canceled while leaving the page.'); }
});
mountPractice($('practice-root'));
setMode('gcd');
$('boot-message').hidden = true;

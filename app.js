/* Browser interface. All calculations use the unchanged exact-arithmetic engine. */
import {
  G, parseInteger, format, norm, eq, abs, isZero, divExact,
  checkDivision, checkBezout, reconstruct, toJSON, MAX_FACTOR_COMPONENT
} from './gaussian.js';
import { mountPractice } from './practice.js';

const $ = id => document.getElementById(id);
const state = { mode: 'gcd', worker: null, pending: null, sequence: 0, last: null, shown: 0, selected: 0, printSnapshot: null };

// EDIT EXAMPLE LABELS / COORDINATES HERE. Coordinates remain strings, not Numbers.
const examples = [
  { label: 'Course GCD: 35 + 5i and 12 − 12i', mode: 'gcd', a: ['35','5'], b: ['12','-12'], note: 'Midterm 2 preparation: several divisions and a final normalization.' },
  { label: 'Course GCD: 10 − 20i and 22 + i', mode: 'gcd', a: ['10','-20'], b: ['22','1'], note: 'Homework 7: a GCD of 2 + i, with an exact Bézout certificate.' },
  { label: 'GCD with zero: 0 and 3 + 4i', mode: 'gcd', a: ['0','0'], b: ['3','4'], note: 'A zero input is allowed. The other input determines the GCD up to a unit.' },
  { label: 'GCD convention: 0 and 0', mode: 'gcd', a: ['0','0'], b: ['0','0'], note: 'See the explicit gcd(0, 0) = 0 convention and its certificate.' },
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
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}
function paragraph(parent, text, className) { const p = node('p', text, className); parent.append(p); return p; }
function bracket(z) { return `(${format(z)})`; }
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
      $('input-preview').textContent = `α = ${format(a)}; β = ${format(b)}`;
    } else $('input-preview').textContent = `z = ${format(a)}`;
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
  state.shown = 0;
  state.selected = 0;
  $('result-content').hidden = true;
  $('empty-result').hidden = false;
  $('lattice-panel').hidden = true;
  $('copy-fallback').hidden = true;
  $('export-status').textContent = '';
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
  $('alpha-legend').textContent = mode === 'gcd' ? 'First number · α = a + bi' : 'Number to factor · z = a + bi';
  $('mode-description').textContent = mode === 'gcd'
    ? 'Enter two Gaussian integers. Find a greatest common divisor and coefficients that certify it.'
    : 'Enter one nonzero Gaussian integer. Find its prime factors, leading unit, and exact division steps.';
  $('input-limit').textContent = mode === 'gcd'
    ? 'GCD: at most 100 decimal digits in each coordinate.'
    : 'Factorization: |a| and |b| must each be at most 1,000,000.';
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
function factorExpression(result) {
  if (!result.factors.length) return `${format(result.unit)} (a unit; empty prime product)`;
  const terms = [];
  if (!eq(result.unit, G(1n))) terms.push(bracket(result.unit));
  for (const { prime, exponent } of result.factors) terms.push(`${bracket(prime)}${exponent === 1n ? '' : `^${exponent}`}`);
  return terms.join(' × ');
}
function renderFactorExpression(parent, result) {
  if (!result.factors.length) { parent.textContent = `${format(result.unit)} (a unit)`; return; }
  let added = false;
  if (!eq(result.unit, G(1n))) { parent.append(document.createTextNode(bracket(result.unit))); added = true; }
  for (const { prime, exponent } of result.factors) {
    if (added) parent.append(document.createTextNode(' × '));
    parent.append(document.createTextNode(bracket(prime)));
    if (exponent !== 1n) parent.append(node('sup', exponent.toString()));
    added = true;
  }
}
function normFactorExpression(factors) {
  return factors.length ? factors.map(({prime, exponent}) => `${prime}${exponent === 1n ? '' : `^${exponent}`}`).join(' × ') : '1';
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
  $('result-title').textContent = operation === 'gcd' ? 'A GCD you can verify.' : 'The prime factors, with the unit.';
  const summary = node('div', undefined, 'summary-box');
  if (operation === 'gcd') {
    paragraph($('result-summary'), `Inputs: α = ${format(result.alpha)}; β = ${format(result.beta)}`, 'help equation');
    paragraph(summary, result.bothZero ? 'Explicit both-zero convention' : 'Canonical greatest common divisor', 'summary-label');
    paragraph(summary, `d = ${format(result.gcd)}`, 'summary-answer');
    $('result-summary').append(summary);
    const cert = $('certificate-panel');
    cert.append(node('h3', 'Bézout certificate'));
    paragraph(cert, `s = ${format(result.s)}; t = ${format(result.t)}`, 'equation');
    paragraph(cert, `${bracket(result.s)}${bracket(result.alpha)} + ${bracket(result.t)}${bracket(result.beta)} = ${format(result.gcd)}`, 'equation');
    paragraph(cert, 'The linear combination equals d exactly.', 'check-line');
    if (result.bothZero) {
      paragraph(cert, 'Both inputs are zero. We display gcd(0, 0) = 0, with 1·0 + 0·0 = 0. No division by zero is performed.', 'help');
    } else {
      paragraph(cert, `α/d = ${format(divExact(result.alpha, result.gcd))}; β/d = ${format(divExact(result.beta, result.gcd))}. Both quotients lie in ℤ[i].`, 'check-line');
      paragraph(cert, `Raw GCD ${bracket(result.rawGcd)} × normalization unit ${bracket(result.normalizationUnit)} = ${format(result.gcd)}. Both Bézout coefficients were multiplied by the same unit.`, 'help');
    }
  } else {
    paragraph($('result-summary'), `Input: z = ${format(result.input)}`, 'help equation');
    paragraph(summary, 'Exact prime factorization', 'summary-label');
    const answer = node('p', undefined, 'summary-answer'); renderFactorExpression(answer, result); summary.append(answer);
    $('result-summary').append(summary);
    const cert = $('certificate-panel');
    cert.append(node('h3', 'Reconstruction certificate'));
    paragraph(cert, `${factorExpression(result)} = ${format(reconstruct(result))}`, 'equation');
    paragraph(cert, `Exact multiplication reconstructs ${format(result.input)}.`, 'check-line');
    paragraph(cert, `Leading unit: ${format(result.unit)}. Its norm is ${norm(result.unit)}.`, 'check-line');
    const productOfNorms = result.factors.reduce((v, {prime, exponent}) => v * norm(prime) ** exponent, norm(result.unit));
    if (productOfNorms !== result.norm) throw new Error('The norm product failed.');
    paragraph(cert, `Product of factor norms = ${productOfNorms} = N(z). Norm agreement supports the exact product check above.`, 'check-line');
    if (!result.factors.length) paragraph(cert, 'The input is a unit, so there are no prime factors to remove. An empty product is 1; the leading unit retains the input.', 'help');
    renderPrimeCases(result);
  }
  renderTrace();
}
function renderPrimeCases(result) {
  const panel = $('prime-panel');
  panel.className = 'prime-section';
  panel.append(node('h3', 'Start from the ordinary integer norm'));
  paragraph(panel, `N(z) = ${result.norm} = ${normFactorExpression(result.normFactors)}`, 'equation');
  if (!result.primeCases.length) return;
  const scroll = node('div', undefined, 'table-scroll'); scroll.tabIndex = 0; scroll.setAttribute('aria-label', 'Rational prime cases, scroll horizontally if needed');
  const table = node('table');
  const caption = node('caption', 'Prime cases and Gaussian candidates'); caption.className = 'sr-only'; table.append(caption);
  const head = node('thead'), row = node('tr');
  for (const title of ['Rational prime','Behavior','Gaussian candidates']) { const th = node('th', title); th.scope = 'col'; row.append(th); }
  head.append(row); table.append(head);
  const body = node('tbody');
  for (const part of result.primeCases) {
    const tr = node('tr');
    tr.append(node('td', `${part.rationalPrime} (norm exponent ${part.normExponent})`));
    tr.append(node('td', part.kind === 'ramified' ? '2 ramifies' : part.kind === 'inert' ? 'p ≡ 3 mod 4: stays prime' : 'p ≡ 1 mod 4: splits'));
    const td = node('td');
    for (const prime of part.candidates) {
      const actual = result.factors.find(entry => eq(entry.prime, prime));
      td.append(node('div', `${format(prime)} → exponent ${actual ? actual.exponent : 0n}`));
    }
    tr.append(td); body.append(tr);
  }
  table.append(body); scroll.append(table); panel.append(scroll);
  paragraph(panel, 'Both conjugate candidates are checked when a prime splits. Exponent 0 means that candidate did not divide the input. The norm exponent alone does not determine the two Gaussian exponents.', 'help');
}
function renderTrace() {
  if (!state.last) return;
  const { operation, result } = state.last;
  const total = result.steps.length;
  state.shown = Math.max(0, Math.min(state.shown, total));
  $('trace-title').textContent = operation === 'gcd' ? 'Follow the Euclidean divisions' : 'Follow the exact prime divisions';
  $('trace-progress').textContent = total ? `${state.shown} of ${total} ${total === 1 ? 'step' : 'steps'} shown. Exports always include every step.` : 'No division steps are needed for this input.';
  $('next-step').disabled = state.shown >= total;
  $('all-steps').disabled = state.shown >= total;
  $('restart-steps').disabled = state.shown === 0;
  const list = $('trace-list'); list.replaceChildren();
  if (!total) {
    paragraph(list, operation === 'gcd'
      ? (result.bothZero ? 'There is no nonzero divisor. The both-zero convention is stated above.' : 'The second input is zero. Normalize the first input and retain its Bézout coefficient.')
      : 'There are no prime factors to divide out of a unit.', 'help');
  } else if (!state.shown) paragraph(list, 'Choose “Reveal next step” to start, or “Show all” to read the complete trace.', 'help');
  for (let i = 0; i < state.shown; i++) {
    const step = result.steps[i];
    const card = node('article', undefined, 'step-card');
    if (operation === 'gcd' && i === state.selected) card.classList.add('selected');
    const top = node('div', undefined, 'step-top');
    top.append(node('span', `Step ${i + 1}`, 'step-index'));
    if (operation === 'gcd') {
      const inspect = node('button', 'View lattice', 'btn btn-quiet btn-small'); inspect.type = 'button';
      inspect.setAttribute('aria-label', `View the quotient lattice for division step ${i + 1}`);
      inspect.addEventListener('click', () => {
        state.selected = i; renderTrace();
        $('lattice-title').focus({ preventScroll: true });
        const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        $('lattice-panel').scrollIntoView({ behavior, block: 'nearest' });
      }); top.append(inspect);
    }
    card.append(top);
    if (operation === 'gcd') {
      paragraph(card, `${bracket(step.dividend)} = ${bracket(step.quotient)}${bracket(step.divisor)} + ${bracket(step.remainder)}`, 'equation');
      paragraph(card, `Choose q = ${format(step.quotient)}; then r = ${format(step.remainder)}.`, 'help');
      paragraph(card, `N(r) = ${norm(step.remainder)} < ${norm(step.divisor)} = N(w).`, 'check-line');
      paragraph(card, `Remainder certificate: ${bracket(step.s)}α + ${bracket(step.t)}β = ${format(step.remainder)}.`, 'help equation');
      if (isZero(step.remainder)) paragraph(card, 'The remainder is zero. The divisor in this row is the last nonzero remainder, so it is the raw GCD.', 'help');
    } else {
      paragraph(card, `${bracket(step.dividend)} = ${bracket(step.prime)}${bracket(step.quotient)}`, 'equation');
      paragraph(card, `Divide exactly by ${format(step.prime)}. Remaining quotient: ${format(step.quotient)}.`, 'help');
      paragraph(card, `${norm(step.dividend)} = ${norm(step.prime)} × ${norm(step.quotient)} (norms).`, 'check-line');
      if (i === total - 1) paragraph(card, `The remaining quotient is the unit ${format(result.unit)}. Nothing further can be factored into Gaussian primes.`, 'help');
    }
    list.append(card);
  }
  if (operation === 'gcd' && state.shown > 0) {
    if (state.selected >= state.shown) state.selected = state.shown - 1;
    renderLattice(result.steps[state.selected], state.selected);
  } else $('lattice-panel').hidden = true;
}
function rational(numerator, denominator) {
  let a = abs(numerator), b = denominator;
  while (b) [a,b] = [b, a % b];
  const divisor = a || 1n;
  const top = numerator / divisor, bottom = denominator / divisor;
  return bottom === 1n ? top.toString() : `${top}/${bottom}`;
}
function svgNode(tag, attrs = {}, text) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key,value] of Object.entries(attrs)) element.setAttribute(key, String(value));
  if (text !== undefined) element.textContent = text;
  return element;
}
function renderLattice(step, index) {
  const host = $('lattice-drawing'); host.replaceChildren();
  $('lattice-panel').hidden = false;
  $('lattice-title').textContent = `Why this quotient? · Step ${index + 1}`;
  const xText = rational(step.A, step.D), yText = rational(step.B, step.D);
  $('lattice-equation').textContent = `z/w has real coordinate ${xText} and imaginary coordinate ${yText}. Chosen q = ${format(step.quotient)}.`;
  // ONLY the bounded offsets are approximated for the drawing. Never use these Numbers in arithmetic.
  const dxN = step.A - step.quotient.re * step.D;
  const dyN = step.B - step.quotient.im * step.D;
  const dx = Number((1_000_000n * dxN) / step.D) / 1_000_000;
  const dy = Number((1_000_000n * dyN) / step.D) / 1_000_000;
  const svg = svgNode('svg', { viewBox: '0 0 440 316', role: 'img', 'aria-labelledby': 'lattice-svg-title lattice-svg-desc' });
  svg.append(svgNode('title', { id: 'lattice-svg-title' }, 'Nearest Gaussian lattice point for this division'));
  svg.append(svgNode('desc', { id: 'lattice-svg-desc' }, `The grid is centered at q = ${format(step.quotient)}. The exact real offset is ${rational(dxN,step.D)} and the imaginary offset is ${rational(dyN,step.D)}. Both have absolute value at most one half.`));
  const cx = 220, cy = 146, unit = 60;
  svg.append(svgNode('rect', { x: cx - unit/2, y: cy - unit/2, width: unit, height: unit, fill: '#e2f0eb', stroke: '#8db7a9', 'stroke-dasharray': '4 4' }));
  for (let offset = -2; offset <= 2; offset++) {
    const x = cx + offset*unit, y = cy + offset*unit;
    svg.append(svgNode('line', { x1: x, y1: cy-2*unit, x2: x, y2: cy+2*unit, stroke: offset ? '#d9e4e7' : '#9db6c0', 'stroke-width': offset ? 1 : 1.4 }));
    svg.append(svgNode('line', { x1: cx-2*unit, y1: y, x2: cx+2*unit, y2: y, stroke: offset ? '#d9e4e7' : '#9db6c0', 'stroke-width': offset ? 1 : 1.4 }));
    svg.append(svgNode('text', { x, y: cy+2*unit+17, fill:'#627c89', 'font-size':10, 'text-anchor':'middle' }, offset.toString()));
    if (offset) svg.append(svgNode('text', { x:cx-2*unit-10, y:cy-offset*unit+3, fill:'#627c89', 'font-size':10, 'text-anchor':'end' }, offset.toString()));
    for (let j = -2; j <= 2; j++) svg.append(svgNode('circle', { cx: x, cy:cy+j*unit, r:2.6, fill:'#90a8b3' }));
  }
  const px = cx+dx*unit, py = cy-dy*unit;
  svg.append(svgNode('line', { x1:cx,y1:cy,x2:px,y2:py,stroke:'#b46c4f','stroke-width':2,'stroke-dasharray':'3 3' }));
  svg.append(svgNode('circle', { cx,cy,r:5,fill:'#126e72' }));
  svg.append(svgNode('circle', { cx:px,cy:py,r:7,fill:'none',stroke:'#a85235','stroke-width':2.5 }));
  const exact = dxN===0n && dyN===0n;
  svg.append(svgNode('text', { x:cx-12,y:cy+18,fill:'#126e72','font-size':12,'text-anchor':'end','font-weight':700 }, exact ? 'q = z/w' : 'q'));
  if (!exact) svg.append(svgNode('text', { x:px+11,y:py-10,fill:'#9d462a','font-size':12,'font-weight':700 }, 'z/w'));
  svg.append(svgNode('text', { x:cx+2*unit+9,y:cy+4,fill:'#627c89','font-size':10 }, 'real'));
  svg.append(svgNode('text', { x:cx+8,y:15,fill:'#627c89','font-size':10 }, 'imaginary'));
  svg.append(svgNode('text', { x:cx,y:308,fill:'#627c89','font-size':10,'text-anchor':'middle' }, 'Offsets relative to q · each grid spacing is 1'));
  host.append(svg);
  $('lattice-explanation').textContent = `Exact offsets from q: real ${rational(dxN,step.D)}, imaginary ${rational(dyN,step.D)}. Each has absolute value at most 1/2, so N(r) ≤ N(w)/2 < N(w). The drawing uses a bounded approximation; every calculation and label above uses exact integers and fractions.`;
}
function transcript() {
  if (!state.last) return '';
  const { operation, result } = state.last;
  const lines = ['GAUSSIAN INTEGER TUTOR', 'Exact calculation transcript', ''];
  if (operation === 'gcd') {
    lines.push(`Operation: extended Euclidean algorithm`, `alpha = ${format(result.alpha)}`, `beta = ${format(result.beta)}`, '', `Canonical GCD: ${format(result.gcd)}`, `s = ${format(result.s)}`, `t = ${format(result.t)}`, `${bracket(result.s)}${bracket(result.alpha)} + ${bracket(result.t)}${bracket(result.beta)} = ${format(result.gcd)}`, '');
    if (result.bothZero) lines.push('Both-zero convention: gcd(0,0)=0. The displayed certificate is valid; no division by zero is performed.');
    else lines.push(`alpha/d = ${format(divExact(result.alpha,result.gcd))}`, `beta/d = ${format(divExact(result.beta,result.gcd))}`, `Raw GCD: ${format(result.rawGcd)}; normalization unit: ${format(result.normalizationUnit)}`, 'Both Bezout coefficients are multiplied by the normalization unit.');
    lines.push('', 'COMPLETE DIVISION TRACE');
    if (!result.steps.length) lines.push('No division steps are needed.');
    result.steps.forEach((step,i) => lines.push('', `Step ${i+1}: ${bracket(step.dividend)} = ${bracket(step.quotient)}${bracket(step.divisor)} + ${bracket(step.remainder)}`, `Exact complex quotient coordinates: ${rational(step.A,step.D)}, ${rational(step.B,step.D)}`, `N(remainder) = ${norm(step.remainder)} < ${norm(step.divisor)} = N(divisor)`, `Remainder certificate: ${bracket(step.s)}alpha + ${bracket(step.t)}beta = ${format(step.remainder)}`));
    lines.push('', 'CHECKS: Every division identity and strict norm inequality holds. The final Bezout identity and common divisibility hold (with the stated both-zero convention).');
  } else {
    lines.push('Operation: Gaussian prime factorization', `z = ${format(result.input)}`, `N(z) = ${result.norm} = ${normFactorExpression(result.normFactors)}`, '', `${format(result.input)} = ${factorExpression(result)}`, `Leading unit: ${format(result.unit)}`, '', 'RATIONAL PRIME CASES');
    if (!result.primeCases.length) lines.push('The input is a unit. No prime cases or divisions are needed.');
    for (const part of result.primeCases) lines.push(`${part.rationalPrime}: ${part.kind}; exponent in norm ${part.normExponent}; candidates ${part.candidates.map(format).join(', ')}`);
    lines.push('', 'COMPLETE EXACT-DIVISION TRACE');
    result.steps.forEach((step,i) => lines.push(`Step ${i+1}: ${bracket(step.dividend)} = ${bracket(step.prime)}${bracket(step.quotient)}; norms ${norm(step.dividend)} = ${norm(step.prime)} * ${norm(step.quotient)}`));
    lines.push('', `CHECK: Reconstructed exactly ${format(reconstruct(result))}. The remaining factor is the unit ${format(result.unit)}.`);
  }
  lines.push('', 'CONVENTIONS', 'Canonical associates have positive real part and nonnegative imaginary part.', 'Worked Euclidean division rounds exact half-integer ties toward positive infinity.', 'Other valid Euclidean quotients, associate GCDs, and Bezout coefficients can also be correct.', '', 'Examples and mathematical background: supplied abstract algebra Lectures 15, 20, and 21; HW7; Quiz4; Midterm2prep.', 'Website starter prepared with ChatGPT assistance. All arithmetic runs in the browser.');
  return lines.join('\n');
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
  state.printSnapshot = { shown: state.shown, selected: state.selected };
  state.shown = state.last.result.steps.length;
  state.selected = 0;
  renderTrace();
}
function afterPrint() {
  if (!state.printSnapshot) return;
  state.shown = state.printSnapshot.shown; state.selected = state.printSnapshot.selected;
  state.printSnapshot = null; renderTrace();
}

for (const [index, example] of examples.entries()) {
  const option = node('option', example.label); option.value = String(index); $('example-select').append(option);
}
$('load-example').addEventListener('click', () => {
  const example = examples[Number($('example-select').value)];
  setMode(example.mode);
  $('alpha-re').value = example.a[0]; $('alpha-im').value = example.a[1];
  if (example.b) { $('beta-re').value = example.b[0]; $('beta-im').value = example.b[1]; }
  $('example-note').textContent = example.note;
  updatePreview();
  setStatus(`Example loaded. Choose “${$('calculate-button').textContent}” to run it.`);
  $('calculate-button').focus();
});
for (const button of document.querySelectorAll('[data-mode]')) button.addEventListener('click', () => setMode(button.dataset.mode));
for (const id of ['alpha-re','alpha-im','beta-re','beta-im']) $(id).addEventListener('input', () => {
  $(id).removeAttribute('aria-invalid'); $(`${id}-error`).hidden = true; updatePreview();
});
$('calculator-form').addEventListener('submit', calculate);
$('cancel-button').addEventListener('click', cancelCalculation);
$('next-step').addEventListener('click', () => { if (!state.last) return; state.selected = state.shown; state.shown++; renderTrace(); });
$('all-steps').addEventListener('click', () => { if (!state.last) return; state.shown = state.last.result.steps.length; if (state.selected >= state.shown) state.selected = 0; renderTrace(); });
$('restart-steps').addEventListener('click', () => { state.shown = 0; state.selected = 0; renderTrace(); });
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

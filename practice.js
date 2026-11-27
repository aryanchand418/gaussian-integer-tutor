/** Guided practice. All mathematics is exact; this module uses no network or storage. */
import { G, norm, format, parseInteger, divRem, divExact, egcd, checkDivision, checkBezout } from './gaussian.js';
const question = (mode, values) => Object.freeze({ mode, ...values });
export const PRACTICE_QUESTIONS = Object.freeze({
  norm: Object.freeze([
    question('norm', { z: G(3n, 4n) }), question('norm', { z: G(-5n, 2n) }),
    question('norm', { z: G(0n) }), question('norm', { z: G(0n, -1n) }),
    question('norm', { z: G(6n, -8n) })
  ]),
  division: Object.freeze([
    question('division', { z: G(7n, 5n), w: G(3n, 2n) }),
    question('division', { z: G(1n), w: G(1n, 1n) }),
    question('division', { z: G(35n, 5n), w: G(12n, -12n) }),
    question('division', { z: G(2n, 1n), w: G(5n, -1n) }),
    question('division', { z: G(-3n, 2n), w: G(0n, -1n) })
  ]),
  certificate: Object.freeze([
    question('certificate', { alpha: G(10n, -20n), beta: G(22n, 1n) }),
    question('certificate', { alpha: G(35n, 5n), beta: G(12n, -12n) }),
    question('certificate', { alpha: G(7n, 5n), beta: G(3n, 2n) }),
    question('certificate', { alpha: G(0n), beta: G(5n, -5n) }),
    question('certificate', { alpha: G(1n), beta: G(2n, 3n) })
  ])
});
const MODE_NAMES = { norm: 'Norms', division: 'Euclidean division', certificate: 'GCD and Bézout certificates' };
const FIELDS = { norm: ['answer'], division: ['qRe', 'qIm', 'rRe', 'rIm'], certificate: ['dRe', 'dIm', 'sRe', 'sIm', 'tRe', 'tIm'] };

/** Pure parser and feedback decisions shared by the interface and its tests. */
export function evaluatePracticeAnswer(current, rawAnswers) {
  const keys = FIELDS[current.mode];
  if (!keys) throw new TypeError('Unknown practice mode.');
  const values = {}, errors = [];
  for (const key of keys) {
    try { values[key] = parseInteger(rawAnswers[key] ?? ''); }
    catch (error) { errors.push({ key, message: error.message }); }
  }
  if (errors.length) return { ok: false, reason: 'input', errors,
    message: 'Please correct the marked fields. Enter whole-number coordinates, including 0 when needed.' };
  if (current.mode === 'norm') {
    if (values.answer === norm(current.z)) return { ok: true, reason: 'valid', message: 'Correct. The norm is the sum of the squares of the two coordinates.' };
    return { ok: false, reason: 'norm', message: values.answer < 0n
      ? 'A norm cannot be negative. Square each signed coordinate, then add the two squares.'
      : 'Try again. Use a² + b²; the norm is the squared distance, so do not take a square root.' };
  }
  if (current.mode === 'division') {
    const result = checkDivision(current.z, current.w, G(values.qRe, values.qIm), G(values.rRe, values.rIm));
    const messages = {
      valid: 'Correct. Your quotient and remainder satisfy both z = qw + r and N(r) < N(w). Any pair meeting both conditions is accepted.',
      identity: 'The product and remainder do not reconstruct z. Multiply your q by w, then compute r = z − qw.',
      'norm-bound': 'Your identity is correct, but the remainder norm is not smaller than the divisor norm. Try a nearer lattice point for q.',
      'zero-divisor': 'Division by zero is not allowed. This question needs a nonzero divisor.'
    };
    return { ...result, message: messages[result.reason] };
  }
  const result = checkBezout(current.alpha, current.beta, G(values.dRe, values.dIm), G(values.sRe, values.sIm), G(values.tRe, values.tIm));
  const messages = {
    valid: 'Correct. Your d divides both inputs and equals sα + tβ, so it is a GCD. Associates and different valid Bézout coefficients are accepted.',
    certificate: 'Your coefficients do not give the stated d. Multiply sα and tβ separately, then add them.',
    'not-common-divisor': 'The linear combination is correct, but d does not divide both inputs. A Bézout identity alone is not a GCD certificate.',
    'zero-gcd': 'These inputs are not both zero, so d cannot be zero. Find their last nonzero Euclidean remainder.'
  };
  return { ...result, message: messages[result.reason] };
}

export function practiceSolution(current) {
  if (current.mode === 'norm') {
    const { z } = current;
    return [`N(${format(z)}) = (${z.re})² + (${z.im})² = ${z.re * z.re} + ${z.im * z.im} = ${norm(z)}.`,
      'The norm is a nonnegative integer. N(0) = 0, and each unit ±1 or ±i has norm 1.'];
  }
  if (current.mode === 'division') {
    const { z, w } = current;
    const { quotient: q, remainder: r, A, B, D } = divRem(z, w);
    return [
      `The exact quotient z/w has real coordinate ${A}/${D} and imaginary coordinate ${B}/${D}. Rounding each coordinate gives one valid choice q = ${format(q)}.`,
      `r = z − qw = ${format(r)}. Therefore (${format(z)}) = (${format(q)})(${format(w)}) + (${format(r)}).`,
      `N(r) = ${norm(r)} < ${norm(w)} = N(w). Other choices are also accepted when the identity and strict norm inequality both hold.`
    ];
  }
  const { alpha, beta } = current, { gcd: d, s, t } = egcd(current.alpha, current.beta);
  return [
    `One GCD is d = ${format(d)}. A certificate is (${format(s)})(${format(alpha)}) + (${format(t)})(${format(beta)}) = ${format(d)}.`,
    `Common divisibility: α/d = ${format(divExact(alpha, d))} and β/d = ${format(divExact(beta, d))}; both quotients are Gaussian integers.`,
    'The linear-combination identity and common divisibility together prove that d is a GCD. Multiplying d, s, and t by the same unit gives another valid certificate.'
  ];
}
function hintsFor(current) {
  if (current.mode === 'norm') return [
    'For z = a + bi, the norm is N(z) = a² + b². Squaring a negative coordinate makes its contribution nonnegative.',
    `Use a = ${current.z.re} and b = ${current.z.im}. Compute (${current.z.re})² and (${current.z.im})², then add.`
  ];
  if (current.mode === 'division') {
    const { A, B, D } = divRem(current.z, current.w);
    return [
      'Compute z/w by multiplying the numerator and denominator by the conjugate of w. Choose a nearby Gaussian integer q, then set r = z − qw.',
      `The exact real and imaginary coordinates of z/w are ${A}/${D} and ${B}/${D}. Round these to integers, calculate the remainder, and compare its norm with ${norm(current.w)}.`
    ];
  }
  return [
    'Use the Euclidean algorithm on α and β. The last nonzero remainder is a GCD; track or back-substitute the divisions to express it as sα + tβ.',
    'Check three claims separately: d divides α, d divides β, and sα + tβ equals d. If you multiply a raw GCD by a unit, multiply both coefficients by that same unit.'
  ];
}
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

/** Mount one complete practice panel. Call once for the page's practice container. */
export function mountPractice(rootElement) {
  rootElement.replaceChildren();
  let mode = 'norm';
  const positions = { norm: 0, division: 0, certificate: 0 };
  const controls = element('div', undefined, 'form-grid');
  const modeField = element('div', undefined, 'field');
  const modeLabel = element('label', 'Choose a practice skill');
  modeLabel.htmlFor = 'practice-mode';
  const modeSelect = element('select'); modeSelect.id = 'practice-mode';
  for (const [value, label] of Object.entries(MODE_NAMES)) {
    const option = element('option', label); option.value = value; modeSelect.append(option);
  }
  modeField.append(modeLabel, modeSelect); controls.append(modeField);
  const next = element('button', 'Next question', 'btn btn-secondary');
  next.type = 'button'; controls.append(next);
  const guidance = element('p', 'Enter signed whole numbers only, with at most 100 digits per coordinate. Enter 0 for a zero coordinate. Questions cycle through a fixed set of five in each skill.', 'help');
  guidance.id = 'practice-input-help';
  const content = element('div'); rootElement.append(controls, guidance, content);

  function renderQuestion(focusHeading = false) {
    const current = PRACTICE_QUESTIONS[mode][positions[mode]];
    const title = element('h3', `${MODE_NAMES[mode]} · Question ${positions[mode] + 1} of ${PRACTICE_QUESTIONS[mode].length}`);
    title.id = 'practice-question-title'; title.tabIndex = -1;
    const questionPanel = element('div', undefined, 'practice-question'); questionPanel.append(title);
    let prompt;
    if (mode === 'norm') prompt = `Find N(z) for z = ${format(current.z)}.`;
    else if (mode === 'division') prompt = `Let z = ${format(current.z)} and w = ${format(current.w)}. Find Gaussian integers q and r with z = qw + r and N(r) < N(w).`;
    else prompt = `Let α = ${format(current.alpha)} and β = ${format(current.beta)}. Give a GCD d and Gaussian integers s, t such that d = sα + tβ.`;
    questionPanel.append(element('p', prompt, 'equation'));
    const form = element('form', undefined, 'practice-answer'); form.noValidate = true;
    form.setAttribute('aria-labelledby', title.id);
    const inputs = new Map(), errorNodes = new Map();
    const grid = element('div', undefined, 'form-grid');
    function addField(target, key, label, numeric = false) {
      const field = element('div', undefined, 'field'), id = `practice-${key}`;
      const fieldLabel = element('label', label); fieldLabel.htmlFor = id;
      const input = element('input'); input.type = 'text'; input.id = id; input.name = key;
      input.inputMode = numeric ? 'numeric' : 'text'; input.autocomplete = 'off'; input.spellcheck = false;
      input.setAttribute('autocapitalize', 'off');
      const error = element('span', '', 'field-error'); error.id = `${id}-error`;
      input.setAttribute('aria-describedby', `practice-input-help ${error.id}`);
      field.append(fieldLabel, input, error); target.append(field);
      inputs.set(key, input); errorNodes.set(key, error);
    }
    function addGaussian(prefix, label) {
      const group = element('fieldset'); group.append(element('legend', label));
      const pair = element('div', undefined, 'input-pair');
      addField(pair, `${prefix}Re`, `${prefix} real part`); addField(pair, `${prefix}Im`, `${prefix} imaginary part`);
      group.append(pair); grid.append(group);
    }
    if (mode === 'norm') addField(grid, 'answer', 'Your answer for N(z)', true);
    else if (mode === 'division') { addGaussian('q', 'Quotient q'); addGaussian('r', 'Remainder r'); }
    else { addGaussian('d', 'Proposed GCD d'); addGaussian('s', 'Coefficient s of α'); addGaussian('t', 'Coefficient t of β'); }
    const actions = element('div', undefined, 'practice-actions');
    const check = element('button', 'Check answer', 'btn btn-primary'); check.type = 'submit';
    const hint = element('button', 'Hint', 'btn btn-secondary'); hint.type = 'button';
    const show = element('button', 'Show solution', 'btn btn-secondary'); show.type = 'button';
    show.setAttribute('aria-expanded', 'false'); show.setAttribute('aria-controls', 'practice-solution');
    actions.append(check, hint, show);
    const feedback = element('p', '', 'feedback');
    feedback.setAttribute('role', 'status'); feedback.setAttribute('aria-live', 'polite'); feedback.setAttribute('aria-atomic', 'true');
    const hintPanel = element('div', undefined, 'callout'); hintPanel.hidden = true; hintPanel.setAttribute('aria-live', 'polite');
    const solution = element('div', undefined, 'callout'); solution.id = 'practice-solution'; solution.hidden = true;
    solution.append(element('h4', 'Worked solution'));
    for (const paragraph of practiceSolution(current)) solution.append(element('p', paragraph));
    form.append(grid, actions, feedback, hintPanel, solution); content.replaceChildren(questionPanel, form);
    let hintsShown = 0;
    form.addEventListener('submit', event => {
      event.preventDefault();
      for (const [key, input] of inputs) { input.removeAttribute('aria-invalid'); errorNodes.get(key).textContent = ''; }
      const answers = Object.fromEntries([...inputs].map(([key, input]) => [key, input.value]));
      const result = evaluatePracticeAnswer(current, answers);
      feedback.textContent = result.message; feedback.dataset.tone = result.ok ? 'success' : 'error';
      if (result.errors) {
        for (const error of result.errors) { inputs.get(error.key).setAttribute('aria-invalid', 'true'); errorNodes.get(error.key).textContent = error.message; }
        inputs.get(result.errors[0].key).focus();
      }
    });
    form.addEventListener('input', event => {
      const key = event.target.name; if (!inputs.has(key)) return;
      event.target.removeAttribute('aria-invalid'); errorNodes.get(key).textContent = '';
      feedback.textContent = ''; delete feedback.dataset.tone;
    });
    hint.addEventListener('click', () => {
      const hints = hintsFor(current); if (hintsShown >= hints.length) return;
      hintPanel.hidden = false;
      hintPanel.replaceChildren(element('strong', `Hint ${hintsShown + 1} of ${hints.length}`), element('p', hints[hintsShown]));
      hintsShown += 1; hint.textContent = hintsShown < hints.length ? 'Next hint' : 'Hints shown';
      hint.disabled = hintsShown === hints.length;
    });
    show.addEventListener('click', () => {
      solution.hidden = !solution.hidden; show.textContent = solution.hidden ? 'Show solution' : 'Hide solution';
      show.setAttribute('aria-expanded', String(!solution.hidden));
    });
    if (focusHeading) title.focus();
  }
  modeSelect.addEventListener('change', () => { mode = modeSelect.value; renderQuestion(); });
  next.addEventListener('click', () => { positions[mode] = (positions[mode] + 1) % PRACTICE_QUESTIONS[mode].length; renderQuestion(true); });
  renderQuestion();
}

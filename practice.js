/** Guided practice. All mathematics is exact; this module uses no network or storage. */
import { G, norm, format, parseInteger, divRem, divExact, egcd, checkDivision, checkBezout } from './gaussian.js';
import { setRichText, inlineMath as M, displayMath as D, texGaussian as T, texFraction as F, texParen as P } from './math.js';
import { FACTOR_PRACTICE_QUESTIONS, FACTOR_MODE_NAMES, isFactorPractice,
  evaluateFactorPracticeAnswer, factorPracticePrompt, factorPracticeHints,
  factorPracticeSolution, factorPracticeSolutionMath, factorPracticeFields,
  factorPracticeGuidance } from './factor-practice.js';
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
  ]),
  ...FACTOR_PRACTICE_QUESTIONS
});
const MODE_NAMES = { norm: 'Norms', division: 'Euclidean division', certificate: 'GCD and Bézout certificates', ...FACTOR_MODE_NAMES };
const FIELDS = { norm: ['answer'], division: ['qRe', 'qIm', 'rRe', 'rIm'], certificate: ['dRe', 'dIm', 'sRe', 'sIm', 'tRe', 'tIm'] };

/** Pure parser and feedback decisions shared by the interface and its tests. */
export function evaluatePracticeAnswer(current, rawAnswers) {
  if (isFactorPractice(current)) return evaluateFactorPracticeAnswer(current,rawAnswers);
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
  if (isFactorPractice(current)) return factorPracticeSolution(current);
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
/** Typeset versions are separate so the plain-text solution API stays readable. */
export function practiceSolutionMath(current) {
  if (isFactorPractice(current)) return factorPracticeSolutionMath(current);
  if (current.mode === 'norm') {
    const { z } = current;
    return [D(`\\begin{aligned}N${P(z)} &= (${z.re})^2 + (${z.im})^2\\\\&= ${z.re*z.re}+${z.im*z.im}\\\\&= ${norm(z)}.\\end{aligned}`),
      `The norm is a nonnegative integer. ${M('N(0)=0')}, and each unit ${M('\\pm1')} or ${M('\\pm\\mathrm{i}')} has norm ${M('1')}.`];
  }
  if (current.mode === 'division') {
    const { z, w } = current;
    const { quotient: q, remainder: r, A, B, D: denominator } = divRem(z,w);
    return [
      `The exact quotient ${M('z/w')} has real coordinate ${M(F(A,denominator))} and imaginary coordinate ${M(F(B,denominator))}. Rounding each coordinate gives one valid choice ${M(`q=${T(q)}`)}.`,
      D(`\\begin{aligned}r &= z-qw\\\\&= ${P(z)}-${P(q)}${P(w)}\\\\&= ${T(r)}.\\end{aligned}`),
      `Therefore ${D(`${P(z)}=${P(q)}${P(w)}+${P(r)}`)}`,
      `${M(`N(r)=${norm(r)}<${norm(w)}=N(w)`)}. Other choices are also accepted when the identity and strict norm inequality both hold.`
    ];
  }
  const { alpha, beta } = current, { gcd: d, s, t } = egcd(alpha,beta);
  return [
    `One GCD is ${M(`d=${T(d)}`)}. A certificate is ${D(`\\begin{aligned}s\\alpha+t\\beta &= ${P(s)}${P(alpha)}\\\\&\\quad+${P(t)}${P(beta)}\\\\&= ${T(d)}.\\end{aligned}`)}`,
    `Common divisibility: ${M(`\\frac{\\alpha}{d}=${T(divExact(alpha,d))}`)} and ${M(`\\frac{\\beta}{d}=${T(divExact(beta,d))}`)}; both quotients are Gaussian integers.`,
    `The linear-combination identity and common divisibility together prove that ${M('d')} is a GCD. Multiplying ${M('d')}, ${M('s')}, and ${M('t')} by the same unit gives another valid certificate.`
  ];
}
export function practicePrompt(current) {
  if (isFactorPractice(current)) return factorPracticePrompt(current);
  if (current.mode === 'norm') return `Find ${M('N(z)')} for ${M(`z=${T(current.z)}`)}.`;
  if (current.mode === 'division') return `Let ${M(`z=${T(current.z)}`)} and ${M(`w=${T(current.w)}`)}. Find Gaussian integers ${M('q')} and ${M('r')} with ${M('z=qw+r')} and ${M('N(r)<N(w)')}.`;
  return `Let ${M(`\\alpha=${T(current.alpha)}`)} and ${M(`\\beta=${T(current.beta)}`)}. Give a GCD ${M('d')} and Gaussian integers ${M('s,t')} such that ${M('d=s\\alpha+t\\beta')}.`;
}
export function practiceHints(current) {
  if (isFactorPractice(current)) return factorPracticeHints(current);
  if (current.mode === 'norm') return [
    `For ${M('z=a+b\\mathrm{i}')}, the norm is ${M('N(z)=a^2+b^2')}. Squaring a negative coordinate makes its contribution nonnegative.`,
    `Use ${M(`a=${current.z.re}`)} and ${M(`b=${current.z.im}`)}. Compute ${M(`(${current.z.re})^2`)} and ${M(`(${current.z.im})^2`)}, then add.`
  ];
  if (current.mode === 'division') {
    const { A, B, D } = divRem(current.z, current.w);
    return [
      `Compute ${M('z/w')} by multiplying the numerator and denominator by the conjugate of ${M('w')}. Choose a nearby Gaussian integer ${M('q')}, then set ${M('r=z-qw')}.`,
      `The exact real and imaginary coordinates of ${M('z/w')} are ${M(F(A,D))} and ${M(F(B,D))}. Round these to integers, calculate the remainder, and compare its norm with ${M(String(norm(current.w)))}.`
    ];
  }
  return [
    `Use the Euclidean algorithm on ${M('\\alpha')} and ${M('\\beta')}. The last nonzero remainder is a GCD; track or back-substitute the divisions to express it as ${M('s\\alpha+t\\beta')}.`,
    `Check three claims separately: ${M('d\\mid\\alpha')}, ${M('d\\mid\\beta')}, and ${M('s\\alpha+t\\beta=d')}. If you multiply a raw GCD by a unit, multiply both coefficients by that same unit.`
  ];
}
export function practiceFeedbackMath(current, result) {
  if (isFactorPractice(current)) return result.mathMessage ?? result.message;
  const messages = {
    division: {
      valid: `Correct. Your quotient and remainder satisfy both ${M('z=qw+r')} and ${M('N(r)<N(w)')}. Any pair meeting both conditions is accepted.`,
      identity: `The product and remainder do not reconstruct ${M('z')}. Multiply your ${M('q')} by ${M('w')}, then compute ${M('r=z-qw')}.`,
      'norm-bound': `Your identity is correct, but the remainder norm is not smaller than the divisor norm. Try a nearer lattice point for ${M('q')}.`
    },
    certificate: {
      valid: `Correct. Your ${M('d')} divides both inputs and equals ${M('s\\alpha+t\\beta')}, so it is a GCD. Associates and different valid Bézout coefficients are accepted.`,
      certificate: `Your coefficients do not give the stated ${M('d')}. Multiply ${M('s\\alpha')} and ${M('t\\beta')} separately, then add them.`,
      'not-common-divisor': `The linear combination is correct, but ${M('d')} does not divide both inputs. A Bézout identity alone is not a GCD certificate.`,
      'zero-gcd': `These inputs are not both zero, so ${M('d')} cannot be zero. Find their last nonzero Euclidean remainder.`
    }
  };
  if (current.mode === 'norm' && result.reason === 'norm' && result.message.startsWith('Try again.'))
    return `Try again. Use ${M('a^2+b^2')}; the norm is the squared distance, so do not take a square root.`;
  return messages[current.mode]?.[result.reason] ?? result.message;
}
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) setRichText(node, text);
  if (className) node.className = className;
  return node;
}

/** Mount one complete practice panel. Call once for the page's practice container. */
export function mountPractice(rootElement) {
  rootElement.replaceChildren();
  let mode = 'norm';
  const positions = Object.fromEntries(Object.keys(MODE_NAMES).map(mode=>[mode,0]));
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
    setRichText(guidance,isFactorPractice(current) ? factorPracticeGuidance(current)
      : 'Enter signed whole numbers only, with at most 100 digits per coordinate. Enter 0 for a zero coordinate. Questions cycle through a fixed set of five in each skill.');
    const title = element('h3', `${MODE_NAMES[mode]} · Question ${positions[mode] + 1} of ${PRACTICE_QUESTIONS[mode].length}`);
    title.id = 'practice-question-title'; title.tabIndex = -1;
    const questionPanel = element('div', undefined, 'practice-question'); questionPanel.append(title);
    questionPanel.append(element('p', practicePrompt(current), 'equation'));
    if(current.source) questionPanel.append(element('p', `Source: ${current.source}.`, 'help practice-source'));
    const form = element('form', undefined, 'practice-answer'); form.noValidate = true;
    form.setAttribute('aria-labelledby', title.id);
    const inputs = new Map(), errorNodes = new Map();
    const grid = element('div', undefined, 'form-grid');
    function addField(target, key, label, numeric = false) {
      const field = element('div', undefined, 'field'), id = `practice-${key}`;
      const fieldLabel = element('label', label); fieldLabel.htmlFor = id;
      const input = element('input'); input.type = 'text'; input.id = id; input.name = key;
      if (key === 'answer') input.setAttribute('aria-label', 'Your answer for the norm N(z)');
      input.inputMode = numeric ? 'numeric' : 'text'; input.autocomplete = 'off'; input.spellcheck = false;
      input.setAttribute('autocapitalize', 'off');
      const error = element('span', '', 'field-error'); error.id = `${id}-error`;
      input.setAttribute('aria-describedby', `practice-input-help ${error.id}`);
      field.append(fieldLabel, input, error); target.append(field);
      inputs.set(key, input); errorNodes.set(key, error);
    }
    function addGaussian(prefix, label, symbol = prefix) {
      const group = element('fieldset'); group.append(element('legend', label));
      const pair = element('div', undefined, 'input-pair');
      addField(pair, `${prefix}Re`, `${M(symbol)} real part`); addField(pair, `${prefix}Im`, `${M(symbol)} imaginary part`);
      const name = prefix.startsWith('f') ? `prime factor ${prefix.slice(1)}` : prefix;
      inputs.get(`${prefix}Re`).setAttribute('aria-label',`Real part of ${name}`);
      inputs.get(`${prefix}Im`).setAttribute('aria-label',`Imaginary part of ${name}`);
      group.append(pair); grid.append(group);
      return group;
    }
    function addChoice(key,label,options) {
      const field=element('div',undefined,'field practice-choice'),id=`practice-${key}`;
      const fieldLabel=element('label',label); fieldLabel.htmlFor=id;
      const input=element('select'); input.id=id;input.name=key;
      const empty=element('option','Choose an answer');empty.value='';input.append(empty);
      for(const item of options) {const option=element('option',item.label);option.value=item.value;input.append(option);}
      const error=element('span','','field-error');error.id=`${id}-error`;
      input.setAttribute('aria-describedby',`practice-input-help ${error.id}`);
      field.append(fieldLabel,input,error);grid.append(field);inputs.set(key,input);errorNodes.set(key,error);
    }
    if(isFactorPractice(current)) {
      for(const spec of factorPracticeFields(current)) {
        if(spec.kind==='choice') addChoice(spec.key,spec.label,spec.options);
        else {
          const group=addGaussian(spec.prefix,spec.label,spec.symbol);
          if(spec.when) {
            const control=inputs.get(spec.when.key);
            const update=()=>{group.hidden=control.value!==spec.when.value;};
            control.addEventListener('change',update);update();
          }
        }
      }
    }
    else if (mode === 'norm') addField(grid, 'answer', `Your answer for ${M('N(z)')}`, true);
    else if (mode === 'division') { addGaussian('q', `Quotient ${M('q')}`); addGaussian('r', `Remainder ${M('r')}`); }
    else { addGaussian('d', `Proposed GCD ${M('d')}`); addGaussian('s', `Coefficient ${M('s')} of ${M('\\alpha')}`); addGaussian('t', `Coefficient ${M('t')} of ${M('\\beta')}`); }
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
    for (const paragraph of practiceSolutionMath(current)) solution.append(element('p', paragraph));
    form.append(grid, actions, feedback, hintPanel, solution); content.replaceChildren(questionPanel, form);
    let hintsShown = 0;
    form.addEventListener('submit', event => {
      event.preventDefault();
      for (const [key, input] of inputs) { input.removeAttribute('aria-invalid'); errorNodes.get(key).textContent = ''; }
      const answers = Object.fromEntries([...inputs].map(([key, input]) => [key, input.value]));
      const result = evaluatePracticeAnswer(current, answers);
      setRichText(feedback, practiceFeedbackMath(current, result)); feedback.dataset.tone = result.ok ? 'success' : 'error';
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
      const hints = practiceHints(current); if (hintsShown >= hints.length) return;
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

/* Explanations for the exact arithmetic engine. Rendering never chooses an answer. */
import { G, ONE, ZERO, format, norm, eq, isZero, mul, sub, conj, normalize, integerSqrt,
  divisionNumerators, divExact, reconstruct } from './gaussian.js';
import { reduceFraction, gcdTeaching, normalizationTeaching } from './teaching.js';
import { setRichText, inlineMath, displayMath, texGaussian, texFraction, texParen } from './math.js';

const el = (tag, text, className) => {
  const item = document.createElement(tag);
  if (text !== undefined) setRichText(item, text);
  if (className) item.className = className;
  return item;
};
const p = (host, text, className) => { const item = el('p', text, className); host.append(item); return item; };
const b = value => `(${format(value)})`;
const integer = value => value < 0n ? `(${value})` : value.toString();
const fraction = (n, d) => reduceFraction(n, d).text;
const normLine = value => `${integer(value.re)}² + ${integer(value.im)}² = ${norm(value)}`;
const timesLine = (a, c) => `${b(a)}${b(c)} = [${integer(a.re)} × ${integer(c.re)} − ${integer(a.im)} × ${integer(c.im)}] + [${integer(a.re)} × ${integer(c.im)} + ${integer(a.im)} × ${integer(c.re)}]i = ${format(mul(a,c))}`;
const exactQuotient = (A, B, D) => `${fraction(A,D)} ${B < 0n ? '−' : '+'} (${fraction(B < 0n ? -B : B,D)})i`;
// The plain helpers above are retained for teachingTranscript. These parallel
// helpers author the visible mathematics explicitly, without parsing prose.
const math = inlineMath;
const display = displayMath;
const texInteger = value => value < 0n ? String.raw`\left(${value}\right)` : value.toString();
const texNormLine = value => String.raw`${texInteger(value.re)}^{2}+${texInteger(value.im)}^{2}=${norm(value)}`;
const texTimesLine = (a, c) => String.raw`\begin{aligned}
${texParen(a)}${texParen(c)}
&=\left[${texInteger(a.re)}\cdot${texInteger(c.re)}-${texInteger(a.im)}\cdot${texInteger(c.im)}\right]\\
&\quad+\left[${texInteger(a.re)}\cdot${texInteger(c.im)}+${texInteger(a.im)}\cdot${texInteger(c.re)}\right]\mathrm{i}\\
&=${texGaussian(mul(a,c))}
\end{aligned}`;
const texExactQuotient = (A, B, D) => String.raw`${texFraction(A,D)}${B < 0n ? '-' : '+'}${texFraction(B < 0n ? -B : B,D)}\mathrm{i}`;
const texCoordinate = value => texFraction(value.numerator, value.denominator);
function block(host, title) {
  const section = el('section', undefined, 'teaching-block');
  section.append(el('h4', title)); host.append(section); return section;
}
function disclosure(host, title, open = false) {
  const details = el('details', undefined, 'teaching-block');
  details.open = open;
  details.append(el('summary', title));
  const body = el('div', undefined, 'teaching-body');
  details.append(body); host.append(details); return body;
}
function proofLink(host, anchor, text) {
  const line = el('p', undefined, 'proof-link'); const link = el('a', text);
  link.href = `./proofs.html#${anchor}`; line.append(link); host.append(line);
}

function explainCandidatePrimality(host, candidate) {
  if (candidate.re !== 0n && candidate.im !== 0n) {
    p(host, `Prime check for ${math(texGaussian(candidate))}: both coordinates are nonzero, so use the off-axis case. Its norm is ${math(texNormLine(candidate))}, an ordinary prime. The classification theorem therefore proves that this candidate is Gaussian prime.`);
  } else {
    const coordinate = candidate.re === 0n ? candidate.im : candidate.re;
    const absolute = coordinate < 0n ? -coordinate : coordinate;
    p(host, `Prime check for ${math(texGaussian(candidate))}: exactly one coordinate is zero, so use the axis case. The absolute value of the nonzero coordinate is the ordinary prime ${math(String(absolute))}, and ${math(String.raw`${absolute}\equiv3\pmod4`)}. Thus this candidate is Gaussian prime, although its norm ${math(`${absolute}^{2}=${norm(candidate)}`)} is composite.`);
  }
}

export function roundingSentences(part, detail) {
  if (detail.exact) return [
    `${part} coordinate: ${detail.value.text}. This is already an integer, so keep ${detail.chosen}.`
  ];
  const lines = [
    `${part} coordinate: ${detail.value.text}. It lies between the consecutive integers ${detail.floor} and ${detail.ceil}.`,
    `Distance to ${detail.floor}: ${detail.value.text} − (${detail.floor}) = ${detail.lowerDistance.text}.`,
    `Distance to ${detail.ceil}: ${detail.ceil} − (${detail.value.text}) = ${detail.upperDistance.text}.`
  ];
  lines.push(detail.tie
    ? `The distances are equal. Either neighbor is mathematically valid; this tutor chooses the greater integer, ${detail.chosen}. This is a tie rule, not rounding away from zero.`
    : `The smaller distance is to ${detail.chosen}, so choose ${detail.chosen}.`);
  return lines;
}

function roundingMathSentences(part, detail) {
  const value = texCoordinate(detail.value);
  if (detail.exact) return [
    `${part} coordinate: ${math(value)}. This is already an integer, so keep ${math(String(detail.chosen))}.`
  ];
  const lines = [
    `${part} coordinate: ${math(value)}. It lies between the consecutive integers ${math(String(detail.floor))} and ${math(String(detail.ceil))}.`,
    `Distance to ${math(String(detail.floor))}: ${display(String.raw`${value}-\left(${detail.floor}\right)=${texCoordinate(detail.lowerDistance)}`)}`,
    `Distance to ${math(String(detail.ceil))}: ${display(String.raw`${detail.ceil}-\left(${value}\right)=${texCoordinate(detail.upperDistance)}`)}`
  ];
  lines.push(detail.tie
    ? `The distances are equal. Either neighbor is mathematically valid; this tutor chooses the greater integer, ${math(String(detail.chosen))}. This is a tie rule, not rounding away from zero.`
    : `The smaller distance is to ${math(String(detail.chosen))}, so choose ${math(String(detail.chosen))}.`);
  return lines;
}

export function renderGcdNormalization(host, result) {
  const section = disclosure(host, 'Why this displayed GCD? Show the unit and coefficient adjustments');
  if (result.bothZero) {
    p(section, `Both original inputs are zero. The tutor uses the explicit display convention ${math('d=0')}, with ${math('s=1')} and ${math('t=0')}. There is no division by zero and no nonzero GCD to rotate.`);
    proofLink(section, 'proof-euclid', 'Read the GCD proof and its zero-input cases');
    return;
  }
  const n = normalizationTeaching(result);
  p(section, `The Euclidean algorithm has already found a valid GCD: ${math(texGaussian(result.rawGcd))}. “Raw” means before choosing a standard representative; it does not mean incorrect.`);
  p(section, `The units ${math(String.raw`1,\mathrm{i},-1,-\mathrm{i}`)} are invertible Gaussian integers. Multiplying a GCD by a unit gives another valid GCD. To display one consistent answer, this tutor chooses the associate with positive real part and nonnegative imaginary part.`);
  p(section, display(String.raw`\begin{aligned}${n.associates.map(a => String.raw`${texParen(a.unit)}${texParen(result.rawGcd)}&=${texGaussian(a.value)}${a.chosen ? String.raw`\quad\text{(chosen)}` : ''}`).join(String.raw`\\`)}\end{aligned}`), 'equation');
  p(section, `Chosen unit: ${math(`u=${texGaussian(n.unit)}`)}. Apply it to the raw GCD:`, 'equation');
  p(section, display(String.raw`d=u\,d_{\mathrm{raw}}=${texParen(n.unit)}${texParen(result.rawGcd)}=${texGaussian(result.gcd)}`), 'equation');
  if (eq(n.unit, ONE)) p(section, 'The raw GCD already satisfies the display convention, so multiplying by 1 leaves it unchanged.');
  p(section, `The Bézout identity must change by the same unit on both sides. Keep the original inputs ${math(String.raw`\alpha`)} and ${math(String.raw`\beta`)} fixed and multiply each coefficient by ${math('u')}.`);
  p(section, `Raw identity: ${display(String.raw`${texParen(n.rawS)}\alpha+${texParen(n.rawT)}\beta=${texGaussian(result.rawGcd)}`)}`, 'equation');
  p(section, `Update ${math(String.raw`s=u\,s_{\mathrm{raw}}`)}: ${display(texTimesLine(n.unit,n.rawS))}`, 'equation');
  p(section, `Update ${math(String.raw`t=u\,t_{\mathrm{raw}}`)}: ${display(texTimesLine(n.unit,n.rawT))}`, 'equation');
  p(section, `Hence ${display(String.raw`${texParen(result.s)}\alpha+${texParen(result.t)}\beta=${texGaussian(result.gcd)}`)}`, 'equation');
  proofLink(section, 'proof-normalization', 'Why multiplying by a unit preserves the GCD and Bézout identity');
}

export function renderBezoutOverview(host, result) {
  host.className = 'prime-section';
  host.append(el('h3', 'How the Bézout coefficients are found'));
  p(host, `Throughout this calculation, ${math(String.raw`\alpha`)} and ${math(String.raw`\beta`)} always mean the two original inputs. Every current dividend, divisor, and remainder is recorded as ${math(String.raw`s\alpha+t\beta`)}. The values ${math('s')} and ${math('t')} change; the original inputs do not.`);
  p(host, `Start with ${display(String.raw`\begin{aligned}\alpha&=1\alpha+0\beta,\\\beta&=0\alpha+1\beta.\end{aligned}`)} These give the initial coefficient pairs ${math('(1,0)')} and ${math('(0,1)')}.`, 'equation');
  p(host, `Each new remainder is the current dividend minus ${math('q')} times the current divisor. Apply that same subtraction to the ${math(String.raw`\alpha`)}-coefficients and separately to the ${math(String.raw`\beta`)}-coefficients. Each division card below shows the substitutions and arithmetic.`);
  const details = el('details'); details.append(el('summary', 'See the complete coefficient table'));
  const scroller = el('div', undefined, 'table-scroll');
  scroller.tabIndex = 0;
  scroller.setAttribute('role','region');
  scroller.setAttribute('aria-label','Bézout coefficient table; scroll horizontally if necessary');
  const table = el('table', undefined, 'bezout-table');
  table.append(el('caption', `Each row’s number equals ${math(String.raw`s\alpha+t\beta`)}; ${math(String.raw`\alpha`)} and ${math(String.raw`\beta`)} are fixed.`));
  const header = el('thead'), headrow = el('tr');
  for (const label of ['Row', 'Number', `${math('s')}: coefficient of ${math(String.raw`\alpha`)}`, `${math('t')}: coefficient of ${math(String.raw`\beta`)}`]) {
    const th = el('th', label); th.scope = 'col'; headrow.append(th);
  }
  header.append(headrow); table.append(header);
  const body = el('tbody');
  const row = (name, value, s, t) => { const tr = el('tr'); [name,math(texGaussian(value)),math(texGaussian(s)),math(texGaussian(t))].forEach(v=>tr.append(el('td',v))); body.append(tr); };
  row(`Original ${math(String.raw`\alpha`)}`, result.alpha, ONE, ZERO);
  row(`Original ${math(String.raw`\beta`)}`, result.beta, ZERO, ONE);
  result.steps.forEach((step,i)=>row(`Remainder after step ${i+1}${isZero(step.remainder) ? ' (zero; stop)' : ''}`,step.remainder,step.s,step.t));
  row(`Displayed ${math('d')} (after unit normalization)`, result.gcd, result.s, result.t);
  table.append(body); scroller.append(table); details.append(scroller); host.append(details);
  proofLink(host, 'proof-bezout', 'Proof of the coefficient update rule');
}

function renderExactDivision(host, dividend, divisor, A, B, D) {
  p(host, `Current dividend: ${math(texGaussian(dividend))}. Current divisor: ${math(texGaussian(divisor))}.`, 'equation');
  p(host, 'The exact complex quotient is allowed to have fractional coordinates. It tells us where to look; whether we round it or require integer coordinates depends on the algorithm.');
  p(host, `Multiply the numerator and denominator by the conjugate of the divisor, ${math(texGaussian(conj(divisor)))}. This makes the denominator a positive ordinary integer.`);
  p(host, `Why the conjugate? For ${math(String.raw`c+d\mathrm{i}`)}, its conjugate is ${math(String.raw`c-d\mathrm{i}`)}, and ${math(String.raw`(c+d\mathrm{i})(c-d\mathrm{i})=c^{2}+d^{2}`)}. Multiplying top and bottom by the same nonzero number preserves the quotient and removes ${math(String.raw`\mathrm{i}`)} from the denominator.`);
  p(host, `Denominator, the current divisor’s norm: ${display(String.raw`N\!\left(${texGaussian(divisor)}\right)=${texNormLine(divisor)}`)}`, 'equation');
  p(host, `Numerator: ${display(texTimesLine(dividend,conj(divisor)))}`, 'equation');
  p(host, `Exact complex quotient: ${display(String.raw`\begin{aligned}\frac{${texGaussian(dividend)}}{${texGaussian(divisor)}}&=\frac{${A}}{${D}}+\frac{${B}}{${D}}\mathrm{i}\\&=${texExactQuotient(A,B,D)}\end{aligned}`)}`, 'equation');
}

export function renderGcdStep(card, step, teaching, index, total) {
  card.append(el('h4', `Divide ${math(texGaussian(step.dividend))} by ${math(texGaussian(step.divisor))}`));
  p(card, index === 0
    ? `This first division uses original ${math(String.raw`\alpha`)} as the current dividend and original ${math(String.raw`\beta`)} as the current divisor.`
    : `Use the previous step’s divisor as the new dividend, and its nonzero remainder as the new divisor. The original ${math(String.raw`\alpha`)} and ${math(String.raw`\beta`)} are unchanged.`);
  p(card, 'Our goal is a smaller remainder while keeping the same common divisors. Follow the four stages below; open a stage to see its arithmetic and reasoning.');
  p(card, `1. Exact complex quotient: ${display(texExactQuotient(step.A,step.B,step.D))}`, 'equation');
  const division = disclosure(card, '1. How do we divide? Expand the conjugate calculation');
  renderExactDivision(division,step.dividend,step.divisor,step.A,step.B,step.D);
  p(card, `2. Nearest integer coordinates: real ${math(String(step.quotient.re))}, imaginary ${math(String(step.quotient.im))}. Choose ${math(`q=${texGaussian(step.quotient)}`)}.`, 'equation');
  const rounding = disclosure(card, '2. Why this quotient? Compare the exact rounding distances');
  p(rounding, 'Round the real coordinate and imaginary coordinate separately. Compare distances to the two neighboring integers; negative coordinates use the same distance rule.');
  p(rounding, `Why choose the nearest integers? The squared distance between complex numbers is the sum of the squared coordinate differences. Each rounded coordinate minimizes its own difference, so together they minimize that sum. Each error is at most ${math(String.raw`\frac{1}{2}`)}, which forces the remainder norm to be at most half the divisor norm.`);
  const grid = el('div', undefined, 'rounding-grid');
  for (const [name, detail] of [['Real',teaching.realRounding], ['Imaginary',teaching.imagRounding]]) {
    const cell = el('div', undefined, 'rounding-card');
    cell.append(el('h5', `${name} coordinate`));
    roundingMathSentences(name,detail).forEach(line=>p(cell,line));
    grid.append(cell);
  }
  rounding.append(grid);
  p(rounding, `Combine the rounded coordinates: ${math(`q=${texGaussian(step.quotient)}`)}. Here ${math('q')} is the chosen Gaussian-integer quotient.`, 'equation');
  proofLink(rounding, 'proof-division', 'Why nearest-integer rounding gives a valid division');
  p(card, `3. Remainder: ${display(String.raw`\begin{aligned}r&=${texParen(step.dividend)}-${texParen(step.quotient)}${texParen(step.divisor)}\\&=${texGaussian(step.remainder)},\\N(r)&=${norm(step.remainder)}<${norm(step.divisor)}.\end{aligned}`)}`, 'equation');
  const remainder = disclosure(card, '3. Why does this remainder work? Show subtraction and the norm check');
  p(remainder, `First multiply ${math('q')} by the current divisor: ${display(texTimesLine(step.quotient,step.divisor))}`, 'equation');
  p(remainder, `Subtract that product from the current dividend: ${display(String.raw`r=${texParen(step.dividend)}-${texParen(teaching.product)}=${texGaussian(step.remainder)}`)}`, 'equation');
  p(remainder, `Check the division identity: ${display(String.raw`${texParen(step.dividend)}=${texParen(step.quotient)}${texParen(step.divisor)}+${texParen(step.remainder)}`)}`, 'equation');
  p(remainder, display(String.raw`\begin{aligned}N(r)&=${texNormLine(step.remainder)},\\N\!\left(${texGaussian(step.divisor)}\right)&=${texNormLine(step.divisor)}.\end{aligned}`), 'equation');
  p(remainder, `${math(`${norm(step.remainder)}<${norm(step.divisor)}`)}, so the remainder has strictly smaller norm.`, 'check-line');
  p(remainder, `Why we may replace the pair: any common divisor of the current dividend and divisor also divides the current dividend minus ${math('q')} times the current divisor, namely ${math('r')}. Conversely, any common divisor of the divisor and ${math('r')} also divides ${math('q')} times the divisor plus ${math('r')}, the old dividend. Thus the two pairs have exactly the same common divisors.`);
  p(card, `4. Express this remainder using the original inputs: ${display(String.raw`r=${texParen(step.s)}\alpha+${texParen(step.t)}\beta`)} These are coefficients of the original inputs.`, 'equation');
  const bezout = disclosure(card, '4. How are these Bézout coefficients found? Work through both updates');
  const dc = teaching.dividendCoefficients, vc = teaching.divisorCoefficients;
  p(bezout, `Use the two coefficient pairs already known for this dividend and divisor. Each identity below uses the fixed original inputs ${math(String.raw`\alpha`)} and ${math(String.raw`\beta`)}.`);
  p(bezout, `Strategy: carry a record of each number as a linear combination of the original inputs. Subtracting ${math('q')} times the divisor identity from the dividend identity produces the new coefficients automatically; we do not have to guess ${math('s')} and ${math('t')} afterward.`);
  p(bezout, `Current dividend: ${display(String.raw`${texGaussian(step.dividend)}=${texParen(dc.s)}\alpha+${texParen(dc.t)}\beta`)}`, 'equation');
  p(bezout, `Current divisor: ${display(String.raw`${texGaussian(step.divisor)}=${texParen(vc.s)}\alpha+${texParen(vc.t)}\beta`)}`, 'equation');
  p(bezout, `Substitute into the remainder calculation: subtract ${math('q')} times the divisor identity from the dividend identity, and collect the ${math(String.raw`\alpha`)} terms and ${math(String.raw`\beta`)} terms separately:`);
  p(bezout, display(String.raw`\begin{aligned}r&=\left[${texParen(dc.s)}-${texParen(step.quotient)}${texParen(vc.s)}\right]\alpha\\&\quad+\left[${texParen(dc.t)}-${texParen(step.quotient)}${texParen(vc.t)}\right]\beta.\end{aligned}`), 'equation');
  p(bezout, `New ${math('s')}: ${display(String.raw`${texParen(dc.s)}-${texParen(mul(step.quotient,vc.s))}=${texGaussian(step.s)}`)}`, 'equation');
  p(bezout, `New ${math('t')}: ${display(String.raw`${texParen(dc.t)}-${texParen(mul(step.quotient,vc.t))}=${texGaussian(step.t)}`)}`, 'equation');
  const arithmetic = el('details'); arithmetic.append(el('summary','Expand the two coefficient multiplications'));
  p(arithmetic,`${math('q')} times the old divisor coefficient ${math('s')}: ${display(texTimesLine(step.quotient,vc.s))}`, 'equation');
  p(arithmetic,`${math('q')} times the old divisor coefficient ${math('t')}: ${display(texTimesLine(step.quotient,vc.t))}`, 'equation');
  bezout.append(arithmetic);
  p(bezout, `New remainder identity: ${display(String.raw`${texGaussian(step.remainder)}=${texParen(step.s)}\alpha+${texParen(step.t)}\beta`)}`, 'equation');
  if (isZero(step.remainder)) {
    p(card, `Stop: the remainder is zero. The divisor in this row, ${math(texGaussian(step.divisor))}, is the last nonzero entry of the Euclidean chain and is already a valid GCD. Its raw Bézout coefficients are ${math(`s=${texGaussian(vc.s)}`)} and ${math(`t=${texGaussian(vc.t)}`)}. Every Gaussian integer divides zero, so the common divisors of this final pair are precisely the divisors of that last nonzero entry. The preceding pair replacements show that these are also precisely the common divisors of ${math(String.raw`\alpha`)} and ${math(String.raw`\beta`)}. The display normalization above applies the same unit to that GCD and both coefficients.`, 'callout');
  } else {
    p(card, `For step ${index+2}, carry forward current dividend ${math(texGaussian(step.divisor))} and current divisor ${math(texGaussian(step.remainder))}. Carry their coefficient pairs forward with them.`, 'help');
  }
}

export function renderFactorOverview(panel, result) {
  panel.className = 'prime-section';
  panel.append(el('h3', 'Choose the candidate Gaussian primes'));
  p(panel, `Here ${math(String.raw`\alpha`)} is the original number to factor. The norm is an ordinary nonnegative integer: square its two integer coordinates and add.`);
  p(panel, display(String.raw`N(\alpha)=${texNormLine(result.input)}`), 'equation');
  const classification = disclosure(panel, 'Which numbers are Gaussian primes? The complete classification');
  p(classification, `For ${math(String.raw`a,b\in\mathbb{Z}`)}, the number ${math('a+bi')} is Gaussian prime if and only if one of these two cases holds:`);
  const cases = el('ol');
  cases.append(el('li', `Off the axes: ${math(String.raw`a\ne0`)} and ${math(String.raw`b\ne0`)}, and ${math('a^{2}+b^{2}')} is an ordinary prime.`));
  cases.append(el('li', `On an axis: exactly one coordinate is zero, and the absolute value of the other is an ordinary prime ${math('p')} with ${math(String.raw`p\equiv3\pmod4`)}.`));
  classification.append(cases);
  p(classification, `Zero and the units ${math(String.raw`1,-1,\mathrm{i},-\mathrm{i}`)} are excluded. For example, ${math('3')} is Gaussian prime by the axis case even though ${math('N(3)=9')}.`);
  p(classification, 'This theorem tells us which candidates are prime. We must still divide the current unfactored part by each candidate exactly to find which candidates occur and how often. The prime checks below apply the appropriate case to each candidate.');
  proofLink(classification, 'proof-coordinate-classification', 'Full theorem and rigorous proof of both directions');
  if (!result.normFactors.length) { p(panel,`The norm is ${math('1')}, so ${math(String.raw`\alpha`)} is a unit. There is no Gaussian prime to divide out.`); return; }
  const factors = result.normFactors.map(f=>`${f.prime}${f.exponent===1n?'':`^{${f.exponent}}`}`).join(String.raw`\cdot`);
  p(panel, `Ordinary integer factorization: ${display(`${result.norm}=${factors}`)}`, 'equation');
  p(panel, `Find the ordinary prime divisors of ${math(String.raw`N(\alpha)`)} by exact integer trial division. These primes determine which Gaussian primes need to be tested; they do not by themselves determine the Gaussian exponents.`);
  p(panel, `Strategy: testing possible divisors directly would require searching a potentially large set of integer-coordinate pairs. If a Gaussian prime divides ${math(String.raw`\alpha`)}, it also divides the ordinary integer ${math(String.raw`\alpha\overline{\alpha}=N(\alpha)`)}. The classification theorem therefore reduces the search to the Gaussian primes lying above the ordinary prime factors of this one positive integer.`);
  const ordinary = el('details'); ordinary.append(el('summary','Show how each ordinary prime power is removed from the norm'));
  p(ordinary,`Start with ${math(String.raw`M=N(\alpha)`)}. Test ${math('2')} and divide it out repeatedly for as long as the quotient is an integer. Then test ${math(String.raw`3,5,7,9,\ldots`)} in order, continuing only while the square of the current trial integer is at most the current ${math('M')}. After each successful division, replace ${math('M')} by that quotient and test the same integer again. After failure, move to the next trial integer.`);
  p(ordinary,`Why this works: a composite positive integer has a prime divisor at most its square root. Earlier factors have already been removed, so any trial integer that divides the remaining ${math('M')} must be prime. When the trial integer squared exceeds ${math('M')}, a residual ${math('M>1')} is prime and is recorded as the last factor. A residual ${math('M=1')} contributes no more factors.`);
  let remainingNorm = result.norm;
  for (const f of result.normFactors) {
    const power = f.prime ** f.exponent, next = remainingNorm / power;
    p(ordinary,display(String.raw`\frac{${remainingNorm}}{${f.prime}^{${f.exponent}}}=${next}`), 'equation'); remainingNorm=next;
  }
  proofLink(ordinary,'proof-integer-factors','Proof of ordinary trial division and its stopping rule');
  panel.append(ordinary);
  for (const part of result.primeCases) {
    const section = block(panel, `Ordinary prime ${math(`p=${part.rationalPrime}`)}`);
    if (part.kind==='ramified') {
      p(section,`For ${math('p=2')}, the Gaussian prime to test is ${math(String.raw`1+\mathrm{i}`)}, because ${math(String.raw`2=(-\mathrm{i})(1+\mathrm{i})^{2}`)}. The two factors above ${math('2')} are associates, so only this one representative is needed.`);
    } else if (part.kind==='inert') {
      p(section,`${math(String.raw`${part.rationalPrime}\equiv3\pmod{4}`)}. It remains prime in the Gaussian integers; test the candidate ${math(String(part.rationalPrime))}. Its Gaussian norm is ${math(`${part.rationalPrime}^{2}=${part.rationalPrime*part.rationalPrime}`)}, so an ordinary prime need not have prime norm to be Gaussian prime.`);
    } else {
      const first=part.candidates[0], second=part.candidates[1], conjugate=conj(first), normalization=normalize(conjugate);
      p(section,`${math(String.raw`${part.rationalPrime}\equiv1\pmod{4}`)}. Find a sum of two integer squares: ${display(`${part.rationalPrime}=${first.re}^{2}+${first.im}^{2}`)}`, 'equation');
      p(section,`Thus ${display(`${part.rationalPrime}=${texParen(first)}${texParen(conjugate)}`)} Both factors have prime norm ${math(String(part.rationalPrime))}, so both are Gaussian primes.`, 'equation');
      p(section,`The first candidate is ${math(texGaussian(first))}. Put its conjugate in the same display convention: ${display(`${texParen(normalization.multiplier)}${texParen(conjugate)}=${texGaussian(second)}`)} Test both candidates separately.`, 'equation');
      const search=el('details'); search.append(el('summary','How is the sum of two squares found?'));
      p(search,`Start with the smaller positive coordinate at ${math('1')} and the larger at the largest integer whose square is less than ${math('p')}. If their squared sum is too small, increase the smaller coordinate by ${math('1')}. If it is too large, decrease the larger coordinate by ${math('1')}. Continue while the smaller does not exceed the larger. The proof page explains why a representation exists and why this search cannot skip it.`);
      const firstLarge=integerSqrt(part.rationalPrime-1n);
      p(search,`For ${math(`p=${part.rationalPrime}`)}, start with smaller coordinate ${math('1')} and larger coordinate ${math(String(firstLarge))}, since ${display(String.raw`${firstLarge}^{2}\le ${part.rationalPrime-1n}<${firstLarge+1n}^{2}`)} The first squared sum is ${display(`1^{2}+${firstLarge}^{2}=${1n+firstLarge*firstLarge}`)}`, 'equation');
      p(search,'Why these moves are safe: if the sum is too small, keeping the same smaller coordinate and decreasing the larger one only makes the sum smaller, so that whole row can be discarded. If the sum is too large, keeping the same larger coordinate and increasing the smaller one only makes the sum larger, so that whole column can be discarded. Previously discarded rows and columns cannot contain a representation.');
      p(search,`The search reaches ${math(`${first.re}^{2}+${first.im}^{2}=${part.rationalPrime}`)}. The equality is checked with integers.`, 'equation');
      proofLink(search,'proof-sum-search','Proof that the sum-of-two-squares search cannot skip a solution');section.append(search);
    }
    for (const candidate of part.candidates) {
      explainCandidatePrimality(section, candidate);
      const found=result.factors.find(f=>eq(f.prime,candidate));
      p(section,`Candidate ${math(texGaussian(candidate))}: the exact-division tests find exponent ${math(String(found ? found.exponent : 0n))}.`, 'equation');
    }
  }
  const checks=el('details'); checks.append(el('summary','Show every candidate test, including why each repeated division stops'));
  let current=result.input;
  for (const part of result.primeCases) for (const candidate of part.candidates) {
    let count=0;
    while(true) {
      const {A,B,D}=divisionNumerators(current,candidate), next=divExact(current,candidate);
      if (next===null) {
        p(checks,`Test ${display(String.raw`\frac{${texGaussian(current)}}{${texGaussian(candidate)}}=${texExactQuotient(A,B,D)}`)} At least one coordinate is not an integer, so ${math(texGaussian(candidate))} does not divide this current unfactored part. Stop testing this candidate after ${count} successful division${count===1?'':'s'}.`, 'equation');break;
      }
      p(checks,`Test ${display(String.raw`\frac{${texGaussian(current)}}{${texGaussian(candidate)}}=${texGaussian(next)}`)} Both coordinates are integers: accept this factor and continue with ${math(texGaussian(next))}.`, 'equation');current=next;count++;
    }
  }
  p(checks,`All candidates have been tested. The remaining unfactored part is ${math(texGaussian(current))}, of norm ${math(String(norm(current)))}; this is the leading unit.`, 'equation');
  panel.append(checks);
  p(panel,'Do not round during factorization. A candidate divides the current number only when both coordinates of the exact quotient are integers. Rounding is used for Euclidean division with a remainder, which is a different step.');
  p(panel,'Why keep dividing by the same candidate? Each successful division removes one copy of that prime, so the number of successes is its exponent. Once it fails, removing other factors cannot make it divide again: if the candidate divided a later quotient, multiplying back the removed factors would make it divide the earlier number too. When all candidates have failed, the remaining number must be a unit; a nonunit would have a prime factor, contradicting completeness of the candidate list.');
  proofLink(panel,'proof-factorization','Proof that these candidate tests find every Gaussian prime factor');
}

export function renderFactorStep(card, step, result, index) {
  card.append(el('h4', `Remove one factor ${math(texGaussian(step.prime))}`));
  p(card, `${display(String.raw`\frac{${texGaussian(step.dividend)}}{${texGaussian(step.prime)}}=${texGaussian(step.quotient)}`)} Both coordinates are integers, so this division is exact.`, 'equation');
  const section=disclosure(card,'Why is this an exact factor? Expand the division and product checks');
  const {A,B,D}=divisionNumerators(step.dividend,step.prime);
  renderExactDivision(section,step.dividend,step.prime,A,B,D);
  p(section,`Both exact coordinates are integers, so ${math(texGaussian(step.prime))} is a factor and the new unfactored part is ${math(texGaussian(step.quotient))}. No rounding is used.`, 'equation');
  p(section,`Strategy: preserve the identity that original ${math(String.raw`\alpha`)} equals the product of factors already removed times the current unfactored part. Record this prime once and replace the unfactored part by the exact quotient. The product identity is preserved.`);
  p(section,`Product check: ${display(texTimesLine(step.prime,step.quotient))}`, 'equation');
  p(section,`Norm check: ${display(String.raw`${norm(step.dividend)}=${norm(step.prime)}\cdot${norm(step.quotient)}`)}`, 'check-line');
  if(index===result.steps.length-1) p(section,`The remaining quotient is the unit ${math(texGaussian(result.unit))}. Its norm is ${math('1')}, so no Gaussian prime can divide it. Keep this unit in front of the product; discarding it can change the answer.`);
}

const svgEl = (tag, attrs={}, text) => {
  const item=document.createElementNS('http://www.w3.org/2000/svg',tag);
  Object.entries(attrs).forEach(([key,value])=>item.setAttribute(key,String(value)));
  if(text!==undefined)item.textContent=text;
  return item;
};

export function renderQuotientDiagram({host,title,equation,explanation,mode,step,index}) {
  host.replaceChildren(); explanation.replaceChildren();
  const relative=mode==='relative';
  const dxN=step.A-step.quotient.re*step.D, dyN=step.B-step.quotient.im*step.D;
  const dxText=fraction(dxN,step.D), dyText=fraction(dyN,step.D);
  const dxTex=texFraction(dxN,step.D), dyTex=texFraction(dyN,step.D);
  // Only these bounded plotting offsets are approximate. Every choice and label remains exact.
  const dx=Number((1_000_000_000n*dxN)/step.D)/1_000_000_000;
  const dy=Number((1_000_000_000n*dyN)/step.D)/1_000_000_000;
  const q=step.quotient, exact=dxN===0n&&dyN===0n;
  title.textContent=`Why this quotient? Division step ${index+1}`;
  setRichText(equation, `Current dividend divided by current divisor: ${display(String.raw`\frac{${texGaussian(step.dividend)}}{${texGaussian(step.divisor)}}=${texExactQuotient(step.A,step.B,step.D)}`)} Chosen Gaussian quotient: ${math(`q=${texGaussian(q)}`)}.`);
  const width=Math.max(260,Math.min(620,Math.round(host.getBoundingClientRect().width)||450));
  const margin=width<400?62:90, right=24, top=36, bottom=67;
  const side=width-margin-right, unit=side/4.6, height=side+top+bottom;
  const cx=margin+side/2, cy=top+side/2;
  const X=x=>cx+x*unit, Y=y=>cy-y*unit;
  const svg=svgEl('svg',{viewBox:`0 0 ${width} ${height}`,width,height,role:'img','aria-labelledby':'quotient-diagram-title quotient-diagram-description'});
  svg.append(svgEl('title',{id:'quotient-diagram-title'},relative?'Distances from the chosen Gaussian quotient':'Gaussian integer grid with actual complex coordinates'));
  svg.append(svgEl('desc',{id:'quotient-diagram-description'},`Step ${index+1}. The exact quotient has real part ${fraction(step.A,step.D)} and imaginary part ${fraction(step.B,step.D)}. Chosen q has real part ${q.re} and imaginary part ${q.im}. The exact quotient is displaced by ${dxText} horizontally and ${dyText} vertically from q. ${relative?'The tick marks measure offsets from q, which is at the center.':'The tick marks are actual coordinates; this is a zoom around q.'} The shaded square extends one half unit in each coordinate from q.`));
  svg.append(svgEl('rect',{x:X(-.5),y:Y(.5),width:unit,height:unit,fill:'var(--lattice-cell)',stroke:'var(--lattice-cell-border)','stroke-dasharray':'5 4'}));
  svg.append(svgEl('rect',{x:margin,y:top,width:side,height:side,fill:'none',stroke:'var(--lattice-border)'}));
  const maxChars=Math.max(3,Math.floor((side/2-14)/8));
  const symbolicX=!relative&&[-2n,0n,2n].some(o=>(q.re+o).toString().length>maxChars);
  const symbolicY=!relative&&[-2n,0n,2n].some(o=>(q.im+o).toString().length>(width<400?3:6));
  const tick=(coordinate,offset,symbol,symbolic)=>relative?String(offset):symbolic?`${symbol}${offset===0?'':offset>0?`+${offset}`:`−${-offset}`}`:(coordinate+BigInt(offset)).toString();
  for(let i=-2;i<=2;i++) {
    const verticalOrigin=relative?i===0:q.re+BigInt(i)===0n;
    const horizontalOrigin=relative?i===0:q.im+BigInt(i)===0n;
    svg.append(svgEl('line',{x1:X(i),y1:top,x2:X(i),y2:top+side,stroke:verticalOrigin?'var(--lattice-axis)':'var(--lattice-grid)','stroke-width':verticalOrigin?1.5:1}));
    svg.append(svgEl('line',{x1:margin,y1:Y(i),x2:margin+side,y2:Y(i),stroke:horizontalOrigin?'var(--lattice-axis)':'var(--lattice-grid)','stroke-width':horizontalOrigin?1.5:1}));
    for(let j=-2;j<=2;j++)svg.append(svgEl('circle',{cx:X(i),cy:Y(j),r:2.8,fill:'var(--lattice-dot)'}));
    if(i%2===0) {
      svg.append(svgEl('text',{x:X(i),y:top+side+21,fill:'var(--ink)','font-size':13,'text-anchor':'middle'},tick(q.re,i,'x₀',symbolicX)));
      svg.append(svgEl('text',{x:margin-10,y:Y(i)+4,fill:'var(--ink)','font-size':13,'text-anchor':'end'},tick(q.im,i,'y₀',symbolicY)));
    }
  }
  const px=X(dx),py=Y(dy);
  svg.append(svgEl('line',{x1:cx,y1:cy,x2:px,y2:py,stroke:'var(--lattice-exact)','stroke-width':2,'stroke-dasharray':'4 3'}));
  svg.append(svgEl('circle',{cx,cy,r:6,fill:'var(--lattice-quotient)'}));
  svg.append(svgEl('circle',{cx:px,cy:py,r:8,fill:'none',stroke:'var(--lattice-exact)','stroke-width':2.5}));
  const label=(x,y,text,anchor='middle')=>svg.append(svgEl('text',{x,y,fill:'var(--ink)',stroke:'var(--card)','stroke-width':4,'paint-order':'stroke','font-size':14,'font-weight':'bold','text-anchor':anchor},text));
  if(exact)label(cx,cy-21,'Exact quotient = q');
  else {
    label(cx,cy+(dy>0?27:-21),'Chosen q');
    label(px,py+(dy>0?-21:29),'Exact quotient');
  }
  svg.append(svgEl('text',{x:margin+side/2,y:height-15,fill:'var(--ink)','font-size':14,'text-anchor':'middle'},relative?'Real offset from q':'Real coordinate'));
  svg.append(svgEl('text',{x:18,y:top+side/2,transform:`rotate(-90 18 ${top+side/2})`,fill:'var(--ink)','font-size':14,'text-anchor':'middle'},relative?'Imaginary offset from q':'Imaginary coordinate'));
  host.append(svg);
  p(explanation,relative
    ? `This view subtracts ${math('q')} from every coordinate. The center labeled ${math('(0,0)')} represents ${math(`q=${texGaussian(q)}`)}. ${isZero(q) ? `In this particular step ${math('q=0')}, so the center also happens to be the ordinary origin.` : 'These are offset labels; the center is not the ordinary origin.'} The exact quotient is at offset ${math(String.raw`\left(${dxTex},${dyTex}\right)`)}.`
    : `This is a zoom around ${math(`q=${texGaussian(q)}`)}. The center has actual coordinates ${math(String.raw`\left(${q.re},${q.im}\right)`)}, and the exact quotient has actual coordinates ${math(String.raw`\left(${texFraction(step.A,step.D)},${texFraction(step.B,step.D)}\right)`)}. Each grid spacing is ${math('1')}. The ordinary origin may be outside this zoom.`, 'help');
  if(symbolicX||symbolicY)p(explanation,`Some exact coordinates are too long to fit on an axis. Here ${math(String.raw`x_{0}=\operatorname{Re}(q)=${q.re}`)} and ${math(String.raw`y_{0}=\operatorname{Im}(q)=${q.im}`)}; the tick labels add the shown small integer offsets to these exact values.`, 'help equation');
  p(explanation, `Subtract the chosen coordinate from the exact coordinate to obtain each error: ${display(String.raw`\begin{aligned}\text{Horizontal error}&=${texFraction(step.A,step.D)}-\left(${q.re}\right)=${dxTex},\\\text{Vertical error}&=${texFraction(step.B,step.D)}-\left(${q.im}\right)=${dyTex}.\end{aligned}`)}`, 'equation');
  p(explanation, `The filled dot is the chosen Gaussian integer ${math('q')}. The open circle is the unrounded complex quotient. The dotted segment represents their difference. Every gray dot is another Gaussian integer that could be considered as a quotient.`);
  p(explanation,`The shaded square extends ${math(String.raw`\frac{1}{2}`)} in each direction from ${math('q')}. A point inside it differs from ${math('q')} by at most ${math(String.raw`\frac{1}{2}`)} in each coordinate, so rounding selects ${math('q')} (with possible ties on the boundary).`);
  const errorSquaredTex=texFraction(dxN*dxN+dyN*dyN,step.D*step.D);
  p(explanation,`Squared rounding distance: ${display(String.raw`\left(${dxTex}\right)^{2}+\left(${dyTex}\right)^{2}=${errorSquaredTex}\le\frac{1}{2}`)}`, 'equation');
  p(explanation,`The dotted displacement is not the remainder itself. Multiply it by the current divisor: ${display(String.raw`r=${texParen(step.divisor)}\left[${texExactQuotient(dxN,dyN,step.D)}\right]=${texGaussian(step.remainder)}`)}`, 'equation');
  p(explanation,`Thus ${display(String.raw`\begin{aligned}N(r)&=${norm(step.divisor)}\cdot\left(${errorSquaredTex}\right)\\&=${norm(step.remainder)}<${norm(step.divisor)}=N\!\left(${texGaussian(step.divisor)}\right).\end{aligned}`)} This is why the rounded quotient works.`, 'equation');
  if(!exact&&Math.hypot(dx*unit,dy*unit)<1)p(explanation,'The exact rounding error is nonzero but smaller than a pixel at this scale. The two markers may look coincident; the exact fractions above distinguish them.', 'help');
  p(explanation,'Only marker positions are approximated for the picture. Quotients, rounding choices, coefficients, and all displayed fractions are calculated with exact integers.', 'help');
}

export function teachingTranscript({operation,result}) {
  const lines=['GAUSSIAN INTEGER TUTOR','Complete worked calculation',''];
  if(operation==='gcd') {
    const teaching=gcdTeaching(result), normal=normalizationTeaching(result);
    lines.push(`Original alpha = ${format(result.alpha)}`,`Original beta = ${format(result.beta)}`,'Alpha and beta remain fixed throughout every coefficient identity.',
      'Initial coefficients: alpha = 1*alpha + 0*beta; beta = 0*alpha + 1*beta.','');
    result.steps.forEach((step,i)=>{
      const t=teaching[i], dc=t.dividendCoefficients,vc=t.divisorCoefficients;
      lines.push(`DIVISION STEP ${i+1}`,`Current dividend = ${format(step.dividend)}; current divisor = ${format(step.divisor)}.`,
        `Multiply numerator and denominator by divisor conjugate ${format(conj(step.divisor))}.`,
        `Numerator: ${timesLine(step.dividend,conj(step.divisor))}.`,
        `Denominator: ${normLine(step.divisor)}.`,
        `Exact quotient = ${exactQuotient(step.A,step.B,step.D)}.`,
        ...roundingSentences('Real',t.realRounding),...roundingSentences('Imaginary',t.imagRounding),
        `Chosen q = ${format(step.quotient)}.`,
        `q * divisor: ${timesLine(step.quotient,step.divisor)}.`,
        `Remainder = ${b(step.dividend)} - ${b(t.product)} = ${format(step.remainder)}.`,
        `Norm check: ${normLine(step.remainder)} < ${norm(step.divisor)} = N(current divisor).`,
        `Dividend identity: ${format(step.dividend)} = ${b(dc.s)}alpha + ${b(dc.t)}beta.`,
        `Divisor identity: ${format(step.divisor)} = ${b(vc.s)}alpha + ${b(vc.t)}beta.`,
        `New s = ${b(dc.s)} - ${b(step.quotient)}${b(vc.s)} = ${format(step.s)}.`,
        `New t = ${b(dc.t)} - ${b(step.quotient)}${b(vc.t)} = ${format(step.t)}.`,
        `Coefficient product for s: ${timesLine(step.quotient,vc.s)}.`,
        `Coefficient product for t: ${timesLine(step.quotient,vc.t)}.`,
        `Remainder identity: ${format(step.remainder)} = ${b(step.s)}alpha + ${b(step.t)}beta.`,
        isZero(step.remainder)?'The remainder is zero. Stop; this row’s divisor is the raw GCD.':`Next dividend ${format(step.divisor)}; next divisor ${format(step.remainder)}.`,
        `Lattice offsets: real ${fraction(step.A-step.quotient.re*step.D,step.D)}, imaginary ${fraction(step.B-step.quotient.im*step.D,step.D)}. These describe quotient error, not the remainder itself.`, '');
    });
    if(!result.steps.length)lines.push(result.bothZero?'No nonzero divisor: use the both-zero display convention.':'The second input is zero; the first input is already a GCD.','');
    lines.push('FINAL GCD AND BEZOUT COEFFICIENTS',`Raw GCD: ${format(result.rawGcd)}.`,
      `Raw identity: ${b(normal.rawS)}alpha + ${b(normal.rawT)}beta = ${format(result.rawGcd)}.`,
      `Unit u = ${format(normal.unit)}; displayed d = ${b(normal.unit)}${b(result.rawGcd)} = ${format(result.gcd)}.`,
      `New s: ${timesLine(normal.unit,normal.rawS)}.`,`New t: ${timesLine(normal.unit,normal.rawT)}.`,
      `${b(result.s)}${b(result.alpha)} + ${b(result.t)}${b(result.beta)} = ${format(result.gcd)}.`);
    if(!result.bothZero)lines.push(`alpha/d = ${format(divExact(result.alpha,result.gcd))}; beta/d = ${format(divExact(result.beta,result.gcd))}.`);
    else lines.push('gcd(0,0)=0 is the tutor’s explicit convention.');
  } else {
    const expression=result.factors.map(f=>`${b(f.prime)}^${f.exponent}`).join(' * ')||'1';
    lines.push(`Original alpha = ${format(result.input)}`,`N(alpha) = ${normLine(result.input)}.`,
      `Integer norm factorization: ${result.normFactors.map(f=>`${f.prime}^${f.exponent}`).join(' * ')||'1'}.`,
      'Test Gaussian primes above each rational prime of the norm. Factorization uses exact quotients, never rounded quotients.',
      'COMPLETE CLASSIFICATION OF GAUSSIAN PRIMES',
      'For a+bi with both coordinates nonzero: it is Gaussian prime if and only if a^2+b^2 is an ordinary prime.',
      'For a+bi with exactly one coordinate zero: it is Gaussian prime if and only if the absolute value of the other coordinate is an ordinary prime p congruent to 3 modulo 4.',
      'Zero and the four units are not prime. Primality and divisibility into the input are separate checks.',
      'Full proof: proofs.html#proof-coordinate-classification','');
    for(const part of result.primeCases) {
      lines.push(`p=${part.rationalPrime}; case ${part.kind}; candidates ${part.candidates.map(format).join(', ')}.`);
      for (const candidate of part.candidates) {
        if (candidate.re !== 0n && candidate.im !== 0n) {
          lines.push(`Prime check for ${format(candidate)}: both coordinates are nonzero and its norm ${normLine(candidate)} is an ordinary prime. Apply the off-axis case.`);
        } else {
          const coordinate=candidate.re===0n?candidate.im:candidate.re;
          const absolute=coordinate<0n?-coordinate:coordinate;
          lines.push(`Prime check for ${format(candidate)}: exactly one coordinate is zero; the absolute value of the other is the ordinary prime ${absolute}, congruent to 3 modulo 4. Apply the axis case; its norm is ${norm(candidate)}.`);
        }
      }
    }
    result.steps.forEach((step,i)=>{
      const {A,B,D}=divisionNumerators(step.dividend,step.prime);
      lines.push('',`FACTOR DIVISION ${i+1}`,`Current unfactored part ${format(step.dividend)}; candidate ${format(step.prime)}.`,
        `Multiply numerator by conjugate: ${timesLine(step.dividend,conj(step.prime))}.`,
        `Divide by candidate norm ${D}; exact quotient = ${exactQuotient(A,B,D)} = ${format(step.quotient)}.`,
        'Both coordinates are integers; accept the factor. No rounding.',`Product: ${timesLine(step.prime,step.quotient)}.`,
        `Norms: ${norm(step.dividend)} = ${norm(step.prime)} * ${norm(step.quotient)}.`);
    });
    lines.push('',`Final leading unit: ${format(result.unit)}; norm ${norm(result.unit)}.`,
      `Factorization: ${format(result.input)} = ${b(result.unit)} * ${expression}.`,`Exact product check: ${format(reconstruct(result))}.`);
  }
  lines.push('','CONVENTIONS','Nonzero canonical associates have positive real part and nonnegative imaginary part.',
    'Nearest-integer halfway ties choose the greater integer, including negative inputs. Other valid quotient choices may give different but equally correct traces.',
    'Rigorous proofs: open proofs.html alongside this tutor.','Course examples: Lectures 15, 20, 21; Homework 7; Quiz 4; Midterm 2 preparation.',
    'Website starter prepared with ChatGPT assistance. Exact arithmetic runs in the browser.');
  return lines.join('\n');
}

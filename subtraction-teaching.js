/** Chronological teaching records for the lecture's unit-subtraction GCD.
 * No DOM, floating-point arithmetic, or independent choice of an answer.
 */
import { ONE, ZERO, UNITS, eq, isZero, add, mul, norm, divExact, format } from './gaussian.js';
import { verifySubtractionResult } from './subtraction.js';

const stage = (kind, title, data = {}) => ({ kind, title, ...data });
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const brackets = z => `(${format(z)})`;

export function buildSubtractionWalkthrough(result) {
  verifySubtractionResult(result);
  const initialRows = {
    A: { value: result.alpha, s: ONE, t: ZERO },
    B: { value: result.beta, s: ZERO, t: ONE }
  };
  const stages = [
    stage('subtraction-setup', 'Fix the original inputs and the subtraction goal'),
    stage('subtraction-initialize', 'Initialize the two Bézout coefficient records', { rows: initialRows })
  ];
  for (const [subtractionIndex, step] of result.steps.entries()) {
    const selected = step.updated, other = selected === 'A' ? 'B' : 'A';
    const current = step.before[selected], unchanged = step.before[other], next = step.after[selected];
    const selectedIndex = step.candidates.findIndex(c => eq(c.unit, step.unit));
    assert(selectedIndex >= 0, 'Subtraction walkthrough could not find the chosen unit.');
    const rowNorms = { A: norm(step.before.A.value), B: norm(step.before.B.value) };
    const minimumTies = step.candidates.filter(c => c.norm === step.normAfter).map(c => c.unit);
    const teaching = {
      selected, other, current, unchanged, next, selectedIndex, minimumTies,
      rowNorms, rowNormsTied: rowNorms.A === rowNorms.B,
      coefficientProducts: { s: mul(step.unit, unchanged.s), t: mul(step.unit, unchanged.t) },
      totalNormBefore: rowNorms.A + rowNorms.B,
      totalNormAfter: norm(step.after.A.value) + norm(step.after.B.value)
    };
    assert(teaching.totalNormAfter < teaching.totalNormBefore, 'Subtraction teaching trace did not decrease the total norm.');
    stages.push(stage('subtraction-update', `Subtraction ${subtractionIndex + 1}: choose a unit, subtract, and update the coefficients`, {
      subtractionIndex, step, teaching
    }));
  }
  const rawLabel = result.bothZero ? 'A' : isZero(result.finalRows.A.value) ? 'B' : 'A';
  const normalization = {
    rawS: result.rawS, rawT: result.rawT, unit: result.normalizationUnit,
    associates: UNITS.map(unit => ({
      unit, value: mul(unit, result.rawGcd), chosen: eq(unit, result.normalizationUnit)
    }))
  };
  const verification = {
    alphaTerm: mul(result.s, result.alpha), betaTerm: mul(result.t, result.beta),
    identity: add(mul(result.s, result.alpha), mul(result.t, result.beta)),
    alphaQuotient: result.bothZero ? null : divExact(result.alpha, result.gcd),
    betaQuotient: result.bothZero ? null : divExact(result.beta, result.gcd)
  };
  assert(eq(verification.identity, result.gcd), 'Subtraction walkthrough Bézout identity failed.');
  assert(result.bothZero || (verification.alphaQuotient !== null && verification.betaQuotient !== null), 'Subtraction walkthrough common-divisor check failed.');
  stages.push(
    stage('subtraction-stop', 'Stop at a zero row and read off the raw GCD', { rawLabel, rows: result.finalRows }),
    stage('subtraction-normalize', 'Choose a standard associate and adjust both coefficients', { normalization }),
    stage('subtraction-verify', 'Verify both exact quotients and the Bézout identity', { verification })
  );
  return stages.map((item, index) => ({ ...item, id: `subtraction-stage-${index + 1}`, number: index + 1 }));
}

/** Every visible mathematical stage also appears in the plain-text export. */
export function subtractionTranscript(result, stages = buildSubtractionWalkthrough(result)) {
  const lines = [
    'GAUSSIAN INTEGER TUTOR — UNIT-SUBTRACTION GCD & BÉZOUT',
    'Source: Lecture 15, pages 5–6. The lecture permits any unit subtraction that strictly lowers the larger norm.',
    'This tutor chooses the smallest of the four candidate norms; ties use the unit order 1, i, -1, -i. Equal row norms select row A.',
    'Proof: ./proofs.html#proof-subtraction',
    ''
  ];
  const row = (label, r) => `${label}=${format(r.value)}; s_${label}=${format(r.s)}; t_${label}=${format(r.t)}; ${brackets(r.s)}*alpha + ${brackets(r.t)}*beta = ${format(r.value)}`;
  for (const item of stages) {
    lines.push(`STEP ${item.number}: ${item.title}`);
    switch (item.kind) {
      case 'subtraction-setup':
        lines.push(`alpha=${format(result.alpha)}; beta=${format(result.beta)}. These original inputs remain fixed.`,
          'A and B are the changing row values. A Gaussian integer has integer real and imaginary coordinates; N(a+bi)=a^2+b^2.',
          'Goal: d divides alpha and beta, every common divisor divides d, and s*alpha+t*beta=d.',
          'A unit is one of 1, i, -1, -i. Denote the chosen unit for a subtraction by ε. Replace the row of larger norm by itself minus ε times the other row. Stop when a row is zero.');
        break;
      case 'subtraction-initialize':
        lines.push(row('A', item.rows.A), row('B', item.rows.B),
          isZero(result.alpha) || isZero(result.beta) ? 'A zero row is already present; no subtraction is needed.' : 'Both rows are nonzero; proceed to the first subtraction.');
        break;
      case 'subtraction-update': {
        const x = item.step, t = item.teaching;
        lines.push(`Subtraction ${item.subtractionIndex + 1}. BEFORE:`, row('A', x.before.A), row('B', x.before.B),
          `N(A)=${t.rowNorms.A}; N(B)=${t.rowNorms.B}. ${t.rowNormsTied ? 'Equal row norms: choose A.' : `Choose ${t.selected}, the row of larger norm.`}`,
          `Test all four values ${t.selected} - ε*${t.other}, with ε in 1, i, -1, -i:`);
        x.candidates.forEach((c, index) => {
          lines.push(`ε=${format(c.unit)}: ε*${t.other}=${brackets(c.unit)}*${brackets(t.unchanged.value)}=${format(c.product)}; ${t.selected}-ε*${t.other}=${brackets(t.current.value)}-${brackets(c.product)}=${format(c.value)}; norm=${c.norm}${index === t.selectedIndex ? ' [CHOSEN]' : ''}.`);
        });
        lines.push(t.minimumTies.length > 1
          ? `Minimum-norm tie among ${t.minimumTies.map(format).join(', ')}: choose ${format(x.unit)}, the first in the order 1, i, -1, -i.`
          : `The unique smallest candidate norm is ${x.normAfter}; choose ε=${format(x.unit)}.`,
          `${t.selected}_new=${brackets(t.current.value)}-${brackets(x.unit)}*${brackets(t.unchanged.value)}=${format(t.next.value)}.`,
          `N(${t.selected}_new)=${x.normAfter} < ${x.normBefore}=N(${t.selected}_old). The other row is unchanged.`,
          'The updated norm only has to be smaller than this row’s previous norm; it need not be smaller than the other row’s norm.',
          'Any common divisor divides the new difference; the inverse equation old = new + ε*other recovers every old common-divisor condition.',
          `s_${t.selected},new = s_${t.selected},old - ε*s_${t.other} = ${brackets(t.current.s)}-${brackets(x.unit)}*${brackets(t.unchanged.s)} = ${brackets(t.current.s)}-${brackets(t.coefficientProducts.s)} = ${format(t.next.s)}.`,
          `t_${t.selected},new = t_${t.selected},old - ε*t_${t.other} = ${brackets(t.current.t)}-${brackets(x.unit)}*${brackets(t.unchanged.t)} = ${brackets(t.current.t)}-${brackets(t.coefficientProducts.t)} = ${format(t.next.t)}.`,
          'AFTER:', row('A', x.after.A), row('B', x.after.B),
          `Total norm decreases: ${t.totalNormBefore} -> ${t.totalNormAfter}.`,
          isZero(x.after.A.value) || isZero(x.after.B.value) ? 'A row is now zero: stop subtracting.' : 'Both rows remain nonzero: compare their norms again for the next subtraction.');
        break;
      }
      case 'subtraction-stop':
        lines.push(row('A', item.rows.A), row('B', item.rows.B));
        if (result.bothZero) {
          lines.push('Both inputs were zero. There is no nonzero final row. Use the convention d=0, s=1, t=0; no division by zero is performed.');
        } else {
          lines.push(`The nonzero row is ${item.rawLabel}. Raw GCD=${format(result.rawGcd)}; raw s=${format(result.rawS)}; raw t=${format(result.rawT)}.`,
            `${brackets(result.rawS)}*alpha + ${brackets(result.rawT)}*beta = ${format(result.rawGcd)}.`,
            'The final pair has exactly the divisors of the nonzero row as its common divisors. Every preceding step preserved common divisors, so this raw GCD is already valid.');
        }
        break;
      case 'subtraction-normalize':
        if (result.bothZero) {
          lines.push('The both-zero convention stays d=0, s=1, t=0. Denote the final normalization multiplier by η; here η=1.');
          break;
        }
        lines.push('Normalization is optional mathematically. The website chooses the unique associate with real part > 0 and imaginary part >= 0.');
        item.normalization.associates.forEach(c => lines.push(`${brackets(c.unit)}*${brackets(result.rawGcd)}=${format(c.value)}${c.chosen ? ' [CHOSEN]' : ' [also a valid GCD]'}.`));
        lines.push('Denote the final normalization unit by η; it is separate from the units chosen during subtraction.',
          `Normalization unit η=${format(result.normalizationUnit)}; d=η*rawGCD=${format(result.gcd)}.`,
          `s=η*rawS=${brackets(result.normalizationUnit)}*${brackets(result.rawS)}=${format(result.s)}.`,
          `t=η*rawT=${brackets(result.normalizationUnit)}*${brackets(result.rawT)}=${format(result.t)}.`,
          'Multiplying the raw identity by the same unit multiplies its two coefficients and its right-hand side together.');
        break;
      case 'subtraction-verify': {
        const v = item.verification;
        lines.push(`s*alpha=${brackets(result.s)}*${brackets(result.alpha)}=${format(v.alphaTerm)}.`,
          `t*beta=${brackets(result.t)}*${brackets(result.beta)}=${format(v.betaTerm)}.`,
          `s*alpha+t*beta=${brackets(v.alphaTerm)}+${brackets(v.betaTerm)}=${format(v.identity)}=d.`);
        if (result.bothZero) {
          lines.push('Every Gaussian integer divides zero, including zero itself since 0=0*0. Thus d=0 satisfies both divisibility conditions for the pair (0,0). Quotients by d are not formed.');
        } else {
          lines.push(`alpha/d=${brackets(result.alpha)}/${brackets(result.gcd)}=${format(v.alphaQuotient)}.`,
            `beta/d=${brackets(result.beta)}/${brackets(result.gcd)}=${format(v.betaQuotient)}.`,
            `d*(alpha/d)=${brackets(result.gcd)}*${brackets(v.alphaQuotient)}=${format(result.alpha)}.`,
            `d*(beta/d)=${brackets(result.gcd)}*${brackets(v.betaQuotient)}=${format(result.beta)}.`,
            'Both quotients are Gaussian integers, so d is a common divisor. Every common divisor divides the displayed linear combination, hence divides d. These two checks prove the GCD property.');
        }
        lines.push('All checks are exact.');
        break;
      }
      default: throw new Error(`Unknown subtraction walkthrough stage ${item.kind}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

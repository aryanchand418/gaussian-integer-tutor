/** Exact unit-subtractive Euclidean algorithm from Lecture 15, pages 5–6.
 * A teaching trace contains one literal unit subtraction per recorded step.
 * This module never batches subtractions or falls back to quotient division.
 */
import { G, ZERO, ONE, I, eq, isZero, add, sub, mul, norm, normalize, checkBezout } from './gaussian.js';

export const MAX_SUBTRACTIONS = 200;
const UNIT_ORDER = Object.freeze([ONE, I, G(-1n), G(0n, -1n)]);
const row = (value, s, t) => Object.freeze({ value, s, t });
const pair = (A, B) => Object.freeze({ A, B });
const initialRows = (alpha, beta) => pair(row(alpha, ONE, ZERO), row(beta, ZERO, ONE));

function copyGaussian(value, name) {
  if (!value || typeof value.re !== 'bigint' || typeof value.im !== 'bigint') {
    throw new TypeError(`${name} must have exact BigInt Gaussian-integer coordinates.`);
  }
  return G(value.re, value.im);
}

function validLimit(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_SUBTRACTIONS;
}

/** Keep the original inputs fixed. Each row is value = s*alpha + t*beta.
 * Update the larger-norm row; choose row A when the norms are equal.
 * Among equal smallest candidate norms, choose the first unit in 1,i,-1,-i.
 */
export function egcdSubtractive(alpha, beta, { maxSteps = MAX_SUBTRACTIONS } = {}) {
  alpha = copyGaussian(alpha, 'The first input');
  beta = copyGaussian(beta, 'The second input');
  if (!validLimit(maxSteps)) {
    throw new RangeError(`The subtraction limit must be an integer from 0 through ${MAX_SUBTRACTIONS}.`);
  }

  let rows = initialRows(alpha, beta);
  const steps = [];
  while (!isZero(rows.A.value) && !isZero(rows.B.value)) {
    if (steps.length >= maxSteps) {
      const error = new RangeError(`The lecture method reached its limit of ${maxSteps} individual subtractions. No GCD answer was computed by this method. Choose the division method for these inputs.`);
      error.code = 'SUBTRACTION_LIMIT';
      error.stepsCompleted = steps.length;
      error.limit = maxSteps;
      throw error;
    }

    const updated = norm(rows.A.value) >= norm(rows.B.value) ? 'A' : 'B';
    const fixed = updated === 'A' ? 'B' : 'A';
    const current = rows[updated], other = rows[fixed];
    const candidates = Object.freeze(UNIT_ORDER.map(unit => {
      const product = mul(unit, other.value);
      const value = sub(current.value, product);
      return Object.freeze({ unit, product, value, norm: norm(value) });
    }));
    let chosen = candidates[0];
    for (const candidate of candidates.slice(1)) {
      if (candidate.norm < chosen.norm) chosen = candidate;
    }
    const normBefore = norm(current.value), normAfter = chosen.norm;
    if (normAfter >= normBefore) {
      throw new Error('Internal subtraction invariant failed: no strict norm decrease.');
    }

    const next = row(chosen.value,
      sub(current.s, mul(chosen.unit, other.s)),
      sub(current.t, mul(chosen.unit, other.t)));
    const after = updated === 'A' ? pair(next, rows.B) : pair(rows.A, next);
    steps.push(Object.freeze({ before: rows, updated, unit: chosen.unit,
      candidates, after, normBefore, normAfter }));
    rows = after;
  }

  const bothZero = isZero(alpha) && isZero(beta);
  // For two zero inputs keep row A, whose coefficient pair is (1,0).
  const raw = !isZero(rows.A.value) || bothZero ? rows.A : rows.B;
  const normalized = normalize(raw.value);
  const result = Object.freeze({ method: 'subtraction', alpha, beta,
    gcd: normalized.value,
    s: mul(normalized.multiplier, raw.s),
    t: mul(normalized.multiplier, raw.t),
    rawGcd: raw.value, rawS: raw.s, rawT: raw.t,
    normalizationUnit: normalized.multiplier, bothZero,
    steps: Object.freeze(steps), finalRows: rows, stepLimit: maxSteps });
  verifySubtractionResult(result);
  return result;
}

/** Independently validate the recorded choices, every coefficient identity,
 * continuity of the rows, strict progress, and the final normalized certificate.
 * Throw on a malformed/incomplete trace rather than label it a verified answer.
 */
export function verifySubtractionResult(result) {
  const assert = (condition, message) => {
    if (!condition) throw new Error(`Invalid subtraction result: ${message}`);
  };
  const gaussian = value => !!value && typeof value.re === 'bigint' && typeof value.im === 'bigint';
  const same = (a, b) => gaussian(a) && gaussian(b) && eq(a, b);
  const sameRow = (a, b) => !!a && !!b && same(a.value, b.value) && same(a.s, b.s) && same(a.t, b.t);
  const samePair = (a, b) => !!a && !!b && sameRow(a.A, b.A) && sameRow(a.B, b.B);
  const hasIdentity = item => !!item && gaussian(item.value) && gaussian(item.s) && gaussian(item.t)
    && eq(add(mul(item.s, result.alpha), mul(item.t, result.beta)), item.value);

  assert(result && result.method === 'subtraction', 'the method must be unit subtraction.');
  assert(gaussian(result.alpha) && gaussian(result.beta), 'the original coordinates must be BigInt values.');
  assert(validLimit(result.stepLimit), 'the teaching limit is invalid.');
  assert(Array.isArray(result.steps) && result.steps.length <= result.stepLimit, 'the trace exceeds its teaching limit.');
  let rows = initialRows(result.alpha, result.beta);

  result.steps.forEach((step, index) => {
    const label = `step ${index + 1}`;
    assert(step && samePair(step.before, rows), `${label} does not continue the preceding rows.`);
    assert(!isZero(rows.A.value) && !isZero(rows.B.value), `${label} continues after a zero entry.`);
    const updated = norm(rows.A.value) >= norm(rows.B.value) ? 'A' : 'B';
    const fixed = updated === 'A' ? 'B' : 'A';
    const current = rows[updated], other = rows[fixed];
    assert(step.updated === updated, `${label} updates the wrong row or breaks the equal-norm tie rule.`);
    assert(Array.isArray(step.candidates) && step.candidates.length === 4, `${label} must record all four unit candidates.`);

    let chosenIndex = 0, smallestNorm = null;
    UNIT_ORDER.forEach((unit, candidateIndex) => {
      const candidate = step.candidates[candidateIndex];
      const product = mul(unit, other.value), value = sub(current.value, product), size = norm(value);
      assert(candidate && same(candidate.unit, unit) && same(candidate.product, product)
        && same(candidate.value, value) && candidate.norm === size,
      `${label} has an incorrect candidate or candidate norm.`);
      if (smallestNorm === null || size < smallestNorm) {
        chosenIndex = candidateIndex;
        smallestNorm = size;
      }
    });
    const chosen = step.candidates[chosenIndex];
    assert(same(step.unit, chosen.unit), `${label} does not use the first minimum-norm candidate.`);
    assert(step.normBefore === norm(current.value) && step.normAfter === smallestNorm,
      `${label} has incorrect before/after norms.`);
    assert(step.normAfter < step.normBefore, `${label} does not strictly decrease the updated norm.`);

    const expected = row(chosen.value,
      sub(current.s, mul(chosen.unit, other.s)),
      sub(current.t, mul(chosen.unit, other.t)));
    assert(step.after && sameRow(step.after[fixed], other) && sameRow(step.after[updated], expected),
      `${label} has an incorrect row or coefficient update.`);
    assert(hasIdentity(step.after.A) && hasIdentity(step.after.B), `${label} breaks a Bézout row identity.`);
    rows = step.after;
  });

  assert(samePair(result.finalRows, rows), 'the final rows do not match the end of the trace.');
  assert(isZero(rows.A.value) || isZero(rows.B.value), 'the trace stopped before either entry was zero.');
  assert(hasIdentity(rows.A) && hasIdentity(rows.B), 'a final row is not the stated linear combination.');
  const bothZero = isZero(result.alpha) && isZero(result.beta);
  assert(result.bothZero === bothZero, 'the both-zero flag is incorrect.');
  const raw = !isZero(rows.A.value) || bothZero ? rows.A : rows.B;
  assert(same(result.rawGcd, raw.value) && same(result.rawS, raw.s) && same(result.rawT, raw.t),
    'the raw GCD or its coefficients do not match the surviving row.');
  const normalized = normalize(raw.value);
  assert(same(result.gcd, normalized.value) && same(result.normalizationUnit, normalized.multiplier),
    'the normalized GCD or normalization unit is incorrect.');
  assert(same(result.s, mul(normalized.multiplier, raw.s)) && same(result.t, mul(normalized.multiplier, raw.t)),
    'the final coefficients were not multiplied by the normalization unit.');
  assert(checkBezout(result.alpha, result.beta, result.gcd, result.s, result.t).ok,
    'the final GCD divisibility or Bézout certificate failed.');
  return true;
}

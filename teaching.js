/** Exact, presentation-independent explanations of the Gaussian engine's work.
 * All mathematical values remain BigInts; no DOM, formatting markup, or state.
 */
import {
  ONE, ZERO, UNITS, conj, eq, floorDiv, mul, nearest, sub,
} from './gaussian.js';

/** Reduce a rational number, moving any denominator sign to the numerator.
 * Integer fractions use plain integer text; zero is always represented as 0/1.
 */
export function reduceFraction(n, d) {
  if (typeof n !== 'bigint' || typeof d !== 'bigint') {
    throw new TypeError('Fraction numerator and denominator must be BigInts.');
  }
  if (d === 0n) throw new RangeError('A fraction cannot have denominator zero.');
  if (d < 0n) { n = -n; d = -d; }
  let a = n < 0n ? -n : n;
  let b = d;
  while (b !== 0n) [a, b] = [b, a % b];
  const numerator = n / a;
  const denominator = d / a;
  const text = denominator === 1n
    ? numerator.toString()
    : `${numerator}/${denominator}`;
  return { numerator, denominator, text };
}

/** Explain nearest-integer rounding, with half-integer ties toward +infinity.
 * At an integer both neighbors coincide, both distances are zero, and tie=false.
 */
export function roundingDetails(n, d) {
  const value = reduceFraction(n, d);
  const { numerator, denominator } = value;
  const floor = floorDiv(numerator, denominator);
  const exact = denominator === 1n;
  const ceil = exact ? floor : floor + 1n;
  const remainder = numerator - floor * denominator;
  const lowerDistance = reduceFraction(remainder, denominator);
  const upperDistance = reduceFraction(ceil * denominator - numerator, denominator);
  return {
    exact,
    floor,
    ceil,
    chosen: nearest(numerator, denominator),
    lowerDistance,
    upperDistance,
    tie: !exact && 2n * remainder === denominator,
    value,
  };
}

/** Explain every division in an egcd() result without mutating that result.
 * index is the human-facing step number, starting at 1.
 * Each coefficient pair expresses its row as s*alpha + t*beta.
 */
export function gcdTeaching(result) {
  let dividendCoefficients = { s: ONE, t: ZERO };
  let divisorCoefficients = { s: ZERO, t: ONE };
  return result.steps.map((step, position) => {
    const index = position + 1;
    const remainderCoefficients = {
      s: sub(dividendCoefficients.s, mul(step.quotient, divisorCoefficients.s)),
      t: sub(dividendCoefficients.t, mul(step.quotient, divisorCoefficients.t)),
    };
    if (!eq(remainderCoefficients.s, step.s) || !eq(remainderCoefficients.t, step.t)) {
      throw new Error(`Bézout coefficient recurrence mismatch at Euclidean step ${index}.`);
    }
    const row = {
      index,
      dividendCoefficients,
      divisorCoefficients,
      remainderCoefficients,
      product: mul(step.quotient, step.divisor),
      realRounding: roundingDetails(step.A, step.D),
      imagRounding: roundingDetails(step.B, step.D),
    };
    dividendCoefficients = divisorCoefficients;
    divisorCoefficients = remainderCoefficients;
    return row;
  });
}

/** Undo the normalization unit to recover the raw Bézout coefficients.
 * A Gaussian unit's conjugate is its inverse. The selected entry is determined
 * by the unit, not the value: for gcd(0,0), all four displayed values are zero
 * but only the engine's chosen unit 1 is marked chosen.
 */
export function normalizationTeaching(result) {
  const unit = result.normalizationUnit;
  if (!UNITS.some(candidate => eq(candidate, unit))) {
    throw new Error('The normalization multiplier must be a Gaussian unit.');
  }
  const inverse = conj(unit);
  return {
    rawS: mul(inverse, result.s),
    rawT: mul(inverse, result.t),
    unit,
    associates: UNITS.map(candidate => ({
      unit: candidate,
      value: mul(candidate, result.rawGcd),
      chosen: eq(candidate, unit),
    })),
  };
}

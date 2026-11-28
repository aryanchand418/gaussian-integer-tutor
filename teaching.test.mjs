import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from './gaussian.js';
import {
  gcdTeaching, normalizationTeaching, reduceFraction, roundingDetails,
} from './teaching.js';

const Z = (re, im = 0) => g.G(BigInt(re), BigInt(im));
const same = (actual, expected) => assert.deepEqual(actual, expected);
const combination = (coefficients, alpha, beta) =>
  g.add(g.mul(coefficients.s, alpha), g.mul(coefficients.t, beta));

test('fractions reduce exactly, normalize signs, and reject invalid denominators/types', () => {
  same(reduceFraction(6n, 8n), { numerator: 3n, denominator: 4n, text: '3/4' });
  same(reduceFraction(-6n, 8n), { numerator: -3n, denominator: 4n, text: '-3/4' });
  same(reduceFraction(6n, -8n), reduceFraction(-6n, 8n));
  same(reduceFraction(-6n, -8n), reduceFraction(6n, 8n));
  same(reduceFraction(0n, -87n), { numerator: 0n, denominator: 1n, text: '0' });
  same(reduceFraction(-32n, 8n), { numerator: -4n, denominator: 1n, text: '-4' });
  const huge = 10n ** 85n + 3n;
  same(reduceFraction(huge * 77n, 11n * 77n), {
    numerator: huge, denominator: 11n, text: `${huge}/11`,
  });
  assert.throws(() => reduceFraction(1n, 0n), /denominator zero/);
  assert.throws(() => reduceFraction(1, 2n), /BigInts/);
  assert.throws(() => reduceFraction(1n, 2), /BigInts/);
});

test('positive, negative, and tied rounding report exact neighboring distances', () => {
  const cases = [
    [1n, 4n, 0n, 1n, 0n, '1/4', '3/4', false],
    [3n, 4n, 0n, 1n, 1n, '3/4', '1/4', false],
    [5n, 4n, 1n, 2n, 1n, '1/4', '3/4', false],
    [5n, 3n, 1n, 2n, 2n, '2/3', '1/3', false],
    [-1n, 4n, -1n, 0n, 0n, '3/4', '1/4', false],
    [-3n, 4n, -1n, 0n, -1n, '1/4', '3/4', false],
    [1n, 2n, 0n, 1n, 1n, '1/2', '1/2', true],
    [3n, 2n, 1n, 2n, 2n, '1/2', '1/2', true],
    [-1n, 2n, -1n, 0n, 0n, '1/2', '1/2', true],
    [-3n, 2n, -2n, -1n, -1n, '1/2', '1/2', true],
    [3n, -2n, -2n, -1n, -1n, '1/2', '1/2', true],
  ];
  for (const [n, d, floor, ceil, chosen, lower, upper, tie] of cases) {
    const details = roundingDetails(n, d);
    assert.equal(details.exact, false);
    assert.equal(details.floor, floor);
    assert.equal(details.ceil, ceil);
    assert.equal(details.chosen, chosen);
    assert.equal(details.lowerDistance.text, lower);
    assert.equal(details.upperDistance.text, upper);
    assert.equal(details.tie, tie);
    assert.equal(details.value.numerator * d, n * details.value.denominator);
  }
});

test('integers have a single neighbor and are never reported as half-integer ties', () => {
  for (const integer of [-100n, -1n, 0n, 1n, 100n]) {
    const details = roundingDetails(integer * 12n, 12n);
    assert.equal(details.exact, true);
    assert.equal(details.floor, integer);
    assert.equal(details.ceil, integer);
    assert.equal(details.chosen, integer);
    assert.equal(details.tie, false);
    same(details.lowerDistance, reduceFraction(0n, 1n));
    same(details.upperDistance, reduceFraction(0n, 1n));
  }
});

test('rounding preserves enormous integers and distinctions arbitrarily close to a half', () => {
  const huge = 2n ** 130n + 17n;
  const positive = roundingDetails(3n * huge + 1n, 3n);
  assert.equal(positive.floor, huge);
  assert.equal(positive.ceil, huge + 1n);
  assert.equal(positive.chosen, huge);
  assert.equal(positive.lowerDistance.text, '1/3');
  const negative = roundingDetails(-3n * huge - 1n, 3n);
  assert.equal(negative.floor, -huge - 1n);
  assert.equal(negative.ceil, -huge);
  assert.equal(negative.chosen, -huge);
  assert.equal(negative.lowerDistance.text, '2/3');
  const denominator = 10n ** 90n;
  const midpoint = huge * denominator + denominator / 2n;
  const below = roundingDetails(midpoint - 1n, denominator);
  const at = roundingDetails(midpoint, denominator);
  const above = roundingDetails(midpoint + 1n, denominator);
  assert.equal(below.chosen, huge);
  assert.equal(below.tie, false);
  assert.equal(at.chosen, huge + 1n);
  assert.equal(at.tie, true);
  assert.equal(above.chosen, huge + 1n);
  assert.equal(above.tie, false);
  assert.equal(below.lowerDistance.numerator, denominator / 2n - 1n);
  assert.equal(below.lowerDistance.denominator, denominator);
});

function verifyTeaching(alpha, beta) {
  const result = g.egcd(alpha, beta);
  const rows = gcdTeaching(result);
  assert.equal(rows.length, result.steps.length);
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const step = result.steps[i];
    assert.equal(row.index, i + 1);
    same(combination(row.dividendCoefficients, alpha, beta), step.dividend);
    same(combination(row.divisorCoefficients, alpha, beta), step.divisor);
    same(combination(row.remainderCoefficients, alpha, beta), step.remainder);
    same(row.remainderCoefficients, { s: step.s, t: step.t });
    if (i === 0) {
      same(row.dividendCoefficients, { s: g.ONE, t: g.ZERO });
      same(row.divisorCoefficients, { s: g.ZERO, t: g.ONE });
    } else {
      same(row.dividendCoefficients, rows[i - 1].divisorCoefficients);
      same(row.divisorCoefficients, rows[i - 1].remainderCoefficients);
    }
    same(g.add(row.product, step.remainder), step.dividend);
    assert.equal(g.norm(row.product), g.norm(step.quotient) * g.norm(step.divisor));
    assert.equal(row.realRounding.chosen, step.quotient.re);
    assert.equal(row.imagRounding.chosen, step.quotient.im);
    assert.equal(row.realRounding.value.numerator * step.D,
      step.A * row.realRounding.value.denominator);
    assert.equal(row.imagRounding.value.numerator * step.D,
      step.B * row.imagRounding.value.denominator);
    const realErrorNumerator = step.A - step.quotient.re * step.D;
    const imagErrorNumerator = step.B - step.quotient.im * step.D;
    assert.equal(g.norm(step.remainder) * step.D,
      realErrorNumerator ** 2n + imagErrorNumerator ** 2n);
    assert(2n * g.norm(step.remainder) <= step.D);
    assert(g.norm(step.remainder) < g.norm(step.divisor));
  }
  const normalization = normalizationTeaching(result);
  same(g.add(g.mul(normalization.rawS, alpha), g.mul(normalization.rawT, beta)), result.rawGcd);
  same(g.mul(normalization.unit, normalization.rawS), result.s);
  same(g.mul(normalization.unit, normalization.rawT), result.t);
  same(g.mul(normalization.unit, result.rawGcd), result.gcd);
  assert.equal(g.norm(result.gcd), g.norm(result.rawGcd));
  assert.equal(normalization.associates.length, 4);
  assert.equal(normalization.associates.filter(associate => associate.chosen).length, 1);
  for (const associate of normalization.associates) {
    assert.equal(g.norm(associate.unit), 1n);
    same(associate.value, g.mul(associate.unit, result.rawGcd));
    assert.equal(g.norm(associate.value), g.norm(result.rawGcd));
    if (associate.chosen) {
      same(associate.unit, result.normalizationUnit);
      same(associate.value, result.gcd);
    }
  }
  return { result, rows, normalization };
}

test('the screenshot example exposes every product, raw coefficient, and normalization unit', () => {
  const { result, rows, normalization } = verifyTeaching(Z(35, 5), Z(12, -12));
  assert.equal(rows.length, 4);
  same(rows[0].product, Z(36, 12));
  same(rows[0].remainderCoefficients, { s: Z(1), t: Z(-1, -2) });
  same(rows[1].remainderCoefficients, { s: Z(-1, -2), t: Z(-2, 4) });
  same(rows[2].remainderCoefficients, { s: Z(3, 4), t: Z(3, -10) });
  same(rows[3].remainderCoefficients, { s: Z(-12), t: Z(15, 20) });
  assert.equal(rows[0].realRounding.value.text, '5/4');
  assert.equal(rows[0].imagRounding.value.text, '5/3');
  same(normalization.rawS, Z(3, 4));
  same(normalization.rawT, Z(3, -10));
  same(normalization.unit, g.I);
  same(result.s, Z(-4, 3));
  same(result.t, Z(10, 3));
});

test('both-zero, one-zero, and unit cases retain meaningful initial coefficients', () => {
  const bothZero = verifyTeaching(g.ZERO, g.ZERO);
  same(bothZero.rows, []);
  same(bothZero.normalization.rawS, g.ONE);
  same(bothZero.normalization.rawT, g.ZERO);
  same(bothZero.normalization.unit, g.ONE);
  assert(bothZero.normalization.associates.every(associate => g.isZero(associate.value)));
  same(bothZero.normalization.associates.map(associate => associate.chosen), [true, false, false, false]);
  for (const z of [...g.UNITS, Z(2, 3), Z(-2, -3)]) {
    const zeroBeta = verifyTeaching(z, g.ZERO);
    same(zeroBeta.rows, []);
    same(zeroBeta.normalization.rawS, g.ONE);
    same(zeroBeta.normalization.rawT, g.ZERO);
    const zeroAlpha = verifyTeaching(g.ZERO, z);
    assert.equal(zeroAlpha.rows.length, 1);
    same(zeroAlpha.normalization.rawS, g.ZERO);
    same(zeroAlpha.normalization.rawT, g.ONE);
  }
});

test('all small signed inputs satisfy complete coefficient and norm identities', () => {
  let count = 0;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++)
    for (let c = -2; c <= 2; c++) for (let d = -2; d <= 2; d++) {
      verifyTeaching(Z(a, b), Z(c, d));
      count++;
    }
  assert.equal(count, 625);
});

test('reproducible random small inputs and huge exact inputs satisfy the complete recurrence', () => {
  let seed = 20261127;
  const coordinate = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return BigInt(seed % 101) - 50n;
  };
  for (let i = 0; i < 300; i++) {
    verifyTeaching(g.G(coordinate(), coordinate()), g.G(coordinate(), coordinate()));
  }
  verifyTeaching(g.G(10n ** 100n + 17n, -(10n ** 85n) + 23n),
    g.G(10n ** 70n - 3n, 10n ** 60n + 5n));
});

test('helpers leave engine results untouched and reject a mismatched coefficient recurrence', () => {
  const result = g.egcd(Z(35, 5), Z(12, -12));
  const before = structuredClone(result);
  const deepFreeze = value => {
    if (value && typeof value === 'object') {
      Object.values(value).forEach(deepFreeze);
      Object.freeze(value);
    }
    return value;
  };
  deepFreeze(result);
  gcdTeaching(result);
  normalizationTeaching(result);
  same(result, before);
  const wrongS = structuredClone(result);
  wrongS.steps[0].s = g.add(wrongS.steps[0].s, g.ONE);
  assert.throws(() => gcdTeaching(wrongS), /recurrence mismatch at Euclidean step 1/);
  const wrongT = structuredClone(result);
  wrongT.steps[2].t = g.add(wrongT.steps[2].t, g.I);
  assert.throws(() => gcdTeaching(wrongT), /recurrence mismatch at Euclidean step 3/);
  const invalidUnit = { ...result, normalizationUnit: Z(2) };
  assert.throws(() => normalizationTeaching(invalidUnit), /Gaussian unit/);
});

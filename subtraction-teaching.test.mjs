import test from 'node:test';
import assert from 'node:assert/strict';
import { G, ZERO, ONE, UNITS, eq, add, mul, sub, norm } from './gaussian.js';
import { egcdSubtractive } from './subtraction.js';
import { buildSubtractionWalkthrough, subtractionTranscript } from './subtraction-teaching.js';

const Z = (a, b = 0) => G(BigInt(a), BigInt(b));
const combine = (r, result) => add(mul(r.s, result.alpha), mul(r.t, result.beta));

test('the lecture example retains every candidate and coefficient update in chronological order', () => {
  const result = egcdSubtractive(Z(11, 7), Z(7, -6));
  const stages = buildSubtractionWalkthrough(result);
  assert.equal(result.steps.length, 6);
  assert.deepEqual(stages.map(s => s.kind), [
    'subtraction-setup', 'subtraction-initialize',
    ...Array(6).fill('subtraction-update'),
    'subtraction-stop', 'subtraction-normalize', 'subtraction-verify'
  ]);
  assert.deepEqual(stages.map(s => s.number), Array.from({ length: stages.length }, (_, i) => i + 1));
  assert.equal(new Set(stages.map(s => s.id)).size, stages.length);
  assert(stages.every(s => !Object.hasOwn(s, 'divisionIndex')), 'Subtraction stages must not activate the quotient-rounding lattice.');
  const updates = stages.filter(s => s.kind === 'subtraction-update');
  const expectedPairs = [
    [Z(5), Z(7, -6)], [Z(5), Z(2, -6)], [Z(5), Z(2, -1)],
    [Z(3, 1), Z(2, -1)], [Z(1, 2), Z(2, -1)], [ZERO, Z(2, -1)]
  ];
  updates.forEach((s, index) => {
    assert.equal(s.subtractionIndex, index);
    assert.deepEqual(s.step, result.steps[index]);
    assert.deepEqual([s.step.after.A.value, s.step.after.B.value], expectedPairs[index]);
    const t = s.teaching;
    assert.deepEqual(s.step.candidates.map(c => c.unit), UNITS);
    assert.deepEqual(sub(t.current.s, t.coefficientProducts.s), t.next.s);
    assert.deepEqual(sub(t.current.t, t.coefficientProducts.t), t.next.t);
    for (const row of [t.current, t.unchanged, t.next]) assert.deepEqual(combine(row, result), row.value);
    assert(t.totalNormAfter < t.totalNormBefore);
  });
  assert.deepEqual(updates[4].teaching.minimumTies, [ONE, Z(0, 1)]);
  assert.equal(updates[5].teaching.rowNormsTied, true);
  assert.equal(updates[5].teaching.selected, 'A');
  assert.equal(stages.at(-3).rawLabel, 'B');
  assert.deepEqual(stages.at(-2).normalization.rawS, Z(-1, 1));
  assert.deepEqual(stages.at(-2).normalization.rawT, Z(2, 1));
  assert.deepEqual(stages.at(-1).verification.identity, Z(1, 2));
  assert.deepEqual(result.s, Z(-1, -1));
  assert.deepEqual(result.t, Z(-1, 2));
});

test('zero inputs and all normalization units have complete certificates without division by zero', () => {
  const cases = [[ZERO, ZERO], [Z(-3, -4), ZERO], [ZERO, Z(3, -4)]];
  for (const unit of UNITS) cases.push([mul(unit, Z(1, 2)), ZERO]);
  for (const [alpha, beta] of cases) {
    const result = egcdSubtractive(alpha, beta), stages = buildSubtractionWalkthrough(result);
    assert.equal(stages.length, 5);
    assert.equal(stages.filter(s => s.kind === 'subtraction-update').length, 0);
    assert.deepEqual(stages.at(-1).verification.identity, result.gcd);
    if (result.bothZero) {
      assert.equal(stages.at(-1).verification.alphaQuotient, null);
      assert.equal(stages.at(-1).verification.betaQuotient, null);
      assert.match(subtractionTranscript(result, stages), /no division by zero/i);
    } else {
      assert.deepEqual(mul(stages.at(-1).verification.alphaQuotient, result.gcd), alpha);
      assert.deepEqual(mul(stages.at(-1).verification.betaQuotient, result.gcd), beta);
      const associates = stages.at(-2).normalization.associates;
      assert.equal(associates.length, 4);
      assert.equal(associates.filter(a => a.chosen).length, 1);
      assert.deepEqual(associates.find(a => a.chosen).value, result.gcd);
      assert(associates.every(a => norm(a.value) === norm(result.gcd)));
    }
  }
});

test('plain-text export retains all four candidates, both coefficient calculations, and both exact quotient checks', () => {
  const result = egcdSubtractive(Z(11, 7), Z(7, -6)), stages = buildSubtractionWalkthrough(result);
  const text = subtractionTranscript(result, stages);
  assert.equal((text.match(/^STEP /gm) || []).length, stages.length);
  assert.equal((text.match(/^ε=/gm) || []).length, result.steps.length * 4);
  assert.equal((text.match(/^s_[AB],new =/gm) || []).length, result.steps.length);
  assert.equal((text.match(/^t_[AB],new =/gm) || []).length, result.steps.length);
  assert.match(text, /Minimum-norm tie/);
  assert.match(text, /Equal row norms: choose A/);
  assert.match(text, /Raw GCD=2 - i; raw s=-1 \+ i; raw t=2 \+ i/);
  assert.match(text, /s=η\*rawS=\(i\)\*\(-1 \+ i\)=-1 - i/);
  assert.match(text, /t=η\*rawT=\(i\)\*\(2 \+ i\)=-1 \+ 2i/);
  assert.match(text, /alpha\/d=\(11 \+ 7i\)\/\(1 \+ 2i\)=5 - 3i/);
  assert.match(text, /beta\/d=\(7 - 6i\)\/\(1 \+ 2i\)=-1 - 4i/);
  assert.doesNotMatch(text, /\\\(|\\\[|\\frac|\\alpha/);
  assert(text.indexOf('STEP 1:') < text.indexOf('STEP 2:'));
  assert(text.indexOf('The nonzero row is B.') < text.indexOf('Normalization unit η=i'));
  assert.match(text, /need not be smaller than the other row’s norm/);
});

test('walkthrough construction leaves the frozen exact trace untouched and rejects a false certificate', () => {
  const result = egcdSubtractive(Z(35, 5), Z(12, -12)), before = structuredClone(result);
  const stages = buildSubtractionWalkthrough(result);
  assert.deepEqual(result, before);
  assert(eq(stages.at(-1).verification.identity, result.gcd));
  const bad = structuredClone(result); bad.s = Z(999);
  assert.throws(() => buildSubtractionWalkthrough(bad), /Invalid subtraction result/);
});

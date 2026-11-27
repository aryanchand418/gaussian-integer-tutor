import test from 'node:test';
import assert from 'node:assert/strict';
import { G, norm, divRem, egcd, mul, isZero } from './gaussian.js';
import { PRACTICE_QUESTIONS, evaluatePracticeAnswer, practiceSolution } from './practice.js';
const coordinates = (prefix, z) => ({ [`${prefix}Re`]: String(z.re), [`${prefix}Im`]: String(z.im) });

test('practice parsing identifies invalid fields and retains arbitrary precision', () => {
  const z = G(9007199254740993n, 2n);
  assert.equal(evaluatePracticeAnswer({ mode: 'norm', z }, { answer: String(norm(z)) }).ok, true);
  const result = evaluatePracticeAnswer(PRACTICE_QUESTIONS.division[0], { qRe: '1.5', qIm: '', rRe: '0', rIm: '1e2' });
  assert.equal(result.reason, 'input');
  assert.deepEqual(result.errors.map(x => x.key), ['qRe', 'qIm', 'rIm']);
  assert.equal(evaluatePracticeAnswer({ mode: 'norm', z }, { answer: '9'.repeat(101) }).reason, 'input');
});
test('division practice accepts a valid alternative tie and diagnoses the norm separately', () => {
  const q = { mode: 'division', z: G(1n), w: G(1n, 1n) };
  assert.equal(evaluatePracticeAnswer(q, { qRe: '0', qIm: '0', rRe: '1', rIm: '0' }).ok, true);
  const wrongNorm = evaluatePracticeAnswer(q, { qRe: '3', qIm: '0', rRe: '-2', rIm: '-3' });
  assert.equal(wrongNorm.reason, 'norm-bound');
  assert.match(wrongNorm.message, /identity is correct/);
  assert.equal(evaluatePracticeAnswer(q, { qRe: '0', qIm: '0', rRe: '0', rIm: '0' }).reason, 'identity');
});
test('certificate practice accepts associates and alternative coefficients but checks divisibility', () => {
  const q = { mode: 'certificate', alpha: G(2n), beta: G(4n) };
  assert.equal(evaluatePracticeAnswer(q, { ...coordinates('d', G(-2n)), ...coordinates('s', G(-1n)), ...coordinates('t', G(0n)) }).ok, true);
  assert.equal(evaluatePracticeAnswer(q, { ...coordinates('d', G(2n)), ...coordinates('s', G(3n)), ...coordinates('t', G(-1n)) }).ok, true);
  assert.equal(evaluatePracticeAnswer(q, { ...coordinates('d', G(6n)), ...coordinates('s', G(1n)), ...coordinates('t', G(1n)) }).reason, 'not-common-divisor');
});
test('every shipped question has a valid worked answer, including zero and unit examples', () => {
  for (const q of PRACTICE_QUESTIONS.norm) {
    assert.equal(evaluatePracticeAnswer(q, { answer: String(norm(q.z)) }).ok, true);
    assert.ok(practiceSolution(q).length >= 2);
  }
  for (const q of PRACTICE_QUESTIONS.division) {
    assert.equal(isZero(q.w), false);
    const { quotient, remainder } = divRem(q.z, q.w);
    assert.equal(evaluatePracticeAnswer(q, { ...coordinates('q', quotient), ...coordinates('r', remainder) }).ok, true);
    assert.ok(practiceSolution(q).length >= 2);
  }
  for (const q of PRACTICE_QUESTIONS.certificate) {
    assert.equal(isZero(q.alpha) && isZero(q.beta), false);
    const { gcd, s, t } = egcd(q.alpha, q.beta), unit = G(0n, 1n);
    assert.equal(evaluatePracticeAnswer(q, { ...coordinates('d', mul(unit, gcd)), ...coordinates('s', mul(unit, s)), ...coordinates('t', mul(unit, t)) }).ok, true);
    assert.ok(practiceSolution(q).length >= 2);
  }
});

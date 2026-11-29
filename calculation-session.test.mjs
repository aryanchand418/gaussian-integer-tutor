import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeComputation, normalizeSession, inputsMatchComputation,
  readCalculationSession, saveCalculationSession } from './calculation-session.js';

const factor = () => ({ version: 1, mode: 'factor', gcdMethod: 'division',
  inputs: { 'alpha-re': '-9', 'alpha-im': '2', 'beta-re': '12', 'beta-im': '-12' },
  computation: { operation: 'factor', alpha: { re: '-9', im: '2' } },
  view: { selected: 3, showAll: true, latticeView: 'relative',
    openStepDetails: { 3: [true, false] }, resumeAnchor: 'walkthrough-step-4-part-2' }, exampleIndex: 8 });

test('factorization request and reading position survive a storage round trip, without storing an answer', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const saved = factor();
  saved.result = { unit: 'untrusted', factors: ['fake'] };
  assert.equal(saveCalculationSession(storage, 'tutor', saved), true);
  const restored = readCalculationSession(storage, 'tutor');
  assert.deepEqual(restored.computation, saved.computation);
  assert.equal(restored.view.selected, 3);
  assert.equal(restored.view.showAll, true);
  assert.equal(restored.view.resumeAnchor, 'walkthrough-step-4-part-2');
  assert.deepEqual(restored.view.openStepDetails, { 3: [true, false] });
  assert.equal('result' in restored, false);
});

test('edited and incomplete fields remain distinct from the previous successful calculation', () => {
  const saved = factor();
  saved.inputs['alpha-re'] = '-';
  const restored = normalizeSession(saved);
  assert.equal(restored.inputs['alpha-re'], '-');
  assert.equal(restored.computation.alpha.re, '-9');
  assert.equal(inputsMatchComputation(restored.inputs, restored.computation), false);
  saved.inputs['alpha-re'] = '-09';
  assert.equal(inputsMatchComputation(saved.inputs, saved.computation), true);
  saved.inputs['beta-re'] = 'unfinished';
  assert.equal(inputsMatchComputation(saved.inputs, saved.computation), true, 'hidden beta inputs do not change a factorization');
});

test('zero GCD inputs remain valid for both methods; zero factorization does not restart', () => {
  for (const method of ['division', 'subtraction']) {
    const request = { operation: 'gcd', method, alpha: { re: '0', im: '0' }, beta: { re: '0', im: '0' } };
    assert.deepEqual(normalizeComputation(request), request);
  }
  assert.equal(normalizeComputation({ operation: 'factor', alpha: { re: '0', im: '0' } }), null);
});

test('restored requests obey the same coordinate bounds as the calculator', () => {
  assert.equal(normalizeComputation({ operation: 'factor', alpha: { re: '1000001', im: '0' } }), null);
  assert.ok(normalizeComputation({ operation: 'factor', alpha: { re: '-1000000', im: '1000000' } }));
  const gcd = { operation: 'gcd', method: 'division', alpha: { re: '9'.repeat(100), im: '0' }, beta: { re: '1', im: '0' } };
  assert.ok(normalizeComputation(gcd));
  gcd.alpha.re += '9';
  assert.equal(normalizeComputation(gcd), null);
  gcd.alpha.re = '1.5';
  assert.equal(normalizeComputation(gcd), null);
});

test('corrupt, old-version, mismatched-method, and malicious view state are discarded safely', () => {
  assert.equal(normalizeSession({ ...factor(), version: 999 }), null);
  assert.equal(normalizeSession({ ...factor(), mode: 'execute' }), null);
  assert.equal(normalizeSession({ ...factor(), gcdMethod: 'other' }), null);
  const value = factor();
  value.mode = 'gcd';
  assert.equal(normalizeSession(value).computation, null);
  value.computation = { operation: 'gcd', method: 'subtraction', alpha: { re: '1', im: '0' }, beta: { re: '1', im: '0' } };
  assert.equal(normalizeSession(value).computation, null, 'a saved result must belong to the selected method');
  value.view = { selected: -2, resumeAnchor: 'javascript:alert(1)', latticeView: 'other' };
  assert.deepEqual(normalizeSession(value).view.resumeAnchor, '');
  assert.equal(normalizeSession(value).view.selected, 0);
  assert.equal(normalizeSession(value).view.latticeView, 'actual');
  assert.equal(readCalculationSession({ getItem: () => '{bad' }, 'x'), null);
  assert.equal(readCalculationSession({ getItem: () => ' '.repeat(100001) }, 'x'), null);
  value.inputs['alpha-re'] = '9'.repeat(4097);
  assert.equal(normalizeSession(value), null, 'editable input snapshots are bounded too');
});

test('unavailable or full session storage cannot prevent a calculation', () => {
  const denied = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); } };
  assert.equal(readCalculationSession(denied, 'x'), null);
  assert.equal(saveCalculationSession(denied, 'x', factor()), false);
  assert.equal(readCalculationSession(null, 'x'), null);
  assert.equal(saveCalculationSession(null, 'x', factor()), false);
});

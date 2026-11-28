import test from 'node:test';
import assert from 'node:assert/strict';
import { G, egcd, factor, norm, reconstruct } from './gaussian.js';
import { MAX_SUBTRACTIONS, verifySubtractionResult } from './subtraction.js';

// Run the actual module-worker entry point. Structured cloning on both sides
// models the browser boundary, including preservation of exact BigInt values.
const replies = [];
const host = { postMessage(message) { replies.push(structuredClone(message)); } };
const hadSelf = Object.hasOwn(globalThis, 'self');
const priorSelf = globalThis.self;
globalThis.self = host;
try { await import('./worker.js'); }
finally {
  if (hadSelf) globalThis.self = priorSelf;
  else delete globalThis.self;
}
assert.equal(typeof host.onmessage, 'function');

function dispatch(request) {
  const previouslyHadSelf = Object.hasOwn(globalThis, 'self');
  const previousSelf = globalThis.self;
  replies.length = 0;
  globalThis.self = host;
  try { host.onmessage({ data: structuredClone(request) }); }
  finally {
    if (previouslyHadSelf) globalThis.self = previousSelf;
    else delete globalThis.self;
  }
  assert.equal(replies.length, 1, 'every request sends exactly one response');
  assert.equal(replies[0].id, request.id, 'response retains its request identifier');
  return replies[0];
}

const coordinates = (re, im = 0) => ({ re: String(re), im: String(im) });
const lecture = { operation: 'gcd', alpha: coordinates(11, 7), beta: coordinates(7, -6) };

test('GCD worker defaults to division and dispatches the explicit division method', () => {
  const expected = egcd(G(11n, 7n), G(7n, -6n));
  for (const method of [undefined, 'division']) {
    const response = dispatch({ id: `division-${method}`, ...lecture, method });
    assert.equal(response.ok, true);
    assert.deepEqual(response.result, expected);
    assert.equal(response.result.steps.length, 3);
    assert(response.result.steps.every(step => step.quotient && step.remainder));
    assert.equal(typeof response.result.gcd.re, 'bigint');
  }
});

test('GCD worker dispatches literal unit subtraction with its complete coefficient trace', () => {
  const response = dispatch({ id: 'lecture-subtraction', ...lecture, method: 'subtraction' });
  assert.equal(response.ok, true);
  assert.equal(response.result.method, 'subtraction');
  assert.equal(response.result.steps.length, 6);
  assert.equal(response.result.stepLimit, MAX_SUBTRACTIONS);
  assert(response.result.steps.every(step => norm(step.unit) === 1n));
  assert.deepEqual(response.result.steps[0].after.A.value, G(5n));
  assert.deepEqual(response.result.gcd, G(1n, 2n));
  assert.equal(verifySubtractionResult(response.result), true);
});

test('unknown GCD methods produce a failure instead of silently selecting division', () => {
  for (const method of ['unknown', '', 'Subtraction', null, 1]) {
    const response = dispatch({ id: `bad-method-${String(method)}`, ...lecture, method });
    assert.equal(response.ok, false);
    assert.match(response.message, /Choose division or lecture subtraction/);
    assert.equal(Object.hasOwn(response, 'result'), false);
  }
});

test('factorization dispatch remains identical to the existing exact factorization engine', () => {
  const input = G(-12n, 14n);
  const expected = factor(input);
  for (const method of [undefined, 'division', 'subtraction']) {
    const response = dispatch({ id: `factor-${method}`, operation: 'factor',
      alpha: coordinates(-12, 14), method });
    assert.equal(response.ok, true);
    assert.deepEqual(response.result, expected);
    assert.deepEqual(reconstruct(response.result), input);
    assert.equal(typeof response.result.factors[0].exponent, 'bigint');
  }
});

test('SUBTRACTION_LIMIT crosses the worker boundary without any partial success or fallback', () => {
  const request = { id: 'limit', operation: 'gcd', method: 'subtraction',
    alpha: coordinates(MAX_SUBTRACTIONS + 1), beta: coordinates(1) };
  const failure = dispatch(request);
  assert.equal(failure.ok, false);
  assert.equal(failure.code, 'SUBTRACTION_LIMIT');
  assert.match(failure.message, /No GCD answer was computed/);
  assert.match(failure.message, /Choose the division method/);
  assert.equal(Object.hasOwn(failure, 'result'), false);
  assert.equal(Object.hasOwn(failure, 'gcd'), false);

  // A fresh, explicitly requested division run can still use the same worker.
  const retry = dispatch({ ...request, id: 'explicit-division-retry', method: 'division' });
  assert.equal(retry.ok, true);
  assert.deepEqual(retry.result.gcd, G(1n));
  assert.equal(retry.result.steps.length, 1);
});

test('worker rejects malformed coordinates and operations through its error response', () => {
  for (const request of [
    { id: 'numeric-coordinate', ...lecture, alpha: { re: 11, im: 7 } },
    { id: 'missing-beta', operation: 'gcd', alpha: coordinates(11) },
    { id: 'unknown-operation', operation: 'other', alpha: coordinates(11) }
  ]) {
    const response = dispatch(request);
    assert.equal(response.ok, false);
    assert.equal(typeof response.message, 'string');
    assert(response.message.length > 0);
    assert.equal(Object.hasOwn(response, 'result'), false);
  }
});

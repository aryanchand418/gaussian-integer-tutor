import test from 'node:test';
import assert from 'node:assert/strict';
import { G, norm, divRem, egcd, mul, isZero, UNITS, conj, format } from './gaussian.js';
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

test('primality practice distinguishes off-axis primes, axis primes, composites, units and zero', () => {
  const answers=['prime','prime','composite','unit','zero'];
  PRACTICE_QUESTIONS.primality.forEach((q,i)=>{
    assert.equal(evaluatePracticeAnswer(q,{classification:answers[i]}).ok,true);
    assert.equal(evaluatePracticeAnswer(q,{classification:answers[(i+2)%answers.length]}).ok,false);
    assert.match(q.source,/Self-made/);
    assert.ok(practiceSolution(q).length>=2);
  });
  assert.equal(evaluatePracticeAnswer({mode:'primality',z:G(2n)},{classification:'composite'}).ok,true);
  assert.equal(evaluatePracticeAnswer({mode:'primality',z:G(0n,-3n)},{classification:'prime'}).ok,true);
  assert.equal(evaluatePracticeAnswer(PRACTICE_QUESTIONS.primality[0],{classification:'__proto__'}).reason,'input');
});

test('candidate practice distinguishes norm-prime rules from exact Gaussian divisibility',()=>{
  const answers=[
    {rule:'ramified',divides:'yes',...coordinates('q',G(2n,-1n))},
    {rule:'split',divides:'yes',...coordinates('q',G(-1n,4n))},
    {rule:'split',divides:'no'},
    {rule:'inert',divides:'yes',...coordinates('q',G(1n,1n))},
    {rule:'split',divides:'no'}
  ];
  PRACTICE_QUESTIONS.candidate.forEach((q,i)=>{
    assert.equal(evaluatePracticeAnswer(q,answers[i]).ok,true,`question ${i+1}`);
    assert.ok(practiceSolution(q).length>=3);
    assert.equal(q.source,'Self-made practice');
  });
  assert.equal(evaluatePracticeAnswer(PRACTICE_QUESTIONS.candidate[0],{...answers[0],rule:'inert'}).reason,'candidate-rule');
  assert.equal(evaluatePracticeAnswer(PRACTICE_QUESTIONS.candidate[0],{...answers[0],qRe:'1'}).reason,'quotient');
  assert.equal(evaluatePracticeAnswer(PRACTICE_QUESTIONS.candidate[2],{rule:'split',divides:'yes',qRe:'-3',qIm:'3'}).reason,'divisibility');
  // Hidden quotient fields do not invalidate a correct No answer.
  assert.equal(evaluatePracticeAnswer(PRACTICE_QUESTIONS.candidate[2],{rule:'split',divides:'no',qRe:'1.5',qIm:''}).ok,true);
  const missing=evaluatePracticeAnswer(PRACTICE_QUESTIONS.candidate[0],{rule:'ramified',divides:'yes',qRe:'',qIm:''});
  assert.deepEqual(missing.errors.map(e=>e.key),['qRe','qIm']);
});

const factorAnswer=(unit,factors)=>({unit,...Object.assign({},...factors.map((p,i)=>coordinates(`f${i+1}`,p)))});
test('factorization practice checks explicit products, repeated factors, and the unit case',()=>{
  const witnesses=[
    factorAnswer('i',[G(1n,2n),G(4n,1n)]),
    factorAnswer('-i',[G(1n,2n),G(2n,1n)]),
    factorAnswer('1',[G(3n),G(1n,1n)]),
    factorAnswer('1',[G(1n,1n),G(1n,1n)]),
    factorAnswer('-i',[])
  ];
  PRACTICE_QUESTIONS.factorization.forEach((q,i)=>{
    assert.equal(evaluatePracticeAnswer(q,witnesses[i]).ok,true,`question ${i+1}`);
    assert.ok(practiceSolution(q).length>=2);
    assert.equal(q.source,'Self-made practice');
  });
  assert.equal(evaluatePracticeAnswer(PRACTICE_QUESTIONS.factorization[0],{...witnesses[0],unit:'1'}).reason,'product');
  assert.equal(evaluatePracticeAnswer(PRACTICE_QUESTIONS.factorization[4],{unit:'i'}).reason,'product');
  assert.equal(evaluatePracticeAnswer({mode:'factorization',z:G(0n),factorCount:0},{unit:'1'}).reason,'zero-input');
});

test('factorization answers accept all unit associates and either factor order',()=>{
  const q=PRACTICE_QUESTIONS.factorization[0],a=G(1n,2n),b=G(4n,1n),originalUnit=G(0n,1n);
  for(const u of UNITS) for(const v of UNITS) {
    const unit=mul(originalUnit,conj(mul(u,v))),factors=[mul(u,a),mul(v,b)];
    assert.equal(evaluatePracticeAnswer(q,factorAnswer(format(unit),factors)).ok,true);
    assert.equal(evaluatePracticeAnswer(q,factorAnswer(format(unit),factors.toReversed())).ok,true);
  }
});

test('a correct product alone does not certify a prime factorization',()=>{
  const q=PRACTICE_QUESTIONS.factorization[0];
  const compositeAndUnit=factorAnswer('1',[q.z,G(1n)]);
  assert.equal(evaluatePracticeAnswer(q,compositeAndUnit).reason,'not-prime');
  assert.match(evaluatePracticeAnswer(q,compositeAndUnit).message,/Factor 1 is composite/);
  assert.equal(evaluatePracticeAnswer(q,factorAnswer('i',[G(0n),G(4n,1n)])).reason,'not-prime');
  assert.equal(evaluatePracticeAnswer(q,factorAnswer('i',[G(1n),G(4n,1n)])).reason,'not-prime');
});

test('factor entry validation bounds work before primality tests and identifies invalid fields',()=>{
  const q=PRACTICE_QUESTIONS.factorization[0],valid=factorAnswer('i',[G(1n,2n),G(4n,1n)]);
  for(const guess of ['9'.repeat(100),'9'.repeat(101),'1.5','1e9','']) {
    const result=evaluatePracticeAnswer(q,{...valid,f1Re:guess});
    assert.equal(result.reason,'input');
    assert.ok(result.errors.some(e=>e.key==='f1Re'));
  }
  assert.equal(evaluatePracticeAnswer(q,{...valid,unit:'__proto__'}).reason,'input');
  assert.equal(evaluatePracticeAnswer(q,{...valid,f1Re:'-10'}).reason,'input');
});

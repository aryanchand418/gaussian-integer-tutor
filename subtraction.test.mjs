import test from 'node:test';
import assert from 'node:assert/strict';
import { G, ONE, ZERO, I, UNITS, add, mul, norm, eq, egcd, checkBezout, normalize } from './gaussian.js';
import { MAX_SUBTRACTIONS, egcdSubtractive, verifySubtractionResult } from './subtraction.js';

const Z = (a, b = 0) => G(BigInt(a), BigInt(b));
const copy = value => structuredClone(value);
const certificate = result => assert(checkBezout(result.alpha, result.beta, result.gcd, result.s, result.t).ok);

test('Lecture 15 example reproduces all six literal unit subtractions', () => {
  const result = egcdSubtractive(Z(11,7), Z(7,-6));
  const expected = [
    [Z(5), Z(7,-6)], [Z(5), Z(2,-6)], [Z(5), Z(2,-1)],
    [Z(3,1), Z(2,-1)], [Z(1,2), Z(2,-1)], [ZERO, Z(2,-1)]
  ];
  assert.equal(result.steps.length, 6);
  result.steps.forEach((step, i) => {
    assert.deepEqual([step.after.A.value, step.after.B.value], expected[i]);
    assert(step.normAfter < step.normBefore);
  });
  assert.deepEqual(result.steps.map(step => step.unit), [I, ONE, Z(0,-1), ONE, ONE, I]);
  assert.deepEqual(result.rawGcd, Z(2,-1));
  assert.deepEqual(result.normalizationUnit, I);
  assert.deepEqual(result.gcd, Z(1,2));
  certificate(result);
  assert.equal(verifySubtractionResult(result), true);
});

test('2401 small input pairs agree with quotient Euclid and preserve every row identity', () => {
  let count = 0;
  for (let a=-3; a<=3; a++) for (let b=-3; b<=3; b++)
    for (let c=-3; c<=3; c++) for (let d=-3; d<=3; d++) {
      const alpha=Z(a,b), beta=Z(c,d), result=egcdSubtractive(alpha,beta);
      assert.deepEqual(result.gcd,egcd(alpha,beta).gcd);
      certificate(result);
      for (const step of result.steps) {
        assert(norm(step.before[step.updated].value) >= norm(step.before[step.updated==='A'?'B':'A'].value));
        assert(step.normAfter < step.normBefore);
        for (const row of Object.values(step.after)) {
          assert.deepEqual(add(mul(row.s,alpha),mul(row.t,beta)),row.value);
        }
      }
      assert.equal(verifySubtractionResult(result),true);
      count++;
    }
  assert.equal(count,2401);
});

test('zero inputs, units, and swapped inputs retain correct canonical GCDs', () => {
  const zero=egcdSubtractive(Z(0),Z(0),{maxSteps:0});
  assert.equal(zero.steps.length,0);
  assert.deepEqual([zero.gcd,zero.rawS,zero.rawT,zero.s,zero.t],[ZERO,ONE,ZERO,ONE,ZERO]);
  assert.equal(zero.bothZero,true);
  for (const z of [Z(3,4),Z(-7,0),Z(0,-8), ...UNITS]) {
    for (const [a,b] of [[ZERO,z],[z,ZERO],[z,ONE],[ONE,z],[z,z]]) {
      const result=egcdSubtractive(a,b);
      certificate(result);
      assert.deepEqual(result.gcd,egcd(a,b).gcd);
      assert.deepEqual(result.gcd,egcdSubtractive(b,a).gcd);
      if (eq(a,ZERO)||eq(b,ZERO)) assert.equal(result.steps.length,0);
    }
  }
});

test('equal row norms and candidate ties follow the documented order', () => {
  const equal=egcdSubtractive(Z(2,1),Z(-1,2));
  assert.equal(equal.steps[0].updated,'A');
  assert.deepEqual(equal.steps[0].unit,Z(0,-1));
  const candidates=egcdSubtractive(Z(3,1),Z(2,-1));
  assert.equal(candidates.steps[0].candidates[0].norm,5n);
  assert.equal(candidates.steps[0].candidates[1].norm,5n);
  assert.deepEqual(candidates.steps[0].unit,ONE);
});

test('large BigInt coordinates remain exact without changing unit-subtraction semantics', () => {
  const z=G(10n**90n+7n,-(10n**85n)+11n);
  const result=egcdSubtractive(mul(Z(2),z),z);
  assert.equal(result.steps.length,2);
  assert.deepEqual(result.gcd,normalize(z).value);
  for (const step of result.steps) assert.deepEqual(step.unit,ONE);
  certificate(result);
  assert.equal(verifySubtractionResult(result),true);
});

test('the teaching cap returns no partial GCD and never batches or switches algorithms', () => {
  const completed=egcdSubtractive(Z(MAX_SUBTRACTIONS),ONE);
  assert.equal(completed.steps.length,MAX_SUBTRACTIONS);
  assert(completed.steps.every(step=>eq(step.unit,ONE)));
  assert.throws(()=>egcdSubtractive(Z(MAX_SUBTRACTIONS+1),ONE), error => {
    assert(error instanceof RangeError);
    assert.equal(error.code,'SUBTRACTION_LIMIT');
    assert.equal(error.stepsCompleted,MAX_SUBTRACTIONS);
    assert.match(error.message,/No GCD answer was computed/);
    assert.match(error.message,/division method/);
    assert.equal(error.result,undefined);
    return true;
  });
  assert.throws(()=>egcdSubtractive(Z(3),ONE,{maxSteps:2}), error => error.code==='SUBTRACTION_LIMIT'&&error.stepsCompleted===2);
  assert.throws(()=>egcdSubtractive(ONE,ONE,{maxSteps:0}), error => error.code==='SUBTRACTION_LIMIT'&&error.stepsCompleted===0);
  for (const limit of [-1,0.5,Infinity,MAX_SUBTRACTIONS+1,'2',2n]) assert.throws(()=>egcdSubtractive(ONE,ONE,{maxSteps:limit}),RangeError);
});

test('records are immutable and do not change when input objects are edited', () => {
  const alpha={re:11n,im:7n}, beta={re:7n,im:-6n};
  const result=egcdSubtractive(alpha,beta);
  alpha.re=999n; beta.im=888n;
  assert.deepEqual(result.alpha,Z(11,7));
  assert.deepEqual(result.beta,Z(7,-6));
  for (const value of [result,result.steps,result.finalRows,result.finalRows.A,result.steps[0],result.steps[0].before,result.steps[0].candidates,result.steps[0].candidates[0],result.steps[0].after.A.value]) assert(Object.isFrozen(value));
  assert.throws(()=>{result.steps[0].after.A.s=ZERO;},TypeError);
  assert.equal(verifySubtractionResult(result),true);
});

test('verification rejects broken arithmetic, choices, bookkeeping, and incomplete traces', () => {
  const original=egcdSubtractive(Z(11,7),Z(7,-6));
  const edits=[
    x=>{x.method='gcd';},
    x=>{x.alpha={re:11,im:7};},
    x=>{x.stepLimit=0;},
    x=>{x.steps[0].before.A.s=ZERO;},
    x=>{x.steps[0].updated='B';},
    x=>{x.steps[0].candidates.pop();},
    x=>{x.steps[0].candidates[0].norm=0n;},
    x=>{x.steps[0].unit=ONE;},
    x=>{x.steps[0].normAfter=200n;},
    x=>{x.steps[0].after.A.s=ZERO;},
    x=>{x.steps[0].after.B.value=ONE;},
    x=>{x.steps.pop();x.finalRows=x.steps.at(-1).after;},
    x=>{x.finalRows.A={value:ONE,s:ONE,t:ZERO};},
    x=>{x.rawGcd=ONE;},
    x=>{x.rawS=ZERO;},
    x=>{x.normalizationUnit=ONE;},
    x=>{x.gcd=ONE;},
    x=>{x.s=ZERO;},
    x=>{x.bothZero=true;}
  ];
  for(const edit of edits){const changed=copy(original);edit(changed);assert.throws(()=>verifySubtractionResult(changed));}
  const afterZero=copy(original);
  afterZero.steps.push({...copy(original.steps[0]),before:afterZero.finalRows});
  assert.throws(()=>verifySubtractionResult(afterZero),/after a zero entry/);
  const invalidTie=copy(egcdSubtractive(Z(3,1),Z(2,-1)));
  invalidTie.steps[0].unit=I;
  assert.throws(()=>verifySubtractionResult(invalidTie),/first minimum-norm/);
});

test('inexact or missing inputs are rejected before generating a trace', () => {
  for(const value of [null,undefined,{},1,{re:1,im:0},{re:1n,im:0}]) {
    assert.throws(()=>egcdSubtractive(value,ONE),TypeError);
    assert.throws(()=>egcdSubtractive(ONE,value),TypeError);
  }
});

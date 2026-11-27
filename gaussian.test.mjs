import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from './gaussian.js';
const Z=(a,b=0)=>g.G(BigInt(a),BigInt(b));
const same=(a,b)=>assert.deepEqual(a,b);

test('integer parsing and formatting reject inexact input',()=>{
  assert.equal(g.parseInteger(' -00042 '),-42n);
  for(const x of ['', '1.5','1e4','NaN','2+i','--3']) assert.throws(()=>g.parseInteger(x));
  assert.throws(()=>g.parseInteger('123',2));
  assert.throws(()=>g.G(1,2));
  assert.equal(g.format(Z(0,-1)),'-i');
  assert.equal(g.format(Z(3,-1)),'3 - i');
});
test('negative floor division and exact half ties',()=>{
  assert.equal(g.floorDiv(-3n,2n),-2n);
  assert.equal(g.nearest(-3n,2n),-1n);
  assert.equal(g.nearest(-1n,2n),0n);
  assert.equal(g.nearest(1n,2n),1n);
  assert.equal(g.nearest(3n,2n),2n);
  assert.throws(()=>g.divRem(Z(1),Z(0)));
});
test('division identities and strict norm decrease on 8112 input pairs',()=>{
  let count=0;
  for(let a=-6;a<=6;a++) for(let b=-6;b<=6;b++)
    for(let c=-3;c<=3;c++) for(let d=-3;d<=3;d++) {
      if(c===0&&d===0) continue;
      const z=Z(a,b),w=Z(c,d),r=g.divRem(z,w);
      same(g.add(g.mul(r.quotient,w),r.remainder),z);
      assert(g.norm(r.remainder)<g.norm(w));
      assert(2n*g.norm(r.remainder)<=g.norm(w));
      const exact=g.divExact(z,w);
      assert.equal(exact!==null,g.isZero(r.remainder));
      count++;
    }
  assert.equal(count,8112);
});
test('all associates normalize to one representative',()=>{
  for(let a=-8;a<=8;a++) for(let b=-8;b<=8;b++) {
    const z=Z(a,b),n=g.normalize(z);
    same(g.mul(n.multiplier,z),n.value);
    if(!g.isZero(z)) assert(n.value.re>0n&&n.value.im>=0n);
    for(const u of g.UNITS) same(g.normalize(g.mul(u,z)).value,n.value);
  }
});
test('extended gcd certificates on 6561 pairs including zero cases',()=>{
  let count=0;
  for(let a=-4;a<=4;a++) for(let b=-4;b<=4;b++)
    for(let c=-4;c<=4;c++) for(let d=-4;d<=4;d++) {
      const alpha=Z(a,b),beta=Z(c,d),r=g.egcd(alpha,beta);
      assert(g.checkBezout(alpha,beta,r.gcd,r.s,r.t).ok);
      for(const step of r.steps) {
        same(g.add(g.mul(step.s,alpha),g.mul(step.t,beta)),step.remainder);
      }
      same(g.egcd(beta,alpha).gcd,r.gcd);
      count++;
    }
  assert.equal(count,6561);
});
test('course Gaussian gcd and factorization examples',()=>{
  same(g.egcd(Z(10,-20),Z(22,1)).gcd,Z(2,1));
  assert(g.checkBezout(Z(10,-20),Z(22,1),Z(2,1),Z(3,2),Z(-3,2)).ok);
  same(g.egcd(Z(35,5),Z(12,-12)).gcd,Z(1,1));
  assert(g.checkBezout(Z(35,5),Z(12,-12),Z(1,1),Z(-4,3),Z(10,3)).ok);
  same(g.egcd(Z(3,4),Z(3,-1)).gcd,Z(2,1));
  same(g.mul(g.pow(Z(1,1),2n),g.mul(Z(2,1),Z(4,1))),Z(-12,14));
  same(g.mul(g.I,g.mul(Z(1,2),Z(4,1))),Z(-9,2));
  same(g.mul(Z(2,3),Z(4,1)),Z(5,14));
  for(const z of [Z(-12,14),Z(-9,2),Z(5,14)]) same(g.reconstruct(g.factor(z)),z);
});
// Independent exhaustive divisibility oracle for small Gaussian primes.
// Number arithmetic is exact here because candidate norms are at most 288.
function brutePrime(z) {
  const a=Number(z.re),b=Number(z.im),N=a*a+b*b;
  if(N<=1) return false;
  const bound=Math.floor(Math.sqrt(N));
  for(let c=-bound;c<=bound;c++) for(let d=-bound;d<=bound;d++) {
    const D=c*c+d*d;
    if(D<=1 || D>=N) continue;
    if((a*c+b*d)%D===0 && (b*c-a*d)%D===0) return false;
  }
  return true;
}
test('factorization reconstruction and independent primality oracle for 624 nonzero inputs',()=>{
  let count=0;
  for(let a=-12;a<=12;a++) for(let b=-12;b<=12;b++) {
    if(a===0&&b===0) continue;
    const z=Z(a,b),f=g.factor(z);
    same(g.reconstruct(f),z);
    assert.equal(g.norm(f.unit),1n);
    for(const row of f.factors) {
      assert(brutePrime(row.prime));
      assert(row.exponent>0n);
      same(g.normalize(row.prime).value,row.prime);
    }
    for(const step of f.steps) same(g.mul(step.prime,step.quotient),step.dividend);
    count++;
  }
  assert.equal(count,624);
});
test('zero, units, bounds, repeated factors, and huge exact gcd input',()=>{
  assert.throws(()=>g.factor(Z(0)),/Zero/);
  for(const u of g.UNITS) { const f=g.factor(u); assert.equal(f.factors.length,0); same(f.unit,u); }
  assert.throws(()=>g.factor(g.G(g.MAX_FACTOR_COMPONENT+1n)),/1000000/);
  const z=g.mul(g.G(0n,-1n),g.mul(g.pow(Z(1,1),8n),g.mul(g.pow(Z(3),3n),g.pow(Z(2,1),4n))));
  same(g.reconstruct(g.factor(z)),z);
  const big=g.G(10n**60n+7n,10n**55n-9n);
  const x=g.egcd(big,Z(2,1));
  assert(g.checkBezout(big,Z(2,1),x.gcd,x.s,x.t).ok);
});
test('practice feedback accepts alternative quotients and associate gcds',()=>{
  // 1/(1+i) = (1-i)/2 has four nearest lattice points.
  for(const q of [Z(0),Z(1),Z(0,-1),Z(1,-1)]) {
    const r=g.sub(Z(1),g.mul(q,Z(1,1)));
    assert(g.checkDivision(Z(1),Z(1,1),q,r).ok);
  }
  assert(g.checkDivision(Z(2),Z(3),Z(0),Z(2)).ok); // Valid, not nearest.
  assert.equal(g.checkDivision(Z(1),Z(1,1),Z(0),Z(0)).reason,'identity');
  assert.equal(g.checkDivision(Z(3),Z(1),Z(0),Z(3)).reason,'norm-bound');
  const r=g.egcd(Z(10,-20),Z(22,1));
  for(const u of g.UNITS) assert(g.checkBezout(r.alpha,r.beta,g.mul(u,r.gcd),g.mul(u,r.s),g.mul(u,r.t)).ok);
  assert(!g.checkBezout(Z(2),Z(4),Z(1),Z(1),Z(0)).ok);
  assert.equal(g.checkBezout(Z(2),Z(3),Z(5),Z(1),Z(1)).reason,'not-common-divisor');
});
test('integer square root, rational factorization, and JSON precision',()=>{
  for(let n=0n;n<1000n;n++) { const r=g.integerSqrt(n); assert(r*r<=n&&(r+1n)*(r+1n)>n); }
  for(let n=1n;n<1000n;n++) assert.equal(g.factorInteger(n).reduce((p,x)=>p*x.prime**x.exponent,1n),n);
  for(const p of [5n,13n,17n,29n,97n,1009n]) assert.equal(g.norm(g.sumOfSquaresPrime(p)),p);
  const text=g.toJSON({value:9007199254740993n});
  assert.equal(JSON.parse(text).value,'9007199254740993');
});

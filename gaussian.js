/** Exact Gaussian-integer arithmetic for a teaching app.
 * Mathematical computation uses BigInt exclusively. No browser dependencies.
 */
export const MAX_FACTOR_COMPONENT = 1_000_000n;
export const G = (re, im = 0n) => {
  if (typeof re !== 'bigint' || typeof im !== 'bigint') {
    throw new TypeError('Gaussian coordinates must be BigInt values.');
  }
  return Object.freeze({ re, im });
};
export const ZERO = G(0n), ONE = G(1n), I = G(0n, 1n);
export const UNITS = [ONE, I, G(-1n), G(0n, -1n)];
export const eq = (z, w) => z.re === w.re && z.im === w.im;
export const isZero = z => z.re === 0n && z.im === 0n;
export const add = (z, w) => G(z.re + w.re, z.im + w.im);
export const neg = z => G(-z.re, -z.im);
export const sub = (z, w) => add(z, neg(w));
export const mul = (z, w) => G(z.re*w.re - z.im*w.im, z.re*w.im + z.im*w.re);
export const conj = z => G(z.re, -z.im);
export const norm = z => z.re*z.re + z.im*z.im;
export const abs = n => n < 0n ? -n : n;
export function parseInteger(text, maxDigits = 100) {
  if (typeof text !== 'string' || !/^[+-]?\d+$/.test(text.trim())) {
    throw new TypeError('Enter a signed whole number, with no decimal point.');
  }
  const digits = text.trim().replace(/^[+-]/, '');
  if (digits.length > maxDigits) throw new RangeError(`Use at most ${maxDigits} digits.`);
  return BigInt(text.trim());
}
export function format(z) {
  if (z.im === 0n) return z.re.toString();
  const magnitude = abs(z.im) === 1n ? 'i' : `${abs(z.im)}i`;
  if (z.re === 0n) return (z.im < 0n ? '-' : '') + magnitude;
  return `${z.re} ${z.im < 0n ? '-' : '+'} ${magnitude}`;
}
export function pow(z, n) {
  if (typeof n !== 'bigint' || n < 0n) throw new RangeError('Exponent must be a nonnegative BigInt.');
  let result=ONE, base=z;
  while(n) { if(n%2n) result=mul(result,base); base=mul(base,base); n/=2n; }
  return result;
}
/** Mathematical floor, including negative numerators; denominator positive. */
export function floorDiv(a, d) {
  if (d <= 0n) throw new RangeError('Denominator must be positive.');
  const q=a/d, r=a%d;
  return r < 0n ? q-1n : q;
}
/** Nearest integer with exact half-integer ties toward positive infinity. */
export const nearest = (a,d) => floorDiv(2n*a+d,2n*d);
export function divisionNumerators(z,w) {
  const D=norm(w);
  if(D===0n) throw new RangeError('Cannot divide by zero.');
  return { A:z.re*w.re+z.im*w.im, B:z.im*w.re-z.re*w.im, D };
}
export function divExact(z,w) {
  const {A,B,D}=divisionNumerators(z,w);
  return A%D===0n && B%D===0n ? G(A/D,B/D) : null;
}
export function divRem(z,w) {
  const {A,B,D}=divisionNumerators(z,w);
  const quotient=G(nearest(A,D),nearest(B,D));
  const remainder=sub(z,mul(quotient,w));
  return {dividend:z,divisor:w,quotient,remainder,A,B,D};
}
/** Unique associate with real part > 0 and imaginary part >= 0. */
export function normalize(z) {
  if(isZero(z)) return {value:ZERO,multiplier:ONE};
  for(const unit of UNITS) {
    const value=mul(unit,z);
    if(value.re>0n && value.im>=0n) return {value,multiplier:unit};
  }
  throw new Error('Unreachable: every nonzero Gaussian integer has a canonical associate.');
}
export function egcd(alpha,beta) {
  let oldR=alpha,r=beta,oldS=ONE,s=ZERO,oldT=ZERO,t=ONE;
  const steps=[];
  while(!isZero(r)) {
    const division=divRem(oldR,r);
    const nextS=sub(oldS,mul(division.quotient,s));
    const nextT=sub(oldT,mul(division.quotient,t));
    steps.push({...division,s:nextS,t:nextT});
    [oldR,r]=[r,division.remainder];
    [oldS,s]=[s,nextS]; [oldT,t]=[t,nextT];
  }
  const {value:gcd,multiplier:unit}=normalize(oldR);
  return {alpha,beta,gcd,s:mul(unit,oldS),t:mul(unit,oldT),rawGcd:oldR,
          normalizationUnit:unit,steps,bothZero:isZero(alpha)&&isZero(beta)};
}
export function integerSqrt(n) {
  if(n<0n) throw new RangeError('Square root needs a nonnegative integer.');
  if(n<2n) return n;
  let lo=0n, hi=n+1n;
  while(hi-lo>1n) {
    const mid=(lo+hi)/2n;
    if(mid*mid<=n) lo=mid; else hi=mid;
  }
  return lo;
}
/** Trial factorization is intentionally bounded by the public factor() API. */
export function factorInteger(n) {
  if(n<1n) throw new RangeError('Integer factorization needs a positive integer.');
  const result=[];
  let remaining=n;
  for(let p=2n;p*p<=remaining;p=p===2n?3n:p+2n) {
    if(remaining%p) continue;
    let exponent=0n;
    while(remaining%p===0n) { remaining/=p; exponent++; }
    result.push({prime:p,exponent});
  }
  if(remaining>1n) result.push({prime:remaining,exponent:1n});
  return result;
}
export function sumOfSquaresPrime(p) {
  if(p<=2n || p%4n!==1n) throw new RangeError('Expected a prime congruent to 1 modulo 4.');
  let u=1n, v=integerSqrt(p-1n);
  while(u<=v) {
    const sum=u*u+v*v;
    if(sum===p) return G(u,v);
    if(sum<p) u++; else v--;
  }
  throw new Error('No representation found; the supplied integer was not a valid splitting prime.');
}
/** Prime factorization z = unit * product(prime^exponent).
 * All displayed primes are normalized; unit is retained exactly.
 */
export function factor(z) {
  if(isZero(z)) throw new RangeError('Zero has no factorization into Gaussian primes.');
  if(abs(z.re)>MAX_FACTOR_COMPONENT || abs(z.im)>MAX_FACTOR_COMPONENT) {
    throw new RangeError('For classroom factorization, each coordinate must be at most 1000000 in absolute value.');
  }
  const normFactors=factorInteger(norm(z));
  let remaining=z;
  const factors=[],steps=[],primeCases=[];
  for(const {prime:p,exponent:normExponent} of normFactors) {
    let candidates,kind;
    if(p===2n) { candidates=[G(1n,1n)]; kind='ramified'; }
    else if(p%4n===3n) { candidates=[G(p)]; kind='inert'; }
    else {
      const pi=sumOfSquaresPrime(p);
      candidates=[normalize(pi).value,normalize(conj(pi)).value]; kind='split';
    }
    primeCases.push({rationalPrime:p,normExponent,kind,candidates});
    for(const prime of candidates) {
      let exponent=0n;
      while(true) {
        const quotient=divExact(remaining,prime);
        if(quotient===null) break;
        steps.push({dividend:remaining,prime,quotient});
        remaining=quotient; exponent++;
      }
      if(exponent) factors.push({prime,exponent});
    }
  }
  if(norm(remaining)!==1n) throw new Error('Internal factorization invariant failed: residual is not a unit.');
  const result={input:z,norm:norm(z),normFactors,primeCases,factors,unit:remaining,steps};
  if(!eq(reconstruct(result),z)) throw new Error('Internal reconstruction check failed.');
  return result;
}
export function reconstruct({unit,factors}) {
  return factors.reduce((acc,{prime,exponent})=>mul(acc,pow(prime,exponent)),unit);
}
/** Feedback accepts any valid Euclidean quotient, not just the tutor's tie choice. */
export function checkDivision(z,w,quotient,remainder) {
  if(isZero(w)) return {ok:false,reason:'zero-divisor'};
  if(!eq(add(mul(quotient,w),remainder),z)) return {ok:false,reason:'identity'};
  if(norm(remainder)>=norm(w)) return {ok:false,reason:'norm-bound'};
  return {ok:true,reason:'valid'};
}
/** Both-zero convention: d=0 with a valid certificate; otherwise d must be nonzero. */
export function checkBezout(alpha,beta,d,s,t) {
  if(!eq(add(mul(s,alpha),mul(t,beta)),d)) return {ok:false,reason:'certificate'};
  if(isZero(d)) return {ok:isZero(alpha)&&isZero(beta),reason:isZero(alpha)&&isZero(beta)?'valid':'zero-gcd'};
  if(divExact(alpha,d)===null || divExact(beta,d)===null) return {ok:false,reason:'not-common-divisor'};
  return {ok:true,reason:'valid'};
}
export const toJSON = value => JSON.stringify(value,(_key,v)=>typeof v==='bigint'?v.toString():v,2);

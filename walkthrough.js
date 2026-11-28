/** Complete, chronological teaching records derived from the exact engine.
 * No DOM and no floating-point mathematics. This does not choose new answers:
 * its reconstructed computations are checked against the engine result.
 */
import {
  G, ONE, ZERO, eq, isZero, add, mul, norm, divExact, divisionNumerators,
  integerSqrt, conj, normalize, reconstruct, checkBezout, format
} from './gaussian.js';
import { gcdTeaching, normalizationTeaching, reduceFraction } from './teaching.js';

const stage = (kind, title, data = {}) => ({ kind, title, ...data });
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const nextTrial = p => p === 2n ? 3n : p + 2n;

/** Compress only consecutive unsuccessful ordinary trial divisions. The range
 * represents every trial integer the engine visits, not an unverified guess.
 * The supplied factorization certifies that none of those smaller trials divide.
 */
export function normFactorTeaching(result) {
  let remaining = result.norm, trial = 2n;
  const records = [];
  const failures = (limit, next) => {
    if (trial === 2n && trial <= limit) {
      records.push({type:'failure-range',start:2n,end:2n,stride:1n,remaining});
      trial = 3n;
    }
    if (trial <= limit) {
      const end = limit % 2n === 0n ? limit - 1n : limit;
      if (trial <= end) records.push({type:'failure-range',start:trial,end,stride:2n,remaining});
    }
    trial = next;
  };
  for (const item of result.normFactors) {
    const p = item.prime;
    assert(item.exponent > 0n && remaining % p === 0n, 'Invalid norm factor record.');
    if (p * p > remaining) {
      assert(item.exponent === 1n && remaining === p, 'Invalid final ordinary prime.');
      const limit = integerSqrt(remaining);
      let next = limit < 2n ? 2n : (limit < 3n ? 3n : (limit % 2n === 0n ? limit + 1n : limit + 2n));
      if (next < trial) next = trial;
      failures(limit, next);
      records.push({type:'residual-prime',prime:p,remaining,nextTrial:trial});
      remaining = 1n;
    } else {
      failures(p - 1n, p);
      for (let j = 0n; j < item.exponent; j++) {
        const quotient = remaining / p;
        records.push({type:'division',prime:p,dividend:remaining,quotient});
        remaining = quotient;
      }
      records.push({type:'multiplicity-stop',prime:p,remaining,remainder:remaining % p});
      trial = nextTrial(p);
    }
  }
  assert(remaining === 1n, 'Norm factorization did not finish at 1.');
  if (!result.normFactors.length) records.push({type:'unit-norm',remaining:1n});
  else if (records.at(-1)?.type !== 'residual-prime') records.push({type:'finished',remaining,nextTrial:trial});
  return records;
}

/** Reproduce the engine's two-pointer search with bounded trace storage.
 * Small searches show every comparison. Large searches retain the first six
 * and last six, plus the exact total and explicit omitted-comparison count.
 */
export function squareSearchTeaching(p, expected) {
  let u = 1n, v = integerSqrt(p - 1n), count = 0;
  const start = {u,v}, first = [], last = [];
  while (u <= v) {
    const sum = u*u + v*v;
    const action = sum === p ? 'found' : sum < p ? 'increase-u' : 'decrease-v';
    const record = {iteration:++count,u,v,sum,action};
    if (count <= 6) first.push(record);
    else { last.push(record); if (last.length > 6) last.shift(); }
    if (sum === p) {
      assert(eq(G(u,v),expected), 'Sum-of-squares teaching trace differs from the engine.');
      const rows = first.concat(last);
      return {p,start,found:{u,v},count,rows,omitted:count-rows.length};
    }
    if (sum < p) u++; else v--;
  }
  throw new Error('A splitting prime had no sum-of-squares representation.');
}

export function buildWalkthrough(operation, result) {
  let stages;
  if (operation === 'gcd') {
    const teaching = gcdTeaching(result), normalization = normalizationTeaching(result);
    stages = [
      stage('gcd-setup','Fix the original inputs and the goal',{alpha:result.alpha,beta:result.beta}),
      stage('gcd-initialize','Initialize the two coefficient records',{alpha:result.alpha,beta:result.beta})
    ];
    result.steps.forEach((division,divisionIndex) => stages.push(
      stage('gcd-division',`Euclidean division ${divisionIndex+1}: divide, round, subtract, and update coefficients`,
        {divisionIndex,division,teaching:teaching[divisionIndex]})
    ));
    const verification = {identity:add(mul(result.s,result.alpha),mul(result.t,result.beta)),
      alphaQuotient:result.bothZero ? null : divExact(result.alpha,result.gcd),
      betaQuotient:result.bothZero ? null : divExact(result.beta,result.gcd)};
    assert(checkBezout(result.alpha,result.beta,result.gcd,result.s,result.t).ok,'GCD walkthrough certificate failed.');
    stages.push(
      stage('gcd-stop','Stop and select the raw GCD',{normalization}),
      stage('gcd-normalize','Choose the standard associate and adjust both coefficients',{normalization}),
      stage('gcd-verify','Verify the GCD and the Bézout identity',{verification})
    );
  } else if (operation === 'factor') {
    assert(!isZero(result.input),'Zero has no Gaussian-prime factorization.');
    stages = [
      stage('factor-setup','Fix the original input and initialize the remaining part'),
      stage('factor-norm','Calculate the ordinary integer norm'),
      stage('factor-norm-primes','Factor the norm using ordinary integer trial division',{records:normFactorTeaching(result)})
    ];
    let remaining = result.input, removedProduct = ONE, successIndex = 0;
    for (const part of result.primeCases) {
      let search = null;
      if (part.kind === 'split') search = squareSearchTeaching(part.rationalPrime,part.candidates[0]);
      stages.push(stage('factor-candidates',`Construct the Gaussian prime candidates above ${part.rationalPrime}`,{part,search,remaining}));
      for (const candidate of part.candidates) {
        let exponent = 0n;
        while (true) {
          const quotient = divExact(remaining,candidate), fraction = divisionNumerators(remaining,candidate);
          const before = remaining, beforeProduct = removedProduct;
          if (quotient !== null) {
            const recorded = result.steps[successIndex];
            assert(recorded && eq(recorded.dividend,remaining) && eq(recorded.prime,candidate) && eq(recorded.quotient,quotient),'Factor teaching order differs from the engine.');
            removedProduct = mul(removedProduct,candidate);
            remaining = quotient;
            exponent++;
            stages.push(stage('factor-test',`Accept one factor ${format(candidate)} and update the remaining part`,{
              candidate,before,quotient,remaining,fraction,accepted:true,exponent,beforeProduct,removedProduct,successIndex:successIndex++
            }));
          } else {
            stages.push(stage('factor-test',`Finish testing ${format(candidate)}: the exact quotient is not a Gaussian integer`,{
              candidate,before,quotient:null,remaining,fraction,accepted:false,exponent,beforeProduct,removedProduct
            }));
            break;
          }
        }
        const found = result.factors.find(f=>eq(f.prime,candidate));
        assert((found?.exponent ?? 0n) === exponent,'Recorded prime multiplicity mismatch.');
      }
    }
    assert(successIndex === result.steps.length && eq(remaining,result.unit) && norm(remaining) === 1n,'Factor walkthrough did not end with the engine unit.');
    assert(eq(mul(removedProduct,remaining),result.input),'Factor walkthrough product invariant failed.');
    stages.push(
      stage('factor-unit','Keep the final remaining part as the leading unit',{remaining,removedProduct}),
      stage('factor-collect','Collect repeated primes into powers'),
      stage('factor-verify','Multiply back and verify the complete factorization',{reconstructed:reconstruct(result)})
    );
  } else throw new RangeError('Unknown walkthrough operation.');
  return stages.map((item,index)=>({...item,id:`${operation}-stage-${index+1}`,number:index+1}));
}

const b = z => `(${format(z)})`;
const qtext = ({A,B,D}) => `${reduceFraction(A,D).text} + (${reduceFraction(B,D).text})i`;
const roundText = (name,x) => x.exact
  ? `${name}: ${x.value.text} is already an integer; keep ${x.chosen}.`
  : `${name}: ${x.value.text} lies between ${x.floor} and ${x.ceil}. Distances: ${x.lowerDistance.text} and ${x.upperDistance.text}. ${x.tie?'Tie: choose the larger integer.':'Choose the closer integer.'} Chosen: ${x.chosen}.`;

/** An exact text export follows the same stage order as the visible navigator. */
export function walkthroughTranscript(operation,result,stages=buildWalkthrough(operation,result)) {
  const lines=['COMPLETE ORDERED WALKTHROUGH','All Gaussian coordinates and displayed fractions below are exact.',''];
  for (const s of stages) {
    lines.push(`STEP ${s.number}. ${s.title}`);
    switch(s.kind) {
      case 'gcd-setup': lines.push(`alpha=${format(result.alpha)}; beta=${format(result.beta)}. They remain fixed. Find d dividing both inputs, with every common divisor dividing d, and s*alpha+t*beta=d.`);break;
      case 'gcd-initialize': lines.push('Initialize dividend=alpha=1*alpha+0*beta; divisor=beta=0*alpha+1*beta. Coefficient pairs (1,0), (0,1).');break;
      case 'gcd-division': {
        const d=s.division,t=s.teaching,dc=t.dividendCoefficients,vc=t.divisorCoefficients;
        lines.push(`Current dividend=${format(d.dividend)}; divisor=${format(d.divisor)}.`,
          `Conjugate division: A=${d.A}, B=${d.B}, D=N(divisor)=${d.D}; exact quotient=${qtext(d)}.`,
          roundText('Real coordinate',t.realRounding),roundText('Imaginary coordinate',t.imagRounding),
          `Choose q=${format(d.quotient)}. q*divisor=${format(t.product)}.`,
          `r=${b(d.dividend)}-${b(t.product)}=${format(d.remainder)}; N(r)=${norm(d.remainder)} < N(divisor)=${norm(d.divisor)}.`,
          `Current coefficient pairs: dividend (${format(dc.s)}, ${format(dc.t)}), divisor (${format(vc.s)}, ${format(vc.t)}).`,
          `s_next=${b(dc.s)}-${b(d.quotient)}*${b(vc.s)}=${format(d.s)}.`,
          `t_next=${b(dc.t)}-${b(d.quotient)}*${b(vc.t)}=${format(d.t)}.`,
          `${format(d.remainder)}=${b(d.s)}*alpha+${b(d.t)}*beta.`,
          isZero(d.remainder)?'The new remainder is zero: stop; use the DIVISOR record for the raw GCD.':`Carry forward dividend=${format(d.divisor)}, divisor=${format(d.remainder)}, with their coefficient pairs.`);break;
      }
      case 'gcd-stop':lines.push(result.bothZero?'Both inputs zero: d=0 is the explicit display convention. No nonzero remainder exists.':`Raw GCD=${format(result.rawGcd)}; raw s=${format(s.normalization.rawS)}, raw t=${format(s.normalization.rawT)}.`, 'Replacing (dividend,divisor) by (divisor,remainder) preserves exactly the common divisors.');break;
      case 'gcd-normalize':lines.push(`Normalization unit u=${format(result.normalizationUnit)}; d=u*rawGCD=${format(result.gcd)}; s=u*rawS=${format(result.s)}; t=u*rawT=${format(result.t)}.`,result.bothZero?'Zero has no nonzero associate to select.':'Choose the unique associate with positive real part and nonnegative imaginary part.');break;
      case 'gcd-verify':lines.push(`${b(result.s)}*${b(result.alpha)}+${b(result.t)}*${b(result.beta)}=${format(s.verification.identity)}=d.`, result.bothZero?'Every Gaussian integer divides 0; the both-zero convention satisfies the divisibility definition.':`alpha/d=${format(s.verification.alphaQuotient)}, beta/d=${format(s.verification.betaQuotient)}; both are Gaussian integers. Any common divisor divides s*alpha+t*beta=d.`);break;
      case 'factor-setup':lines.push(`Original alpha=${format(result.input)}; remaining rho=alpha; product of removed primes P=1. Preserve alpha=P*rho.`);break;
      case 'factor-norm':lines.push(`N(alpha)=(${result.input.re})^2+(${result.input.im})^2=${result.norm}.`);break;
      case 'factor-norm-primes':
        lines.push(`N(alpha)=${result.normFactors.length?result.normFactors.map(f=>`${f.prime}^${f.exponent}`).join(' * '):'1'}. Test 2, then odd trial integers in order while trial^2 <= current M.`);
        for(const r of s.records) {
          if(r.type==='failure-range')lines.push(`Failed trials ${r.start} to ${r.end}, increment ${r.stride}: none divides M=${r.remaining}.`);
          if(r.type==='division')lines.push(`${r.dividend}/${r.prime}=${r.quotient}; replace M by ${r.quotient}.`);
          if(r.type==='multiplicity-stop')lines.push(`M=${r.remaining} gives remainder ${r.remainder} modulo ${r.prime}; stop removing that prime.`);
          if(r.type==='residual-prime')lines.push(`Next trial ${r.nextTrial} has square greater than M=${r.remaining}; this residual is prime, record ${r.prime}.`);
        }break;
      case 'factor-candidates':
        lines.push(`Ordinary p=${s.part.rationalPrime}, case=${s.part.kind}. Current remaining rho=${format(s.remaining)}. Candidates: ${s.part.candidates.map(format).join(', ')}.`);
        if(s.part.kind==='ramified')lines.push('2=(-i)*(1+i)^2; the candidate 1+i has prime norm 2. One associate representative suffices.');
        if(s.part.kind==='inert')lines.push(`${s.part.rationalPrime} is congruent to 3 modulo 4, so it remains Gaussian prime on an axis although its norm is ${s.part.rationalPrime*s.part.rationalPrime}.`);
        if(s.search){
          lines.push(`Search starts (${s.search.start.u}, ${s.search.start.v}); increase first coordinate if sum too small, decrease second if too large. ${s.search.count} exact comparisons; selected ${s.search.found.u}^2+${s.search.found.v}^2=${s.part.rationalPrime}.`);
          for(let k=0;k<s.search.rows.length;k++){
            if(s.search.omitted && k===6)lines.push(`Comparisons 7 through ${s.search.count-6}: ${s.search.omitted} repetitive middle comparisons, using the same exact move rule.`);
            const r=s.search.rows[k];lines.push(`Comparison ${r.iteration}: ${r.u}^2+${r.v}^2=${r.sum}; ${r.action}.`);
          }
          const first=s.part.candidates[0],conjugate=conj(first),n=normalize(conjugate);
          lines.push(`${s.part.rationalPrime}=${b(first)}*${b(conjugate)}. Each factor has ordinary prime norm, so each is Gaussian prime.`,
            `Normalize the conjugate: ${b(n.multiplier)}*${b(conjugate)}=${format(n.value)}. Test both candidates separately; their exponents may differ.`);
        }
        break;
      case 'factor-test':lines.push(`${b(s.before)}/${b(s.candidate)}=${qtext(s.fraction)}.`,s.accepted?`Both coordinates integer: accept one factor, rho=${format(s.quotient)}, exponent so far=${s.exponent}; P=${format(s.removedProduct)}.`:`At least one coordinate noninteger: stop this candidate with exponent=${s.exponent}; rho stays ${format(s.remaining)}.`,'No rounding in a prime-factor divisibility test.');break;
      case 'factor-unit':lines.push(`All candidates processed; rho=${format(s.remaining)}, N(rho)=1. Keep this as unit u.`);break;
      case 'factor-collect':lines.push(result.factors.length?`Prime powers: ${result.factors.map(f=>`${b(f.prime)}^${f.exponent}`).join(' * ')}. Leading unit=${format(result.unit)}.`:`No prime factors; empty product is 1. The input is the unit ${format(result.unit)}.`);break;
      case 'factor-verify':lines.push(`unit * product(prime powers)=${format(s.reconstructed)}=alpha. Norm check: ${result.norm}=1 * ${result.factors.map(f=>`${norm(f.prime)}^${f.exponent}`).join(' * ')||'1'}.`);break;
    }
    lines.push('');
  }
  return lines.join('\n');
}

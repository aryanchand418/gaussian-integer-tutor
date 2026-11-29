/** Small, exact factorization exercises. All questions below are self-made. */
import { G, UNITS, abs, norm, mul, conj, eq, isZero, divExact,
  divisionNumerators, integerSqrt, factor, sumOfSquaresPrime,
  parseInteger, format } from './gaussian.js';
import { inlineMath as M, displayMath as D, texGaussian as T, texFraction as F,
  texParen as P } from './math.js';

const question = (mode, values) => Object.freeze({mode, source:'Self-made practice', ...values});
export const FACTOR_MODE_NAMES = Object.freeze({
  primality:'Gaussian primality', candidate:'Prime candidate tests', factorization:'Prime factorization'
});
export const FACTOR_PRACTICE_QUESTIONS = Object.freeze({
  primality:Object.freeze([
    question('primality',{z:G(3n,2n)}), question('primality',{z:G(3n)}),
    question('primality',{z:G(1n,3n)}), question('primality',{z:G(0n,-1n)}),
    question('primality',{z:G(0n)})
  ]),
  candidate:Object.freeze([
    question('candidate',{z:G(3n,1n), p:2n, candidate:G(1n,1n)}),
    question('candidate',{z:G(-9n,2n), p:5n, candidate:G(1n,2n)}),
    question('candidate',{z:G(-9n,2n), p:5n, candidate:G(2n,1n)}),
    question('candidate',{z:G(3n,3n), p:3n, candidate:G(3n)}),
    question('candidate',{z:G(-9n,2n), p:17n, candidate:G(1n,4n)})
  ]),
  factorization:Object.freeze([
    question('factorization',{z:G(-9n,2n), factorCount:2}),
    question('factorization',{z:G(5n), factorCount:2}),
    question('factorization',{z:G(3n,3n), factorCount:2}),
    question('factorization',{z:G(0n,2n), factorCount:2}),
    question('factorization',{z:G(0n,-1n), factorCount:0})
  ])
});

export const isFactorPractice = current => Object.hasOwn(FACTOR_MODE_NAMES,current.mode);
const classificationLabels = {prime:'a Gaussian prime', composite:'composite',unit:'a unit',zero:'zero'};
const unitValues = Object.freeze({'1':G(1n),'-1':G(-1n),'i':G(0n,1n),'-i':G(0n,-1n)});
const unitOptions = Object.keys(unitValues).map(value=>({value,label:value}));
const candidateRule = p => p===2n ? 'ramified' : p%4n===1n ? 'split' : 'inert';
const inputFailure = errors => ({ok:false,reason:'input',errors,
  message:'Complete the marked answers. Use signed whole-number coordinates, including 0 when needed.'});

function ordinaryPrime(n) {
  if(n<2n) return false;
  if(n===2n) return true;
  if(n%2n===0n) return false;
  for(let d=3n;d*d<=n;d+=2n) if(n%d===0n) return false;
  return true;
}
/** Used only for the fixed small questions, or guesses bounded by their input norm. */
function classification(z) {
  const n=norm(z);
  if(n===0n) return 'zero';
  if(n===1n) return 'unit';
  const prime=z.re!==0n&&z.im!==0n
    ? ordinaryPrime(n)
    : ordinaryPrime(abs(z.re||z.im))&&abs(z.re||z.im)%4n===3n;
  return prime?'prime':'composite';
}

export function factorPracticeFields(current) {
  if(current.mode==='primality') return [{kind:'choice',key:'classification',label:'Classify this Gaussian integer',options:[
    {value:'prime',label:'Gaussian prime'},
    {value:'composite',label:'Composite'},
    {value:'unit',label:'Unit'}, {value:'zero',label:'Zero'}]}];
  if(current.mode==='candidate') return [
    {kind:'choice',key:'rule',label:'1. Which candidate rule applies to the ordinary prime p?',options:[
      {value:'ramified',label:'p = 2: use 1 + i'},
      {value:'split',label:'p ≡ 1 (mod 4): conjugate pair'},
      {value:'inert',label:'p ≡ 3 (mod 4): use p itself'}]},
    {kind:'choice',key:'divides',label:'2. Does the given candidate divide the input exactly?',options:[
      {value:'yes',label:'Yes'}, {value:'no',label:'No'}]},
    {kind:'gaussian',prefix:'q',label:`3. Exact quotient ${M('q=\\alpha/\\pi')}`,when:{key:'divides',value:'yes'}}
  ];
  if(current.mode==='factorization') return [
    {kind:'choice',key:'unit',label:`Leading unit ${M('\\varepsilon')}`,options:unitOptions},
    ...Array.from({length:current.factorCount},(_,i)=>({kind:'gaussian',prefix:`f${i+1}`,
      symbol:`\\pi_${i+1}`,label:`Prime factor ${M(`\\pi_${i+1}`)}`}))
  ];
  throw new TypeError('Unknown factorization practice mode.');
}

export function factorPracticeGuidance(current) {
  if(current.mode==='primality') return 'Choose one classification. Here “composite” means a nonzero nonunit that is a product of two nonunits. Zero and units have their own choices.';
  if(current.mode==='candidate') return 'Choose a candidate rule and Yes or No. If you choose Yes, enter both coordinates of the exact quotient. Do not round. The quotient fields appear only for Yes.';
  if(current.factorCount===0) return 'This input is a unit. Choose its leading unit; there are no prime-factor entries because the empty product equals 1.';
  return `Enter ${current.factorCount} Gaussian prime factors, counting repeated factors separately, and choose the leading unit. Factor order and unit multiples are accepted if the complete product is correct. For this question, factor coordinates must have absolute value at most ${integerSqrt(norm(current.z))}; every actual prime factor satisfies this bound.`;
}

export function evaluateFactorPracticeAnswer(current,raw) {
  if(current.mode==='primality') {
    if(!Object.hasOwn(classificationLabels,raw.classification)) return inputFailure([{key:'classification',message:'Choose a classification.'}]);
    const expected=classification(current.z);
    if(raw.classification===expected) return {ok:true,reason:'valid',message:`Correct. This number is ${classificationLabels[expected]}. Open the worked solution to see the relevant definition or prime-classification case.`};
    return {ok:false,reason:'classification',message:'Try again. First separate zero and units. For a nonzero nonunit, use prime norm off the axes, or an ordinary prime coordinate congruent to 3 modulo 4 on an axis.'};
  }
  if(current.mode==='candidate') {
    const errors=[];
    if(!['ramified','split','inert'].includes(raw.rule)) errors.push({key:'rule',message:'Choose the rule for p.'});
    if(!['yes','no'].includes(raw.divides)) errors.push({key:'divides',message:'Choose Yes or No.'});
    let q;
    if(raw.divides==='yes') {
      const values={};
      for(const key of ['qRe','qIm']) {
        try{values[key]=parseInteger(raw[key]??'');}catch(error){errors.push({key,message:error.message});}
      }
      if(values.qRe!==undefined&&values.qIm!==undefined) q=G(values.qRe,values.qIm);
    }
    if(errors.length) return inputFailure(errors);
    if(raw.rule!==candidateRule(current.p)) return {ok:false,reason:'candidate-rule',message:'Recheck the ordinary prime p: is it 2, congruent to 1 modulo 4, or congruent to 3 modulo 4? This selects the candidate rule before any divisibility test.'};
    const exact=divExact(current.z,current.candidate);
    if((exact!==null)!==(raw.divides==='yes')) return {ok:false,reason:'divisibility',message:'The candidate rule is correct. Now divide by this particular candidate without rounding. It divides exactly if and only if both quotient coordinates are integers; a norm divisibility check alone is insufficient.'};
    if(exact!==null&&!eq(q,exact)) return {ok:false,reason:'quotient',message:'The rule and Yes/No decision are correct, but the quotient is not. Multiply your proposed quotient by the candidate and check that it reconstructs the original input.'};
    return {ok:true,reason:'valid',message:exact===null
      ? 'Correct. The candidate rule applies, but this candidate does not divide the input: the exact quotient has a noninteger coordinate.'
      : 'Correct. The candidate rule applies, both quotient coordinates are integers, and multiplying the candidate by your quotient reconstructs the input.'};
  }
  if(current.mode!=='factorization') throw new TypeError('Unknown factorization practice mode.');
  if(isZero(current.z)) return {ok:false,reason:'zero-input',message:'Zero has no factorization into Gaussian primes.'};
  if(!Number.isInteger(current.factorCount)||current.factorCount<0||current.factorCount>12) throw new RangeError('Invalid number of practice factor entries.');
  const errors=[],factors=[],bound=integerSqrt(norm(current.z));
  if(!Object.hasOwn(unitValues,raw.unit)) errors.push({key:'unit',message:'Choose one of the four units.'});
  for(let i=1;i<=current.factorCount;i++) {
    const values={};
    for(const suffix of ['Re','Im']) {
      const key=`f${i}${suffix}`;
      try {
        values[suffix]=parseInteger(raw[key]??'');
        if(abs(values[suffix])>bound) errors.push({key,message:`For this fixed exercise, use a coordinate between −${bound} and ${bound}. Every prime factor of the input lies within this bound.`});
      }catch(error){errors.push({key,message:error.message});}
    }
    if(values.Re!==undefined&&values.Im!==undefined) factors.push(G(values.Re,values.Im));
  }
  if(errors.length) return inputFailure(errors);
  // Check the question-dependent bound above before testing primality. Huge guesses
  // cannot turn a tiny fixed exercise into an unbounded trial-division calculation.
  for(let i=0;i<factors.length;i++) {
    const kind=classification(factors[i]);
    if(kind!=='prime') return {ok:false,reason:'not-prime',message:`Factor ${i+1} is ${classificationLabels[kind]}, so it is not an allowed prime factor. Each factor entry must be a Gaussian prime; put the unit in the separate unit selector.`};
  }
  const product=factors.reduce(mul,unitValues[raw.unit]);
  if(!eq(product,current.z)) return {ok:false,reason:'product',message:`The unit and individual prime factors are valid, but their product is ${format(product)}, not ${format(current.z)}. Check both coordinates of the product and the leading unit; matching norms alone is not enough.`,
    mathMessage:`The unit and individual prime factors are valid, but their product is ${M(T(product))}, not ${M(T(current.z))}. Check both coordinates and the leading unit; matching norms alone is not enough.`};
  return {ok:true,reason:'valid',message:current.factorCount===0
    ? 'Correct. The input itself is the leading unit. The empty prime product is 1, so no prime factors are required.'
    : 'Correct. Every factor is Gaussian prime and the leading unit times all factors equals the original input exactly. Any factor order and any associates with the matching unit are accepted.'};
}

export function factorPracticePrompt(current) {
  if(current.mode==='primality') return `Classify ${M(`z=${T(current.z)}`)} as a Gaussian prime, a composite Gaussian integer, a unit, or zero.`;
  if(current.mode==='candidate') return `Let ${M(`\\alpha=${T(current.z)}`)}. The ordinary prime ${M(`p=${current.p}`)} divides ${M(`N(\\alpha)=${norm(current.z)}`)}. Choose the rule for constructing candidates above ${M('p')}. Then decide whether the given Gaussian-prime candidate ${M(`\\pi=${T(current.candidate)}`)} divides ${M('\\alpha')}. If it does, give the exact Gaussian-integer quotient ${M('q')}.`;
  const product=current.factorCount?Array.from({length:current.factorCount},(_,i)=>`\\pi_${i+1}`).join('\\cdot '):'1';
  return `Write ${M(`\\alpha=${T(current.z)}`)} as ${M(`\\alpha=\\varepsilon\\cdot ${product}`)}, where ${M('\\varepsilon\\in\\{1,-1,\\mathrm{i},-\\mathrm{i}\\}')}${current.factorCount?' and each factor entry is a Gaussian prime. Repeated prime factors need separate entries.':'. The prime product is empty, so it equals 1.'}`;
}

export function factorPracticeHints(current) {
  if(current.mode==='primality') return [
    `First test whether ${M('N(z)')} is 0 or 1: those mean zero or a unit. For the remaining cases, decide whether both coordinates are nonzero.`,
    `Here ${M(`N(z)=(${current.z.re})^2+(${current.z.im})^2=${norm(current.z)}`)}. Off the axes, test whether this norm is an ordinary prime. On an axis, test whether the absolute nonzero coordinate is an ordinary prime congruent to 3 modulo 4.`
  ];
  if(current.mode==='candidate') {
    const {A,B,D:denominator}=divisionNumerators(current.z,current.candidate);
    return [
      `Classify ${M(`p=${current.p}`)} as 2, 1 modulo 4, or 3 modulo 4. This gives the candidate rule. To test the supplied ${M('\\pi')}, multiply the numerator and denominator of ${M('\\alpha/\\pi')} by its conjugate.`,
      `The exact quotient has real coordinate ${M(F(A,denominator))} and imaginary coordinate ${M(F(B,denominator))}. Both coordinates must be integers for divisibility. If either is not an integer, select No; rounding would change the question.`
    ];
  }
  const result=factor(current.z);
  return [
    `Compute ${M(`N(\\alpha)=(${current.z.re})^2+(${current.z.im})^2=${norm(current.z)}`)}. If this is 1, the input itself is the leading unit. Otherwise factor this ordinary norm and construct the Gaussian candidates for its ordinary primes.`,
    result.factors.length
      ? `One possible prime-factor list is ${M(expandedFactors(result).map(T).join(', '))}. Divide the original input successively by these primes; the final quotient is the required leading unit. An associate may change that unit.`
      : `There are no prime factors. The leading unit must equal ${M(T(current.z))}, since multiplying it by the empty product 1 must return the original input.`
  ];
}

const line=(plain,math=plain)=>({plain,math});
const expandedFactors=result=>result.factors.flatMap(({prime,exponent})=>Array.from({length:Number(exponent)},()=>prime));
const productTex=(unit,primes)=>[P(unit),...primes.map(P)].join('\\cdot ');
function normFactorLine(result) {
  const plain=result.normFactors.map(({prime,exponent})=>exponent===1n?String(prime):`${prime}^${exponent}`).join(' × ')||'1';
  const tex=result.normFactors.map(({prime,exponent})=>exponent===1n?String(prime):`${prime}^{${exponent}}`).join('\\cdot ')||'1';
  return line(`Factor the ordinary norm: ${result.norm} = ${plain}.`, `Factor the ordinary norm: ${M(`${result.norm}=${tex}`)}.`);
}
function ruleLine(p) {
  if(p===2n) return line('For p = 2, use 1 + i: 2 = −i(1 + i)^2, and N(1 + i) = 2 is prime.',`For ${M('p=2')}, use ${M('1+\\mathrm{i}')}: ${M('2=-\\mathrm{i}(1+\\mathrm{i})^2')}, and ${M('N(1+\\mathrm{i})=2')} is an ordinary prime.`);
  if(p%4n===3n) return line(`The ordinary prime ${p} is 3 modulo 4, so ${p} itself is Gaussian prime. Its norm is ${p*p}; prime norm is not the criterion on an axis.`,`The ordinary prime ${M(String(p))} is 3 modulo 4, so ${M(String(p))} itself is Gaussian prime. Its norm is ${M(String(p*p))}; prime norm is not the criterion on an axis.`);
  const z=sumOfSquaresPrime(p),other=conj(z);
  return line(`The ordinary prime ${p} is 1 modulo 4. Since ${p} = ${z.re}^2 + ${z.im}^2 = (${format(z)})(${format(other)}), test those two conjugate primes, or their unit multiples. Both have prime norm ${p}.`,
    `The ordinary prime ${M(String(p))} is 1 modulo 4. Since ${M(`${p}=${z.re}^2+${z.im}^2=${P(z)}${P(other)}`)}, test those two conjugate primes, or their unit multiples. Both have ordinary prime norm ${M(String(p))}.`);
}

/** Explain a changed representative before using it in an exact divisibility test. */
function candidateAssociateLine(p,pi) {
  if(p<=2n||p%4n!==1n) return null;
  const first=sumOfSquaresPrime(p),bases=[first,conj(first)];
  if(bases.some(base=>eq(base,pi))) return null;
  for(const base of bases) for(const unit of UNITS) {
    if(!eq(mul(unit,base),pi)) continue;
    return line(
      `The candidate we test is the associate ${format(pi)} = (${format(unit)})(${format(base)}) of the listed conjugate factor ${format(base)}. Multiplying a prime by a unit preserves primality and divisibility. Indeed, if π = ηγ with η a unit, then α/π = η^(-1)(α/γ); each quotient is a Gaussian integer exactly when the other is, because both η and its inverse are Gaussian integers.`,
      `The candidate we test is the associate ${M(`${T(pi)}=${P(unit)}${P(base)}`)} of the listed conjugate factor ${M(T(base))}. Multiplying a prime by a unit preserves primality and divisibility. Indeed, if ${M('\\pi=\\eta\\gamma')} with ${M('\\eta')} a unit, then ${M('\\alpha/\\pi=\\eta^{-1}(\\alpha/\\gamma)')}; each quotient is a Gaussian integer exactly when the other is, because both ${M('\\eta')} and its inverse are Gaussian integers.`
    );
  }
  return null;
}

function solutionLines(current) {
  if(current.mode==='primality') {
    const z=current.z,n=norm(z),kind=classification(z);
    const result=[line(`N(${format(z)}) = (${z.re})^2 + (${z.im})^2 = ${n}.`,D(`N${P(z)}=(${z.re})^2+(${z.im})^2=${n}.`))];
    if(kind==='zero') result.push(line('The number is zero. A Gaussian prime must be nonzero and not a unit, so zero is excluded by the definition.'));
    else if(kind==='unit') result.push(line(`Its norm is 1, so it is a unit: ${format(z)} is one of 1, −1, i, −i. A Gaussian prime must be a nonunit.`,`Its norm is 1, so it is a unit: ${M(T(z))} is one of ${M('1,-1,\\mathrm{i},-\\mathrm{i}')}. A Gaussian prime must be a nonunit.`));
    else if(z.re!==0n&&z.im!==0n) result.push(line(`Both coordinates are nonzero, so the Gaussian-prime classification uses the ordinary primality of N(z) = ${n}. This norm is ${ordinaryPrime(n)?'prime':'not prime'}, so z is ${classificationLabels[kind]}.`,
      `Both coordinates are nonzero, so the Gaussian-prime classification uses the ordinary primality of ${M(`N(z)=${n}`)}. This norm is ${ordinaryPrime(n)?'prime':'not prime'}, so ${M('z')} is ${classificationLabels[kind]}.`));
    else {
      const p=abs(z.re||z.im);
      result.push(line(`Exactly one coordinate is zero. The absolute nonzero coordinate is ${p}, which is ${ordinaryPrime(p)?'an ordinary prime':'not an ordinary prime'} and is ${p%4n} modulo 4. On an axis, Gaussian primality requires an ordinary prime coordinate congruent to 3 modulo 4. Therefore z is ${classificationLabels[kind]}.`,
        `Exactly one coordinate is zero. The absolute nonzero coordinate is ${M(String(p))}, which is ${ordinaryPrime(p)?'an ordinary prime':'not an ordinary prime'} and is ${M(String(p%4n))} modulo 4. On an axis, Gaussian primality requires an ordinary prime coordinate congruent to 3 modulo 4. Therefore ${M('z')} is ${classificationLabels[kind]}.`));
    }
    if(kind==='composite') {
      const f=factor(z),primes=expandedFactors(f);
      result.push(line(`An explicit factorization is ${format(z)} = (${format(f.unit)})${primes.map(p=>`(${format(p)})`).join('')}. There are at least two nonunit prime factors; absorbing the unit into the first gives a product of two nonunits.`,
        `An explicit factorization is ${D(`${T(z)}=${productTex(f.unit,primes)}.`)}There are at least two nonunit prime factors; absorbing the unit into the first and grouping the remaining factors gives a product of two nonunits.`));
    }
    return result;
  }
  if(current.mode==='candidate') {
    const {z,p,candidate:pi}=current,{A,B,D:denominator}=divisionNumerators(z,pi),q=divExact(z,pi);
    const result=[line(`N(${format(z)}) = ${norm(z)}, and ${norm(z)} = ${p} × ${norm(z)/p}, so ${p} is indeed a prime divisor of the norm.`,
      `${M(`N${P(z)}=${norm(z)}`)}, and ${M(`${norm(z)}=${p}\\cdot ${norm(z)/p}`)}, so ${M(String(p))} is indeed a prime divisor of the norm.`),ruleLine(p),
      ...[candidateAssociateLine(p,pi)].filter(Boolean),
      line(`Now test the supplied candidate π = ${format(pi)}. Multiply α/π by the conjugate: the denominator is N(π) = ${denominator}; the real numerator is ${A} and the imaginary numerator is ${B}. Thus α/π = (${A}/${denominator}) + (${B}/${denominator})i.`,
        `Now test the supplied candidate ${M(`\\pi=${T(pi)}`)}. Multiply numerator and denominator by ${M(`\\overline\\pi=${T(conj(pi))}`)}:${D(`\\frac{${T(z)}}{${T(pi)}}=\\frac{${P(z)}${P(conj(pi))}}{${denominator}}=${F(A,denominator)}${B<0n?'-':'+'}${F(abs(B),denominator)}\\mathrm{i}.`)}`)];
    result.push(q===null
      ? line('At least one coordinate is not an integer. Hence the exact quotient is not in Z[i], so this candidate does not divide α. Select No. Being a Gaussian prime above a norm factor does not guarantee divisibility into this particular input.',
        `At least one coordinate is not an integer. Hence the exact quotient is not in ${M('\\mathbb Z[\\mathrm{i}]')}, so this candidate does not divide ${M('\\alpha')}. Select No. Being a Gaussian prime above a norm factor does not guarantee divisibility into this particular input.`)
      : line(`Both coordinates are integers. Select Yes and enter q = ${format(q)}. The exact check is (${format(pi)})(${format(q)}) = ${format(z)}.`,
        `Both coordinates are integers. Select Yes and enter ${M(`q=${T(q)}`)}. The exact check is ${D(`${P(pi)}${P(q)}=${T(z)}.`)}`));
    return result;
  }
  const z=current.z,result=factor(z),lines=[line(`N(${format(z)}) = (${z.re})^2 + (${z.im})^2 = ${norm(z)}.`,D(`N${P(z)}=(${z.re})^2+(${z.im})^2=${norm(z)}.`))];
  if(norm(z)===1n) return [...lines,line(`The input is a unit. The empty prime product is 1, so the leading unit must be ${format(z)}. The answer is (${format(z)}) × 1 = ${format(z)}.`,
    `The input is a unit. The empty prime product is 1, so the leading unit must be ${M(T(z))}. The answer is ${M(`${P(z)}\\cdot1=${T(z)}`)}.`)];
  lines.push(normFactorLine(result));
  let remaining=z;
  for(const primeCase of result.primeCases) {
    lines.push(ruleLine(primeCase.rationalPrime));
    for(const pi of primeCase.candidates) {
      const associateExplanation=candidateAssociateLine(primeCase.rationalPrime,pi);
      if(associateExplanation) lines.push(associateExplanation);
      let quotient;
      while((quotient=divExact(remaining,pi))!==null) {
        lines.push(line(`Exact division: (${format(remaining)})/(${format(pi)}) = ${format(quotient)}. Record ${format(pi)} and replace the remaining part by ${format(quotient)}.`,
          `Exact division: ${M(`\\frac{${T(remaining)}}{${T(pi)}}=${T(quotient)}`)}. Record ${M(T(pi))} and replace the remaining part by ${M(T(quotient))}.`));
        remaining=quotient;
      }
      const {A,B,D:denominator}=divisionNumerators(remaining,pi);
      lines.push(line(`The next exact quotient (${format(remaining)})/(${format(pi)}) has coordinates ${A}/${denominator} and ${B}/${denominator}. At least one is not an integer, so no further copy of this candidate divides; continue to the next candidate.`,
        `The next exact quotient ${M(`\\frac{${T(remaining)}}{${T(pi)}}`)} has coordinates ${M(F(A,denominator))} and ${M(F(B,denominator))}. At least one is not an integer, so no further copy of this candidate divides; continue to the next candidate.`));
    }
  }
  lines.push(line(`The remaining part is ${format(remaining)} with norm 1, so it is the leading unit. Retain it in the answer.`,
    `The remaining part is ${M(T(remaining))} with norm 1, so it is the leading unit. Retain it in the answer.`));
  const primes=expandedFactors(result);
  lines.push(line(`Multiply back: (${format(result.unit)})${primes.map(p=>`(${format(p)})`).join('')} = ${format(z)}. Every listed factor is prime by the appropriate classification case above; the product equals the original input exactly.`,
    `Multiply back: ${D(`${productTex(result.unit,primes)}=${T(z)}.`)}Every listed factor is prime by the appropriate classification case above; the product equals the original input exactly.`));
  lines.push(line('Reordering the factors does not change the product. Replacing a prime by a unit multiple is also allowed if the leading unit is adjusted so the complete product remains equal to the input.'));
  return lines;
}

export const factorPracticeSolution = current => solutionLines(current).map(x=>x.plain);
export const factorPracticeSolutionMath = current => solutionLines(current).map(x=>x.math);

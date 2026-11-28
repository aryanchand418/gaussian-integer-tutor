/** Visible chronological algorithm explanations. Core steps use ordinary open
 * sections: no disclosure widget contains a necessary calculation stage. */
import {ONE, ZERO, eq, isZero, add, mul, norm, conj, normalize, pow} from './gaussian.js';
import {setRichText, inlineMath as M, displayMath as D, texGaussian as T, texParen as P, texFraction as F} from './math.js';

const el=(tag,text,cls)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)setRichText(x,text);return x;};
const p=(host,text,cls)=>{const x=el('p',text,cls);host.append(x);return x;};
const equation=(host,tex)=>p(host,D(tex),'step-equation');
const integer=n=>n<0n?`\\left(${n}\\right)`:String(n);
const fraction=x=>F(x.numerator,x.denominator);
const normTex=z=>`${integer(z.re)}^{2}+${integer(z.im)}^{2}=${norm(z)}`;
const quotientTex=({A,B,D:d})=>`${F(A,d)}${B<0n?'-':'+'}${F(B<0n?-B:B,d)}\\mathrm{i}`;
const multiplyTex=(a,b)=>String.raw`\begin{aligned}${P(a)}${P(b)}&=\left[${integer(a.re)}\cdot${integer(b.re)}-${integer(a.im)}\cdot${integer(b.im)}\right]\\&\quad+\left[${integer(a.re)}\cdot${integer(b.im)}+${integer(a.im)}\cdot${integer(b.re)}\right]\mathrm{i}\\&=${T(mul(a,b))}\end{aligned}`;
const productTex=result=>{
 if(!result.factors.length)return T(result.unit);
 const pieces=eq(result.unit,ONE)?[]:[P(result.unit)];
 for(const f of result.factors)pieces.push(`${P(f.prime)}${f.exponent===1n?'':`^{${f.exponent}}`}`);
 return pieces.join(String.raw`\cdot`);
};
function section(host,title,heading='h5'){const x=el('section',undefined,'walkthrough-substep');x.append(el(heading,title));host.append(x);return x;}
function strategy(host,text){p(host,`Strategy · why this step: ${text}`,'step-strategy');}
function proof(host,anchor,text){const row=el('p',undefined,'proof-link');const a=el('a',text);a.href=`./proofs.html#${anchor}`;row.append(a);host.append(row);}
function table(host,caption,headings,rows,cls='walkthrough-table'){
 const wrap=el('div',undefined,'table-scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',caption+'; scroll horizontally if necessary');
 const t=el('table',undefined,cls);t.append(el('caption',caption));const h=el('thead'),tr=el('tr');
 for(const title of headings){const th=el('th',title);th.scope='col';tr.append(th);}h.append(tr);t.append(h);const body=el('tbody');
 for(const cells of rows){const row=el('tr');for(const cell of cells)row.append(el('td',cell));body.append(row);}t.append(body);wrap.append(t);host.append(wrap);return t;
}
function exactDivision(host,dividend,divisor,f){
 p(host,`The current dividend is ${M(T(dividend))}; the current divisor is ${M(T(divisor))}. Multiply numerator and denominator by the conjugate ${M(T(conj(divisor)))}.`);
 equation(host,String.raw`\frac{${T(dividend)}}{${T(divisor)}}=\frac{${P(dividend)}${P(conj(divisor))}}{N\!\left(${T(divisor)}\right)}`);
 equation(host,String.raw`N\!\left(${T(divisor)}\right)=${normTex(divisor)}`);
 equation(host,multiplyTex(dividend,conj(divisor)));
 equation(host,String.raw`\frac{${T(dividend)}}{${T(divisor)}}=\frac{${f.A}}{${f.D}}+\frac{${f.B}}{${f.D}}\mathrm{i}=${quotientTex(f)}`);
}
function rounding(host,label,x){
 const part=section(host,`${label} coordinate`,'h6');
 if(x.exact){p(part,`${M(fraction(x.value))} is already an integer, so keep ${M(String(x.chosen))}.`);return;}
 p(part,`${M(fraction(x.value))} lies between the consecutive integers ${M(String(x.floor))} and ${M(String(x.ceil))}. Compare their distances; the same rule applies to negative values.`);
 equation(part,String.raw`\begin{aligned}\text{distance to }${x.floor}&=${fraction(x.value)}-\left(${x.floor}\right)=${fraction(x.lowerDistance)},\\\text{distance to }${x.ceil}&=${x.ceil}-\left(${fraction(x.value)}\right)=${fraction(x.upperDistance)}.\end{aligned}`);
 p(part,x.tie?`The two distances are equal. Both choices are mathematically valid. This tutor consistently chooses the greater integer, ${M(String(x.chosen))}; for example, a tie at ${M('-1/2')} chooses ${M('0')}.`:`The smaller distance is to ${M(String(x.chosen))}, so round this coordinate to ${M(String(x.chosen))}.`);
}
function coefficientUpdate(host,label,old,quotient,other,next){
 p(host,`Update the coefficient of ${M(label==='s'?String.raw`\alpha`:String.raw`\beta`)} using the same subtraction as the remainder:`);
 equation(host,multiplyTex(quotient,other));
 equation(host,String.raw`${label}_{\mathrm{new}}=${P(old)}-${P(mul(quotient,other))}=${T(next)}`);
}
function renderGcdDivision(host,stage,result){
 const x=stage.division,t=stage.teaching,dc=t.dividendCoefficients,vc=t.divisorCoefficients;
 p(host,`Division ${stage.divisionIndex+1} uses current dividend ${M(T(x.dividend))} and current divisor ${M(T(x.divisor))}. The symbols ${M(String.raw`\alpha`)} and ${M(String.raw`\beta`)} still mean the original inputs ${M(T(result.alpha))} and ${M(T(result.beta))}.`);
 let part=section(host,'1. Compute the exact complex quotient');exactDivision(part,x.dividend,x.divisor,x);
 part=section(host,'2. Round each coordinate to a nearest integer');
 p(part,`We need a Gaussian-integer quotient ${M('q')}, whose two coordinates are integers. Round the real and imaginary coordinates separately by comparing exact distances.`);
 rounding(part,'Real',t.realRounding);rounding(part,'Imaginary',t.imagRounding);
 equation(part,String.raw`q=${x.quotient.re}+\left(${x.quotient.im}\right)\mathrm{i}=${T(x.quotient)}`);
 strategy(part,`Each rounding error has absolute value at most ${M('1/2')}. Consequently the squared distance from the exact quotient to ${M('q')} is at most ${M('1/2')}, which will make the remainder strictly smaller than the divisor in norm.`);
 proof(part,'proof-division','Read the proof of the rounding and remainder bound');
 part=section(host,'3. Multiply, subtract, and check the remainder');
 equation(part,multiplyTex(x.quotient,x.divisor));
 equation(part,String.raw`r=${P(x.dividend)}-${P(t.product)}=${T(x.remainder)}`);
 equation(part,String.raw`${P(x.dividend)}=${P(x.quotient)}${P(x.divisor)}+${P(x.remainder)}`);
 equation(part,String.raw`\begin{aligned}N(r)&=${normTex(x.remainder)},\\N(\text{current divisor})&=${normTex(x.divisor)}.\end{aligned}`);
 p(part,`${M(`${norm(x.remainder)}<${norm(x.divisor)}`)}, so this is a valid Euclidean division.`,'verification-note');
 strategy(part,`A divisor common to the current dividend and divisor divides their combination ${M('r')}. Conversely, a divisor common to the divisor and ${M('r')} divides their combination that reconstructs the old dividend. Replacing the pair therefore preserves exactly the common divisors.`);
 part=section(host,'4. Compute the new Bézout coefficients');
 p(part,`Keep track of each current number as a combination of the fixed original inputs. The two identities already known before this division are:`);
 equation(part,String.raw`\begin{aligned}${T(x.dividend)}&=${P(dc.s)}\alpha+${P(dc.t)}\beta,\\${T(x.divisor)}&=${P(vc.s)}\alpha+${P(vc.t)}\beta.\end{aligned}`);
 p(part,`Subtract ${M('q')} times the second identity from the first. Collect the coefficients of ${M(String.raw`\alpha`)} and ${M(String.raw`\beta`)} separately:`);
 equation(part,String.raw`\begin{aligned}r&=\left[${P(dc.s)}-${P(x.quotient)}${P(vc.s)}\right]\alpha\\&\quad+\left[${P(dc.t)}-${P(x.quotient)}${P(vc.t)}\right]\beta.\end{aligned}`);
 coefficientUpdate(part,'s',dc.s,x.quotient,vc.s,x.s);coefficientUpdate(part,'t',dc.t,x.quotient,vc.t,x.t);
 equation(part,String.raw`${T(x.remainder)}=${P(x.s)}\alpha+${P(x.t)}\beta`);
 strategy(part,'The coefficients are computed during the same subtraction as the remainder. Keeping these two records avoids having to guess coefficients at the end.');
 part=section(host,'5. Carry the records forward, or stop');
 if(isZero(x.remainder)){
 p(part,`The remainder is zero. Stop dividing: the current divisor ${M(T(x.divisor))} is the last nonzero entry. Its coefficients are ${M(`s_{\\mathrm{raw}}=${T(vc.s)}`)} and ${M(`t_{\\mathrm{raw}}=${T(vc.t)}`)}. The coefficient pair just computed for the zero remainder belongs to zero, so it is not the pair used for the raw GCD.`);
 }else{
 table(part,'Records for the next Euclidean division',['Next role','Number',M('s'),M('t')],[
 ['Dividend: previous divisor',M(T(x.divisor)),M(T(vc.s)),M(T(vc.t))],
 ['Divisor: new remainder',M(T(x.remainder)),M(T(x.s)),M(T(x.t))]
 ]);
 p(part,'Repeat this same five-part division procedure with those two records.');
 }
}

function renderOrdinary(host,stage,result){
 p(host,`Write the positive integer ${M(`N(\\alpha)=${result.norm}`)} as a product of ordinary primes. This is ordinary integer factorization; it is not yet the Gaussian-prime factorization.`);
 if(result.norm===1n){p(host,'The norm is 1. It has no ordinary prime factors, so there are no Gaussian prime candidates to construct or divide out. The later stages will retain the input as its unit.');return;}
 p(host,`Start with ${M(`M=${result.norm}`)}. Test the trial integer ${M('2')}, then ${M('3,5,7,9,\\ldots')} in order. Continue while the trial integer squared is at most the current ${M('M')}. A successful trial divides ${M('M')} exactly; record it once, divide it out, and try the same trial again.`);
 p(host,'Consecutive unsuccessful trial integers are grouped below. Each successful division and each stopping decision is shown.');
 const rows=[];
 for(const r of stage.records){
 if(r.type==='failure-range')rows.push([r.start===r.end?`Test ${M(String(r.start))}`:`Test ${M(String(r.start))} through ${M(String(r.end))} in increments of ${M(String(r.stride))}`,M(`M=${r.remaining}`),'None divides the current M; move to the next trial integer.']);
 if(r.type==='division')rows.push([`Divide out ${M(String(r.prime))}`,M(`${r.dividend}/${r.prime}=${r.quotient}`),`Record one ${M(String(r.prime))}; replace M by this quotient and try it again.`]);
 if(r.type==='multiplicity-stop')rows.push([`Stop removing ${M(String(r.prime))}`,M(`${r.remaining}\\equiv${r.remainder}\\pmod{${r.prime}}`),'The remainder is nonzero; move to the next trial integer.']);
 if(r.type==='residual-prime')rows.push(['Record the final residual prime',M(`${r.nextTrial}^{2}>${r.remaining}`),`The remaining ${M(String(r.remaining))} is prime: no possible smaller prime divisor remains. Record it once, leaving 1.`]);
 if(r.type==='finished')rows.push(['Stop ordinary factorization',M('M=1'),'Nothing remains to factor.']);
 }
 table(host,'Ordinary trial division in chronological order',['Action','Exact calculation or test','Consequence'],rows);
 equation(host,`${result.norm}=${result.normFactors.map(f=>`${f.prime}${f.exponent===1n?'':`^{${f.exponent}}`}`).join(String.raw`\cdot`)}`);
 strategy(host,`Every composite positive integer has a prime divisor at most its square root. Earlier factors have already been removed, so a successful trial must be prime even though the sequence of trial integers includes composites. Once the next trial squared exceeds the residual, a residual greater than 1 must itself be prime.`);
 p(host,`A Gaussian prime dividing ${M(String.raw`\alpha`)} divides ${M(String.raw`N(\alpha)=\alpha\overline{\alpha}`)}. The prime classification therefore reduces our Gaussian candidate list to the primes lying above these ordinary prime factors. Their Gaussian exponents still have to be found by exact division.`);
 proof(host,'proof-integer-factors','Proof of ordinary trial division');proof(host,'proof-factorization','Why the norm gives a complete candidate list');
}
function renderCandidates(host,stage){
 const {part,search}=stage,p0=part.rationalPrime;
 p(host,`The next ordinary prime in the norm factorization is ${M(`p=${p0}`)}. At this moment the remaining Gaussian part is ${M(`\\rho=${T(stage.remaining)}`)}. Classify this ordinary prime to choose which Gaussian primes to test next.`);
 if(part.kind==='ramified'){
  equation(host,String.raw`2=(-\mathrm{i})(1+\mathrm{i})^2`);
  p(host,`The candidate is ${M(String.raw`1+\mathrm{i}`)}. Its norm is the ordinary prime ${M('2')}, so it is Gaussian prime. The two factors above 2 are associates; one representative suffices. We will divide out as many copies as the exact tests allow.`);
 }else if(part.kind==='inert'){
  equation(host,String.raw`${p0}\equiv3\pmod4`);
  p(host,`An ordinary prime congruent to 3 modulo 4 remains Gaussian prime. The only candidate needed up to a unit is ${M(String(p0))}. Its norm is ${M(`${p0}^{2}=${p0*p0}`)}; a Gaussian prime on an axis can have composite norm.`);
 }else{
  const first=part.candidates[0],conjugate=conj(first),n=normalize(conjugate);
  equation(host,String.raw`${p0}\equiv1\pmod4`);
  p(host,`Find positive integers ${M('u\\le v')} with ${M(`u^{2}+v^{2}=${p0}`)}. Here ${M('u,v')} are temporary integer coordinates in this search, not the original Gaussian input.`);
  p(host,`Start with ${M('u=1')} and ${M(`v=\\lfloor\\sqrt{${p0}-1}\\rfloor=${search.start.v}`)}. Compare ${M('u^2+v^2')} with ${M(String(p0))}. If the sum is too small, increase ${M('u')} by 1; if too large, decrease ${M('v')} by 1; on equality, stop.`);
  strategy(host,`For a sum that is too small, lowering ${M('v')} with that same ${M('u')} would make it smaller still, so that value of ${M('u')} may be discarded. For a sum that is too large, increasing ${M('u')} with that same ${M('v')} would make it larger still, so that value of ${M('v')} may be discarded. These moves cannot skip a solution.`);
  const rows=[];
  for(let index=0;index<search.rows.length;index++){
   if(search.omitted && index===6)rows.push([`Comparisons 7–${search.count-6}`,`${search.omitted.toLocaleString()} repetitive comparisons`, 'The same exact comparison-and-move rule continues.']);
   const r=search.rows[index];rows.push([String(r.iteration),M(`${r.u}^{2}+${r.v}^{2}=${r.sum}`),r.action==='found'?'Equals p: keep these coordinates and stop.':r.action==='increase-u'?`Below p: increase u to ${r.u+1n}.`:`Above p: decrease v to ${r.v-1n}.`]);
  }
  if(search.omitted)p(host,`This search takes ${search.count.toLocaleString()} comparisons. To keep a long repetitive search readable, the table shows the first six and last six comparisons, explicitly marking the middle range. The initial rule and final equality are shown in this step.`);
  table(host,'Exact sum-of-two-squares search',['Comparison','Squared sum','Decision'],rows);
  equation(host,String.raw`${p0}=${first.re}^{2}+${first.im}^{2}=${P(first)}${P(conjugate)}`);
  p(host,`Each conjugate has norm ${M(String(p0))}, an ordinary prime, so each is a Gaussian prime. We use the standard associate with positive real part and nonnegative imaginary part for each candidate:`);
  equation(host,String.raw`\pi_1=${T(first)},\qquad\pi_2=${P(n.multiplier)}${P(conjugate)}=${T(n.value)}`);
  p(host,'The two candidates need separate exact tests: they need not divide the remaining part equally often. Multiplying a candidate by a unit changes its representative but not whether it divides a number.');
  proof(host,'proof-sum-search','Proof that the search reaches a sum-of-two-squares representation');
 }
 p(host,`Test the candidates in this order: ${part.candidates.map(z=>M(T(z))).join(', ')}. For each candidate, repeat exact division until the first failure, then move to the next candidate.`,'step-explanation');
 proof(host,'proof-coordinate-classification','Complete classification of Gaussian primes, with proof');
}
function renderFactorTest(host,s,result){
 p(host,`The current remaining part is ${M(`\\rho=${T(s.before)}`)} and the candidate Gaussian prime is ${M(`\\pi=${T(s.candidate)}`)}. To test ${M(String.raw`\pi\mid\rho`)}, compute the exact complex quotient and check whether both coordinates are integers. Do not round.`);
 exactDivision(host,s.before,s.candidate,s.fraction);
 if(s.accepted){
  p(host,`Both exact coordinates are integers, so ${M(T(s.candidate))} divides this remaining part.`,'verification-note');
  equation(host,String.raw`\rho_{\mathrm{new}}=\frac{${T(s.before)}}{${T(s.candidate)}}=${T(s.quotient)}`);
  p(host,`Record this candidate once more: its count so far is ${M(String(s.exponent))}. Update the product ${M('P')} of removed primes:`);
  equation(host,String.raw`P_{\mathrm{new}}=${P(s.beforeProduct)}${P(s.candidate)}=${T(s.removedProduct)}`);
  p(host,'Check that this removal preserves the original number:');
  equation(host,multiplyTex(s.candidate,s.quotient));
  equation(host,String.raw`\alpha=P_{\mathrm{new}}\rho_{\mathrm{new}}=${P(s.removedProduct)}${P(s.quotient)}=${T(result.input)}`);
  equation(host,String.raw`${norm(s.before)}=${norm(s.candidate)}\cdot${norm(s.quotient)}`);
  strategy(host,'A successful test removes exactly one copy of the candidate. Try the same candidate again next; the number of successes will be its exponent.');
 }else{
  const aInt=s.fraction.A%s.fraction.D===0n,bInt=s.fraction.B%s.fraction.D===0n;
  p(host,`Real coordinate ${M(F(s.fraction.A,s.fraction.D))}: ${aInt?'integer':'not an integer'}. Imaginary coordinate ${M(F(s.fraction.B,s.fraction.D))}: ${bInt?'integer':'not an integer'}. At least one coordinate fails the integer condition.`, 'verification-note');
  p(host,`${M(T(s.candidate))} does not divide this current remaining part. Stop testing this candidate. Its exponent is ${M(String(s.exponent))}${s.exponent===0n?', so it does not occur in the factorization':''}. The remaining part stays ${M(`\\rho=${T(s.remaining)}`)}.`);
  strategy(host,'Once a candidate fails, dividing out other factors cannot make it divide a later remaining part: multiplying such a later divisibility equation back by those removed factors would imply it divided the earlier part too. The next walkthrough step will test another candidate, construct candidates for another ordinary prime, or confirm that only a unit remains.');
 }
}

export function renderWalkthroughStage(host,stage,{operation,result,stages,index}){
 host.classList.add('walkthrough-stage');host.dataset.stageKind=stage.kind;
 const isVerify=stage.kind.endsWith('-verify'),isSetup=stage.kind.endsWith('-setup')||stage.kind==='gcd-initialize';
 p(host,isVerify?'Verification':isSetup?'Setup':'Algorithm step','stage-kind');
 host.append(el('h4',stage.title));
 switch(stage.kind){
  case 'gcd-setup':
   equation(host,String.raw`\alpha=${T(result.alpha)},\qquad\beta=${T(result.beta)}`);
   p(host,`These are the fixed original inputs. Find a Gaussian integer ${M('d')} dividing both of them such that every common divisor also divides ${M('d')}. Find Gaussian integers ${M('s,t')} satisfying ${M(String.raw`s\alpha+t\beta=d`)}.`);
   p(host,`Each repeated division uses a changing current dividend and current divisor. We name those roles explicitly below; the labels ${M(String.raw`\alpha,\beta`)} always stay attached to these original inputs. The quotient ${M('q')} and remainder ${M('r')} belong to one division at a time.`);
   strategy(host,'Euclidean division preserves common divisors and makes remainder norms decrease. Keeping coefficient records alongside the divisions will give a Bézout identity for the GCD.');
   proof(host,'definition-gcd','Definitions of a GCD and Bézout coefficients');break;
  case 'gcd-initialize':
   p(host,`Every current number is stored as ${M(String.raw`s\alpha+t\beta`)}. Initialize the two records using identities that are true immediately:`);
   equation(host,String.raw`\begin{aligned}\alpha&=1\alpha+0\beta,\\\beta&=0\alpha+1\beta.\end{aligned}`);
   table(host,'Initial coefficient records',['Role','Number',M('s'),M('t')],[['Current dividend',M(T(result.alpha)),M('1'),M('0')],['Current divisor',M(T(result.beta)),M('0'),M('1')]]);
   p(host,isZero(result.beta)?'The initial divisor is zero. There is no division to perform; proceed to the stopping step.':'The initial divisor is nonzero. Proceed to the first Euclidean division.');break;
  case 'gcd-division':renderGcdDivision(host,stage,result);break;
  case 'gcd-stop':{
   const n=stage.normalization;
   if(result.bothZero){p(host,`Both original inputs are zero, so no division is performed and there is no last nonzero remainder. This tutor displays ${M('d=0')} with coefficients ${M('s=1,t=0')}. Every Gaussian integer divides zero, so this also satisfies the divisibility definition of a GCD.`);}
   else{
    p(host,result.steps.length?`The zero remainder ends the Euclidean loop. Select its divisor ${M(T(result.rawGcd))}, the last nonzero entry, with that divisor’s coefficient record.`:`The divisor was zero initially. The nonzero original ${M(String.raw`\alpha`)} is already a GCD, and its initial coefficient record applies.`);
    equation(host,String.raw`d_{\mathrm{raw}}=${T(result.rawGcd)}=${P(n.rawS)}\alpha+${P(n.rawT)}\beta`);
    strategy(host,'Every division preserved exactly the common divisors. The final pair is (raw GCD, 0), whose common divisors are exactly the divisors of the raw GCD. Thus the selected value satisfies both parts of the GCD definition.');
    p(host,'“Raw” means before choosing the website’s standard associate. This value is already a mathematically valid GCD.');
   }
   proof(host,'proof-euclid','Proof of termination and the GCD property');break;
  }
  case 'gcd-normalize':{
   const n=stage.normalization;
   if(result.bothZero){p(host,`The both-zero convention remains ${M('d=0,s=1,t=0')}. No nonzero associate needs to be selected; the normalization multiplier is ${M('1')}.`);break;}
   p(host,`Multiplication by any unit ${M(String.raw`1,\mathrm{i},-1,-\mathrm{i}`)} preserves the GCD property. For a consistent displayed answer, choose the associate with positive real part and nonnegative imaginary part.`);
   table(host,'Four possible unit multiples',['Unit','Result','Selection'],n.associates.map(x=>[M(T(x.unit)),M(T(x.value)),x.chosen?'Chosen: real part > 0, imaginary part ≥ 0':'Another valid associate']));
   equation(host,String.raw`d=${P(n.unit)}${P(result.rawGcd)}=${T(result.gcd)}`);
   p(host,`Multiply both raw coefficients by this same unit ${M(T(n.unit))}. This multiplies both sides of the raw Bézout identity by the same number:`);
   equation(host,String.raw`\begin{aligned}d&=\varepsilon d_{\mathrm{raw}}=\varepsilon(s_{\mathrm{raw}}\alpha+t_{\mathrm{raw}}\beta)\\&=(\varepsilon s_{\mathrm{raw}})\alpha+(\varepsilon t_{\mathrm{raw}})\beta.\end{aligned}`);
   p(host,'First coefficient:');equation(host,multiplyTex(n.unit,n.rawS));p(host,'Second coefficient:');equation(host,multiplyTex(n.unit,n.rawT));
   equation(host,String.raw`s=${T(result.s)},\qquad t=${T(result.t)},\qquad d=${T(result.gcd)}`);
   proof(host,'proof-normalization','Why the representative is unique and the coefficients change together');break;
  }
  case 'gcd-verify':{
   p(host,'Check the displayed Bézout identity by multiplication and addition:');
   equation(host,multiplyTex(result.s,result.alpha));equation(host,multiplyTex(result.t,result.beta));
   equation(host,String.raw`${P(mul(result.s,result.alpha))}+${P(mul(result.t,result.beta))}=${T(stage.verification.identity)}=d`);
   if(result.bothZero)p(host,`Both inputs and ${M('d')} are zero. Every Gaussian integer divides zero, and ${M('0')} divides each zero input, so the divisibility conditions hold.`,'verification-note');
   else{
    p(host,'Check the common-divisor condition using exact Gaussian-integer quotients:');
    equation(host,String.raw`\frac{\alpha}{d}=${T(stage.verification.alphaQuotient)},\qquad\frac{\beta}{d}=${T(stage.verification.betaQuotient)}`);
    strategy(host,`Any common divisor of ${M(String.raw`\alpha,\beta`)} divides every Gaussian-integer linear combination of them, hence divides ${M(String.raw`s\alpha+t\beta=d`)}. Together with the two exact quotients, this proves the full GCD property.`);
   }
   p(host,'The algorithm has finished. The answer and both coefficient checks agree exactly.','verification-note');proof(host,'proof-bezout','Proof of the coefficient invariant and certificate');break;
  }
  case 'factor-setup':
   equation(host,String.raw`\alpha=${T(result.input)}`);
   p(host,`The input is nonzero. The goal is ${M(String.raw`\alpha=\varepsilon\pi_1^{e_1}\cdots\pi_k^{e_k}`)}, where ${M(String.raw`\varepsilon`)} is a unit, each ${M(String.raw`\pi_j`)} is Gaussian prime, and each exponent counts repeated copies.`);
   p(host,`Use ${M(String.raw`\rho`)} (“rho”) for the changing remaining part and ${M('P')} for the product of primes already removed. Initialize ${M(String.raw`\rho=\alpha`)} and ${M('P=1')}. The original ${M(String.raw`\alpha`)} stays fixed.`);
   equation(host,String.raw`\alpha=P\rho=1\cdot${P(result.input)}`);
   strategy(host,'First factor the ordinary norm to make a complete candidate list. Then use exact Gaussian division to decide which candidates occur and how often. Keep the product identity true after every removal.');
   proof(host,'definition-primes','Definitions of Gaussian primes, units, and factorization');break;
  case 'factor-norm':
   p(host,'Square the two integer coordinates and add:');equation(host,String.raw`N(\alpha)=${normTex(result.input)}`);
   p(host,result.norm===1n?'The norm is 1, so the input is a unit. There will be no prime candidates or factor-removal divisions.':'This positive integer norm will be factored next.');
   strategy(host,`Norms multiply: ${M('N(uv)=N(u)N(v)')}. Thus norms of Gaussian factors divide this ordinary integer, giving a finite way to organize the search.`);
   proof(host,'proof-norm','Definition and proof of norm multiplicativity');break;
  case 'factor-norm-primes':renderOrdinary(host,stage,result);break;
  case 'factor-candidates':renderCandidates(host,stage);break;
  case 'factor-test':renderFactorTest(host,stage,result);break;
  case 'factor-unit':
   p(host,result.primeCases.length?'Every Gaussian prime candidate has now been tested, including a failed test ending each candidate’s multiplicity.':'The input had norm 1, so there were no prime candidates to test.');
   equation(host,String.raw`\rho=${T(stage.remaining)},\qquad N(\rho)=${normTex(stage.remaining)}`);
   p(host,`The remaining part has norm 1, so it is the unit ${M(`\\varepsilon=${T(stage.remaining)}`)}. Keep this unit as the leading factor; dropping it could change the original number.`);
   equation(host,String.raw`\alpha=P\rho=${P(stage.removedProduct)}${P(stage.remaining)}=${T(result.input)}`);
   strategy(host,'If the final remaining part were a nonunit, it would have a Gaussian prime divisor. Candidate completeness and the preceding failed tests exclude that possibility. The exact norm-1 check confirms the unit in this calculation.');
   proof(host,'proof-factorization','Proof that no factor remains after all candidate tests');break;
  case 'factor-collect':
   if(!result.factors.length){p(host,'There are no prime factors to collect. The empty product is 1, so the factorization consists only of the input unit.');}
   else table(host,'Prime multiplicities found by the successful divisions',['Gaussian prime','Number of successful removals','Prime power'],result.factors.map(x=>[M(T(x.prime)),String(x.exponent),M(`${P(x.prime)}^{${x.exponent}}`)]));
   equation(host,String.raw`\alpha=${productTex(result)}`);
   p(host,'All displayed primes use the same standard associate convention. The leading unit accounts for those choices and is retained in the answer.');
   proof(host,'proof-uniqueness','Why this prime factorization is unique up to units and order');break;
  case 'factor-verify':{
   let product=result.unit;
   p(host,`Start with the leading unit ${M(T(result.unit))} and multiply by each recorded prime power:`);
   if(!result.factors.length)equation(host,`${T(result.unit)}\\cdot1=${T(result.input)}`);
   for(const f of result.factors){const power=pow(f.prime,f.exponent);equation(host,`${P(f.prime)}^{${f.exponent}}=${T(power)}`);equation(host,`${P(product)}${P(power)}=${T(mul(product,power))}`);product=mul(product,power);}
   equation(host,String.raw`${productTex(result)}=${T(stage.reconstructed)}=\alpha`);
   const normFactors=result.factors.map(f=>`${norm(f.prime)}${f.exponent===1n?'':`^{${f.exponent}}`}`).join(String.raw`\cdot`)||'1';
   equation(host,String.raw`N(\alpha)=1\cdot${normFactors}=${result.norm}`);
   p(host,'The Gaussian product reconstructs the original input exactly, and its norm agrees. Each factor is prime by the candidate classification already applied. The factorization is complete.','verification-note');break;
  }
  default:throw new Error(`Unknown walkthrough stage ${stage.kind}`);
 }
}

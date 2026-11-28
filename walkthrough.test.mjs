import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from './gaussian.js';
import {buildWalkthrough,normFactorTeaching,squareSearchTeaching,walkthroughTranscript} from './walkthrough.js';

const Z=(a,b=0)=>g.G(BigInt(a),BigInt(b));
const same=(a,b)=>assert.deepEqual(a,b);
const combine=(s,t,a,b)=>g.add(g.mul(s,a),g.mul(t,b));

test('GCD stages retain the setup, every division, stopping, normalization, and certificate in order',()=>{
 const r=g.egcd(Z(35,5),Z(12,-12)), stages=buildWalkthrough('gcd',r);
 same(stages.map(s=>s.kind),['gcd-setup','gcd-initialize',...r.steps.map(()=> 'gcd-division'),'gcd-stop','gcd-normalize','gcd-verify']);
 same(stages.map(s=>s.number),Array.from({length:stages.length},(_,i)=>i+1));
 assert.equal(new Set(stages.map(s=>s.id)).size,stages.length);
 const divisions=stages.filter(s=>s.kind==='gcd-division');
 for(const [i,s] of divisions.entries()){
  assert.equal(s.divisionIndex,i);same(s.division,r.steps[i]);
  const c=s.teaching;
  same(combine(c.dividendCoefficients.s,c.dividendCoefficients.t,r.alpha,r.beta),s.division.dividend);
  same(combine(c.divisorCoefficients.s,c.divisorCoefficients.t,r.alpha,r.beta),s.division.divisor);
  same(combine(s.division.s,s.division.t,r.alpha,r.beta),s.division.remainder);
 }
 const stop=stages.find(s=>s.kind==='gcd-stop');
 same(stop.normalization.rawS,Z(3,4));same(stop.normalization.rawT,Z(3,-10));
 assert.notDeepEqual(stop.normalization.rawS,r.steps.at(-1).s,'Final zero-remainder coefficient must not be the raw-GCD coefficient');
 const v=stages.at(-1).verification;same(v.identity,r.gcd);
 same(g.mul(v.alphaQuotient,r.gcd),r.alpha);same(g.mul(v.betaQuotient,r.gcd),r.beta);
 assert(stages.filter(s=>s.kind!=='gcd-division').every(s=>s.divisionIndex===undefined));
});

test('zero, unit, rounding-tie, and huge GCD cases retain a complete meaningful sequence',()=>{
 const huge=BigInt('9'.repeat(100));
 for(const [a,b] of [[g.ZERO,g.ZERO],[Z(-3,-4),g.ZERO],[g.ZERO,Z(3,4)],[g.ONE,g.I],[g.ONE,Z(1,1)],[g.G(huge,huge-1n),Z(17,-9)]]){
  const r=g.egcd(a,b),s=buildWalkthrough('gcd',r);
  assert.equal(s.length,r.steps.length+5);
  same(s.at(-1).verification.identity,r.gcd);
  same(combine(s.at(-3).normalization.rawS,s.at(-3).normalization.rawT,a,b),r.rawGcd);
  if(r.bothZero){same(s.at(-1).verification.alphaQuotient,null);same(s.at(-1).verification.betaQuotient,null);}
 }
 const tie=buildWalkthrough('gcd',g.egcd(g.ONE,Z(1,1))).find(s=>s.kind==='gcd-division');
 assert(tie.teaching.realRounding.tie && tie.teaching.imagRounding.tie);
 assert.equal(tie.teaching.imagRounding.chosen,0n);
});

function actualNormTrace(n){
 const events=[];let m=n,p=2n;
 for(;p*p<=m;p=p===2n?3n:p+2n){
  if(m%p){events.push(['fail',p,m]);continue;}
  while(m%p===0n){events.push(['divide',p,m,m/p]);m/=p;}
  events.push(['multiplicity-stop',p,m,m%p]);
 }
 if(m>1n)events.push(['residual',m,p]);
 return events;
}
function expandNormTrace(records){
 const events=[];
 for(const x of records){
  if(x.type==='failure-range')for(let p=x.start;p<=x.end;p+=x.stride)events.push(['fail',p,x.remaining]);
  if(x.type==='division')events.push(['divide',x.prime,x.dividend,x.quotient]);
  if(x.type==='multiplicity-stop')events.push(['multiplicity-stop',x.prime,x.remaining,x.remainder]);
  if(x.type==='residual-prime')events.push(['residual',x.remaining,x.nextTrial]);
 }
 return events;
}

test('compressed ordinary-factor records expand to the actual trial order, including composites and residual-prime stops',()=>{
 for(let a=-15;a<=15;a++)for(let b=-15;b<=15;b++){
  if(a===0&&b===0)continue;
  const r=g.factor(Z(a,b));
  same(expandNormTrace(normFactorTeaching(r)),actualNormTrace(r.norm));
 }
});

test('factor walkthrough preserves chronological prime construction and every successful and terminal failed candidate test',()=>{
 let examined=0;
 for(let a=-10;a<=10;a++)for(let b=-10;b<=10;b++){
  if(!a&&!b)continue;
  const r=g.factor(Z(a,b)),s=buildWalkthrough('factor',r);
  let current=r.input,product=g.ONE,currentCandidates=[],candidateIndex=0,success=0,failures=0;
  same(s.slice(0,3).map(x=>x.kind),['factor-setup','factor-norm','factor-norm-primes']);
  for(const x of s){
   if(x.kind==='factor-candidates'){
    assert.equal(candidateIndex,currentCandidates.length,'Finish the preceding candidate before constructing later primes');
    same(x.remaining,current);currentCandidates=x.part.candidates;candidateIndex=0;
   }
   if(x.kind==='factor-test'){
    same(x.candidate,currentCandidates[candidateIndex]);same(x.before,current);same(x.beforeProduct,product);
    const quotient=g.divExact(current,x.candidate);
    same(x.quotient,quotient);
    if(x.accepted){assert(quotient!==null);current=quotient;product=g.mul(product,x.candidate);success++;}
    else{assert.equal(quotient,null);candidateIndex++;failures++;}
    same(x.remaining,current);same(x.removedProduct,product);same(g.mul(product,current),r.input);
   }
  }
  assert.equal(candidateIndex,currentCandidates.length);
  assert.equal(success,r.steps.length);assert.equal(failures,r.primeCases.reduce((sum,p)=>sum+p.candidates.length,0));
  same(current,r.unit);assert.equal(g.norm(current),1n);
  same(s.slice(-3).map(x=>x.kind),['factor-unit','factor-collect','factor-verify']);
  same(s.at(-1).reconstructed,r.input);examined++;
 }
 assert.equal(examined,440);
});

test('factor units need no candidates and retain their exact leading unit',()=>{
 for(const unit of g.UNITS){
  const r=g.factor(unit),s=buildWalkthrough('factor',r);
  assert.equal(s.length,6);assert(!s.some(x=>x.kind==='factor-test'||x.kind==='factor-candidates'));
  same(s.at(-3).remaining,unit);same(s.at(-1).reconstructed,unit);
 }
});

test('sum-of-squares trace respects each move and bounds memory for large valid classroom inputs',()=>{
 for(const p of [5n,13n,17n,29n,41n,97n,1009n]){
  const expected=g.sumOfSquaresPrime(p),s=squareSearchTeaching(p,expected);
  assert.equal(s.count,s.omitted+s.rows.length);same(s.found,{u:expected.re,v:expected.im});
  for(const row of s.rows){assert.equal(row.sum,row.u*row.u+row.v*row.v);assert.equal(row.action,row.sum===p?'found':row.sum<p?'increase-u':'decrease-v');}
  for(let i=1;i<s.rows.length;i++){
   const prev=s.rows[i-1],now=s.rows[i];if(now.iteration!==prev.iteration+1)continue;
   if(prev.action==='increase-u'){assert.equal(now.u,prev.u+1n);assert.equal(now.v,prev.v);}
   else if(prev.action==='decrease-v'){assert.equal(now.u,prev.u);assert.equal(now.v,prev.v-1n);}
  }
 }
 const r=g.factor(Z(999999,1000000)),s=buildWalkthrough('factor',r),search=s.find(x=>x.search).search;
 assert(search.count>1_000_000);assert(search.rows.length<=12);assert.equal(search.omitted,search.count-12);
 assert.equal(search.rows.at(-1).action,'found');
 same(search.found,{u:999999n,v:1000000n});
 assert(s.length<30,'Repeated search comparisons must not become millions of navigator stages');
});

test('walkthrough does not mutate engine results and detects inconsistent removal records',()=>{
 for(const [operation,result] of [['gcd',g.egcd(Z(35,5),Z(12,-12))],['factor',g.factor(Z(-9,2))]]){
  const before=structuredClone(result);
  const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}};freeze(result);
  buildWalkthrough(operation,result);same(result,before);
 }
 const bad=g.factor(Z(-12,14));bad.steps[0].quotient=Z(999);
 assert.throws(()=>buildWalkthrough('factor',bad),/order differs/);
});

test('plain text transcript follows every stage and includes rejected candidate tests and raw-to-final coefficients',()=>{
 const r=g.factor(Z(-9,2)),s=buildWalkthrough('factor',r),text=walkthroughTranscript('factor',r,s);
 assert.equal((text.match(/^STEP /gm)||[]).length,s.length);
 assert.match(text,/not an integer|noninteger/);assert.match(text,/Leading unit=i/);
 assert.doesNotMatch(text,/\\\(|\\\[|\\frac/);
 const gcd=g.egcd(Z(35,5),Z(12,-12)),gText=walkthroughTranscript('gcd',gcd);
 assert.match(gText,/raw s=3 \+ 4i/);assert.match(gText,/Normalization unit u=i/);assert.match(gText,/s=u\*rawS=-4 \+ 3i/);
});

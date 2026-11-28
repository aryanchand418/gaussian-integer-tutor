/** Open, chronological explanations for the unit-subtraction GCD method. */
import { isZero, mul, norm } from './gaussian.js';
import { setRichText, inlineMath as M, displayMath as D, texGaussian as T, texParen as P } from './math.js';

const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) setRichText(node, text);
  return node;
};
const p = (host, text, cls) => { const node = el('p', text, cls); host.append(node); return node; };
const equation = (host, tex) => p(host, D(tex), 'step-equation');
const integer = n => n < 0n ? `\\left(${n}\\right)` : String(n);
const normTex = z => `${integer(z.re)}^2+${integer(z.im)}^2=${norm(z)}`;
const multiplyTex = (a, b) => String.raw`\begin{aligned}${P(a)}${P(b)}&=\left[${integer(a.re)}\cdot${integer(b.re)}-${integer(a.im)}\cdot${integer(b.im)}\right]\\&\quad+\left[${integer(a.re)}\cdot${integer(b.im)}+${integer(a.im)}\cdot${integer(b.re)}\right]\mathrm{i}\\&=${T(mul(a, b))}.\end{aligned}`;
const rowIdentity = (label, row) => String.raw`${label}=${T(row.value)}=${P(row.s)}\alpha+${P(row.t)}\beta`;

function section(host, title) {
  const node = el('section', undefined, 'walkthrough-substep');
  node.append(el('h5', title)); host.append(node); return node;
}
function strategy(host, text) { p(host, `Strategy · why this step: ${text}`, 'step-strategy'); }
function proof(host, text = 'Read the proof of subtraction, termination, and the GCD certificate') {
  const row = el('p', undefined, 'proof-link'), link = el('a', text);
  link.href = './proofs.html#proof-subtraction'; row.append(link); host.append(row);
}
function table(host, caption, headings, rows) {
  const wrap = el('div', undefined, 'table-scroll');
  wrap.tabIndex = 0; wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', `${caption}; scroll horizontally if necessary`);
  const node = el('table', undefined, 'walkthrough-table'); node.append(el('caption', caption));
  const head = el('thead'), header = el('tr');
  for (const title of headings) { const th = el('th', title); th.scope = 'col'; header.append(th); }
  head.append(header); node.append(head);
  const body = el('tbody');
  for (const cells of rows) { const tr = el('tr'); for (const cell of cells) tr.append(el('td', cell)); body.append(tr); }
  node.append(body); wrap.append(node); host.append(wrap); return node;
}
function rowTable(host, caption, rows) {
  return table(host, caption, ['Row', 'Current value', M('s'), M('t'), 'Meaning of the record'], ['A', 'B'].map(label => [
    label, M(T(rows[label].value)), M(T(rows[label].s)), M(T(rows[label].t)), M(rowIdentity(label, rows[label]))
  ]));
}

function renderUpdate(host, stage, result) {
  const x = stage.step, t = stage.teaching;
  p(host, `Subtraction ${stage.subtractionIndex + 1}. The original inputs remain ${M(String.raw`\alpha=${T(result.alpha)}`)} and ${M(String.raw`\beta=${T(result.beta)}`)}. Only the row values ${M('A,B')} and their coefficient records change.`);
  let part = section(host, '1. Compare the two current norms');
  equation(part, String.raw`A=${T(x.before.A.value)},\qquad B=${T(x.before.B.value)}`);
  equation(part, String.raw`\begin{aligned}N(A)&=${normTex(x.before.A.value)},\\N(B)&=${normTex(x.before.B.value)}.\end{aligned}`);
  p(part, t.rowNormsTied
    ? `The two norms are equal. The lecture allows either row to be reduced. This tutor consistently chooses row ${M('A')}, so we will replace ${M('A')} and keep ${M('B')} unchanged.`
    : `Row ${M(t.selected)} has the larger norm. We will replace ${M(t.selected)} and keep ${M(t.other)} unchanged.`);

  part = section(host, '2. Try each of the four unit subtractions');
  p(part, `For each unit ${M(String.raw`\varepsilon\in\{1,\mathrm{i},-1,-\mathrm{i}\}`)}, compute ${M(String.raw`${t.selected}-\varepsilon ${t.other}`)} exactly, then compute its norm. Multiplication by these units rotates a complex number by a multiple of a quarter turn; its norm is unchanged.`);
  table(part, `All four candidates for subtraction ${stage.subtractionIndex + 1}`, [
    'Unit', `Unit times ${t.other}`, 'Candidate after subtraction', 'Candidate norm', 'Decision'
  ], x.candidates.map((candidate, index) => [
    M(String.raw`\varepsilon=${T(candidate.unit)}`),
    M(`${P(candidate.unit)}${P(t.unchanged.value)}=${T(candidate.product)}`),
    M(`${P(t.current.value)}-${P(candidate.product)}=${T(candidate.value)}`),
    M(normTex(candidate.value)),
    index === t.selectedIndex ? 'Chosen: smallest norm' : candidate.norm === x.normAfter ? 'Same minimum; later in unit order' : candidate.norm < x.normBefore ? 'Also reduces the norm' : 'Does not reduce the norm'
  ]));
  if (t.minimumTies.length > 1) {
    p(part, `The smallest candidate norm is ${M(String(x.normAfter))}, reached by units ${t.minimumTies.map(unit => M(T(unit))).join(', ')}. Several choices are equally good for this single subtraction. The tutor chooses the first of them in the fixed order ${M(String.raw`1,\mathrm{i},-1,-\mathrm{i}`)}, namely ${M(String.raw`\varepsilon=${T(x.unit)}`)}.`);
  } else {
    p(part, `The unique smallest candidate norm is ${M(String(x.normAfter))}, obtained with ${M(String.raw`\varepsilon=${T(x.unit)}`)}. Choose that unit.`);
  }
  p(part, `Source: Lecture 15, pages 5–6. The lecture permits any unit choice that strictly lowers the selected row’s norm. Trying all four and choosing the minimum is this tutor’s deterministic choice rule; it does not assert that this choice always minimizes the total number of later subtractions.`);
  strategy(part, 'Comparing exact squared norms avoids decimal approximations and square roots. Choosing the smallest candidate gives the largest available norm decrease at this step.');

  part = section(host, '3. Perform the chosen subtraction and check progress');
  equation(part, String.raw`${t.selected}_{\mathrm{new}}=${t.selected}_{\mathrm{old}}-\varepsilon ${t.other}=${P(t.current.value)}-${P(x.unit)}${P(t.unchanged.value)}=${T(t.next.value)}`);
  equation(part, String.raw`N(${t.selected}_{\mathrm{new}})=${x.normAfter}<${x.normBefore}=N(${t.selected}_{\mathrm{old}})`);
  p(part, `The selected norm strictly decreases and row ${M(t.other)} is unchanged. Thus the nonnegative integer ${M('N(A)+N(B)')} decreases from ${M(String(t.totalNormBefore))} to ${M(String(t.totalNormAfter))}.`, 'verification-note');
  p(part, 'The updated norm only has to be smaller than this row’s previous norm; it need not be smaller than the other row’s norm.');
  strategy(part, `A common divisor of the old pair divides the difference ${M(String.raw`${t.selected}_{\mathrm{old}}-\varepsilon ${t.other}`)}. Conversely, the equation ${M(String.raw`${t.selected}_{\mathrm{old}}=${t.selected}_{\mathrm{new}}+\varepsilon ${t.other}`)} recovers the old row from the new pair. Both pairs therefore have exactly the same common divisors.`);
  proof(part, 'Why a reducing unit always exists, and why subtraction preserves the GCD');

  part = section(host, '4. Find the new Bézout coefficients by the same subtraction');
  p(part, `Before this update, both rows are already known combinations of the original inputs. Here ${M('s_A,t_A')} belong to row ${M('A')}, and ${M('s_B,t_B')} belong to row ${M('B')}:`);
  equation(part, String.raw`\begin{aligned}${rowIdentity('A', x.before.A)},\\${rowIdentity('B', x.before.B)}.\end{aligned}`);
  p(part, `Subtract ${M(String.raw`\varepsilon=${T(x.unit)}`)} times the identity for row ${M(t.other)} from the identity for row ${M(t.selected)}. Distribute and collect the coefficients of ${M(String.raw`\alpha`)} and ${M(String.raw`\beta`)} separately:`);
  equation(part, String.raw`\begin{aligned}${t.selected}_{\mathrm{new}}&=(s_{${t.selected}}\alpha+t_{${t.selected}}\beta)-\varepsilon(s_{${t.other}}\alpha+t_{${t.other}}\beta)\\&=(s_{${t.selected}}-\varepsilon s_{${t.other}})\alpha+(t_{${t.selected}}-\varepsilon t_{${t.other}})\beta.\end{aligned}`);
  p(part, `Coefficient of ${M(String.raw`\alpha`)}:`);
  equation(part, String.raw`\begin{aligned}s_{${t.selected},\mathrm{new}}&=s_{${t.selected},\mathrm{old}}-\varepsilon s_{${t.other}}\\&=${P(t.current.s)}-${P(x.unit)}${P(t.unchanged.s)}\\&=${P(t.current.s)}-${P(t.coefficientProducts.s)}\\&=${T(t.next.s)}.\end{aligned}`);
  p(part, `Coefficient of ${M(String.raw`\beta`)}:`);
  equation(part, String.raw`\begin{aligned}t_{${t.selected},\mathrm{new}}&=t_{${t.selected},\mathrm{old}}-\varepsilon t_{${t.other}}\\&=${P(t.current.t)}-${P(x.unit)}${P(t.unchanged.t)}\\&=${P(t.current.t)}-${P(t.coefficientProducts.t)}\\&=${T(t.next.t)}.\end{aligned}`);
  equation(part, rowIdentity(String.raw`${t.selected}_{\mathrm{new}}`, t.next));
  strategy(part, `Updating these two coefficients during every subtraction preserves an explicit expression in ${M(String.raw`\alpha,\beta`)}. When a row becomes the GCD, its recorded coefficients already supply the Bézout identity.`);

  part = section(host, '5. Carry both complete records forward');
  rowTable(part, 'The two rows after this subtraction', x.after);
  p(part, `Row ${M(t.other)} keeps its value and both coefficients. The updated row ${M(t.selected)} keeps the newly calculated value and coefficients.`);
  p(part, isZero(x.after.A.value) || isZero(x.after.B.value)
    ? 'A row is now zero. Stop subtracting and proceed to the raw-GCD step. Keep the coefficient record of the nonzero row.'
    : 'Both rows are still nonzero. For the next subtraction, compare these new row norms again. The row selected next need not be the one selected now.');
}

export function renderSubtractionStage(host, stage, { result }) {
  host.classList.add('walkthrough-stage'); host.dataset.stageKind = stage.kind;
  p(host, stage.kind === 'subtraction-verify' ? 'Verification' : stage.kind === 'subtraction-setup' || stage.kind === 'subtraction-initialize' ? 'Setup' : 'Algorithm step', 'stage-kind');
  host.append(el('h4', stage.title));
  switch (stage.kind) {
    case 'subtraction-setup':
      equation(host, String.raw`\alpha=${T(result.alpha)},\qquad\beta=${T(result.beta)}`);
      p(host, `These are the fixed original inputs. A Gaussian integer is ${M('a+b\\mathrm{i}')} with integers ${M('a,b')} and ${M('\\mathrm{i}^2=-1')}; its norm is ${M('N(a+b\\mathrm{i})=a^2+b^2')}.`);
      p(host, `The goal is a Gaussian integer ${M('d')} dividing both inputs, with every common divisor of the inputs also dividing ${M('d')}. We will also find Gaussian integers ${M('s,t')} satisfying ${M(String.raw`s\alpha+t\beta=d`)}.`);
      p(host, `Use ${M('A,B')} for the two changing row values. They begin at ${M(String.raw`\alpha,\beta`)}. At each subtraction, select the row of larger norm and subtract ${M(String.raw`\varepsilon`)} times the other row, where ${M(String.raw`\varepsilon`)} is the chosen unit for that step. A unit is an invertible Gaussian integer; the four units are ${M(String.raw`1,\mathrm{i},-1,-\mathrm{i}`)}.`);
      p(host, 'Source: Lecture 15, pages 5–6. The lecture allows any unit subtraction that strictly reduces the selected norm. This tutor tries all four units and chooses the smallest resulting norm, breaking ties in the order 1, i, −1, −i. Equal row norms select A.');
      strategy(host, `Unit subtraction preserves exactly the common divisors. Each update decreases ${M('N(A)+N(B)')}, so repeated updates eventually reach a zero row. Tracking both coefficients alongside the row values produces a Bézout identity.`);
      proof(host); break;
    case 'subtraction-initialize':
      p(host, `Each row has a value and two coefficient records. For row ${M('A')}, the invariant is ${M(String.raw`A=s_A\alpha+t_A\beta`)}; for row ${M('B')}, it is ${M(String.raw`B=s_B\alpha+t_B\beta`)}. An invariant is an identity we preserve after every update.`);
      equation(host, String.raw`\begin{aligned}A&=\alpha=1\alpha+0\beta,\\B&=\beta=0\alpha+1\beta.\end{aligned}`);
      rowTable(host, 'Initial row values and Bézout coefficients', stage.rows);
      p(host, isZero(result.alpha) || isZero(result.beta) ? 'A zero row is already present. No subtraction is needed; proceed to the stopping step.' : 'Both row values are nonzero. Proceed to the first subtraction.');
      break;
    case 'subtraction-update': renderUpdate(host, stage, result); break;
    case 'subtraction-stop':
      rowTable(host, 'Final records before normalization', stage.rows);
      if (result.bothZero) {
        p(host, `Both original inputs were zero. There is no nonzero final row. This tutor uses ${M('d=0,s=1,t=0')}, giving ${M('1\\cdot0+0\\cdot0=0')}. No division by zero is performed.`);
      } else {
        p(host, result.steps.length ? `A row has become zero. The other row, ${M(stage.rawLabel)}, is the raw GCD. Read its value and its own coefficient record; the zero row’s coefficients are not the ones to use.` : `One input was zero from the start. The nonzero row ${M(stage.rawLabel)} is already a GCD, with its initial coefficient record.`);
        equation(host, String.raw`d_{\mathrm{raw}}=${T(result.rawGcd)},\qquad s_{\mathrm{raw}}=${T(result.rawS)},\qquad t_{\mathrm{raw}}=${T(result.rawT)}`);
        equation(host, String.raw`d_{\mathrm{raw}}=${P(result.rawS)}\alpha+${P(result.rawT)}\beta=${T(result.rawGcd)}`);
        strategy(host, 'The final pair consists of the raw GCD and zero. Its common divisors are exactly the divisors of the raw GCD. Because each update preserved the common divisors, the raw GCD satisfies the full GCD definition for the original pair.');
        p(host, '“Raw” means before the website chooses its standard associate. The raw value is already a correct GCD; the next normalization step is a display convention.');
      }
      proof(host); break;
    case 'subtraction-normalize':
      if (result.bothZero) {
        p(host, `Keep the both-zero convention ${M('d=0,s=1,t=0')}. Denote the final normalization multiplier by ${M(String.raw`\eta`)}; here ${M(String.raw`\eta=1`)} and there is no nonzero associate to choose.`);
        break;
      }
      p(host, `The four unit multiples of a nonzero GCD are all valid GCDs. To display a consistent representative, choose the unique one with positive real part and nonnegative imaginary part. This normalization is optional mathematically.`);
      table(host, 'Four associates of the raw GCD', ['Unit', 'Exact unit multiplication', 'Selection'], stage.normalization.associates.map(a => [
        M(T(a.unit)), M(`${P(a.unit)}${P(result.rawGcd)}=${T(a.value)}`), a.chosen ? 'Chosen: real part > 0, imaginary part ≥ 0' : 'Also a valid GCD'
      ]));
      equation(host, String.raw`d=${P(result.normalizationUnit)}${P(result.rawGcd)}=${T(result.gcd)}`);
      p(host, `Denote the final normalization unit by ${M(String.raw`\eta`)}. Here ${M(String.raw`\eta=${T(result.normalizationUnit)}`)}. This is the multiplier for choosing the displayed GCD, separate from the units used in the subtraction steps. Multiply both raw coefficients by this same normalization unit, because it multiplies both sides of the raw identity:`);
      equation(host, String.raw`\begin{aligned}d&=\eta d_{\mathrm{raw}}=\eta(s_{\mathrm{raw}}\alpha+t_{\mathrm{raw}}\beta)\\&=(\eta s_{\mathrm{raw}})\alpha+(\eta t_{\mathrm{raw}})\beta.\end{aligned}`);
      equation(host, String.raw`s=${P(result.normalizationUnit)}${P(result.rawS)}=${T(result.s)},\qquad t=${P(result.normalizationUnit)}${P(result.rawT)}=${T(result.t)}`);
      equation(host, String.raw`d=${P(result.s)}\alpha+${P(result.t)}\beta=${T(result.gcd)}`);
      strategy(host, 'A unit has an inverse in the same ring. Thus multiplying a divisor by a unit changes its representative while preserving which numbers it divides. Changing both coefficients by that unit keeps the Bézout identity true.');
      proof(host, 'Why unit normalization preserves the GCD and coefficient identity'); break;
    case 'subtraction-verify': {
      const v = stage.verification;
      let part = section(host, '1. Check the Bézout identity by exact multiplication');
      equation(part, String.raw`s\alpha=${P(result.s)}${P(result.alpha)}`);
      equation(part, multiplyTex(result.s, result.alpha));
      equation(part, String.raw`t\beta=${P(result.t)}${P(result.beta)}`);
      equation(part, multiplyTex(result.t, result.beta));
      equation(part, String.raw`s\alpha+t\beta=${P(v.alphaTerm)}+${P(v.betaTerm)}=${T(v.identity)}=d`);
      if (result.bothZero) {
        part = section(host, '2. Check the both-zero divisibility convention');
        p(part, `Every Gaussian integer divides zero, since ${M('0=c\\cdot0')} for every ${M('c')}. Also ${M('0\\mid0')} since ${M('0=0\\cdot0')}. Therefore ${M('d=0')} divides both zero inputs, and every common divisor divides ${M('d')}. Quotients by ${M('d')} are not formed.`, 'verification-note');
      } else {
        part = section(host, '2. Check that the GCD divides both original inputs');
        p(part, 'Compute the exact quotients. Both must have integer real and imaginary coordinates:');
        equation(part, String.raw`\frac{\alpha}{d}=\frac{${T(result.alpha)}}{${T(result.gcd)}}=${T(v.alphaQuotient)}\in\mathbb{Z}[\mathrm{i}]`);
        equation(part, String.raw`\frac{\beta}{d}=\frac{${T(result.beta)}}{${T(result.gcd)}}=${T(v.betaQuotient)}\in\mathbb{Z}[\mathrm{i}]`);
        p(part, 'Multiply back to check both exact quotients:');
        equation(part, String.raw`${P(result.gcd)}${P(v.alphaQuotient)}=${T(result.alpha)}=\alpha`);
        equation(part, String.raw`${P(result.gcd)}${P(v.betaQuotient)}=${T(result.beta)}=\beta`);
        part = section(host, '3. Explain why these checks prove the full GCD property');
        p(part, `The two exact quotients prove ${M(String.raw`d\mid\alpha`)} and ${M(String.raw`d\mid\beta`)}. If a Gaussian integer ${M('c')} divides both original inputs, it divides their Gaussian-integer combination ${M(String.raw`s\alpha+t\beta=d`)}. Hence every common divisor divides ${M('d')}. This is precisely the GCD definition.`);
      }
      p(host, 'The GCD and both coefficient records have been verified exactly.', 'verification-note');
      proof(host); break;
    }
    default: throw new Error(`Unknown subtraction walkthrough stage ${stage.kind}`);
  }
}

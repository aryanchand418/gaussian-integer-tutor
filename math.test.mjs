import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import katex from './katex.mjs';
import { G } from './gaussian.js';
import { MATH_OPTIONS, texGaussian, texFraction, texParen, inlineMath, displayMath } from './math.js';
import { PRACTICE_QUESTIONS, practiceSolution, practiceSolutionMath, practicePrompt,
  practiceHints, practiceFeedbackMath } from './practice.js';

const expressions = text => [...text.matchAll(/\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g)]
  .map(m => ({ tex: m[1] ?? m[2], displayMode: m[2] !== undefined }));
const render = expression => katex.renderToString(expression.tex,
  { ...MATH_OPTIONS, displayMode: expression.displayMode });

test('LaTeX number formatting preserves signs, units, and very large exact integers', () => {
  assert.equal(texGaussian(G(0n)), '0');
  assert.equal(texGaussian(G(0n,1n)), '\\mathrm{i}');
  assert.equal(texGaussian(G(0n,-1n)), '-\\mathrm{i}');
  assert.equal(texGaussian(G(1n,-1n)), '1 - \\mathrm{i}');
  assert.equal(texGaussian(G(-4n,3n)), '-4 + 3\\mathrm{i}');
  const huge = BigInt('9'.repeat(100));
  assert.equal(texGaussian(G(huge,-huge)), `${huge} - ${huge}\\mathrm{i}`);
  assert.equal(texParen(G(-1n,-1n)), '\\left(-1 - \\mathrm{i}\\right)');
  assert.equal(texFraction(15n,12n), '\\frac{5}{4}');
  assert.equal(texFraction(-12n,36n), '-\\frac{1}{3}');
  assert.equal(texFraction(-12n,-36n), '\\frac{1}{3}');
  assert.equal(texFraction(0n,10n), '0');
  assert.equal(texFraction(8n,4n), '2');
  assert.equal(texFraction(huge,huge-1n), `\\frac{${huge}}{${huge-1n}}`);
  assert.throws(() => texFraction(1n,0n), /nonzero denominator/);
  for (const source of [inlineMath(texGaussian(G(huge,-huge))), displayMath(texFraction(huge,huge-1n))]) {
    const html = render(expressions(source)[0]);
    assert.match(html, /<math /);
    assert.match(html, /encoding="application\/x-tex"/);
    assert.match(html, /class="katex-html" aria-hidden="true"/);
  }
});

test('all static tutor and proof expressions compile with strict local KaTeX', () => {
  for (const filename of ['index.html','proofs.html']) {
    const source = readFileSync(new URL(filename, import.meta.url), 'utf8');
    const decoded = source.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')
      .replace(/&quot;/g,'"').replace(/&#39;/g,"'");
    const math = expressions(decoded);
    assert.ok(math.length >= 50, `${filename} should contain its mathematical explanations`);
    assert.equal((decoded.match(/\\\(/g) || []).length + (decoded.match(/\\\[/g) || []).length, math.length,
      `${filename}: every math opener has a closer`);
    for (const expression of math) assert.doesNotThrow(() => render(expression), `${filename}: ${expression.tex}`);
  }
});

test('every practice prompt, hint, solution, and mathematical feedback typesets without altering plain exports', () => {
  for (const questions of Object.values(PRACTICE_QUESTIONS)) for (const current of questions) {
    const texts = [practicePrompt(current), ...practiceHints(current), ...practiceSolutionMath(current)];
    for (const reason of ['valid','identity','norm-bound','certificate','not-common-divisor','zero-gcd','norm'])
      texts.push(practiceFeedbackMath(current, { reason, message:'Try again.' }));
    for (const text of texts) for (const expression of expressions(text))
      assert.doesNotThrow(() => render(expression), `${current.mode}: ${expression.tex}`);
    assert.doesNotMatch(practiceSolution(current).join('\n'), /\\\(|\\\[|\\frac|\\alpha/,
      'The original plain-text solution API must not leak LaTeX');
  }
});

/** Local LaTeX typesetting. Formatting only: Gaussian arithmetic remains exact. */
import katex from './katex.mjs';

export const MATH_OPTIONS = Object.freeze({
  throwOnError: true,
  strict: 'error',
  trust: false,
  output: 'htmlAndMathml',
  maxExpand: 1000
});

/** Format an exact Gaussian integer as TeX without converting to Number. */
export function texGaussian(z) {
  const { re, im } = z;
  if (im === 0n) return re.toString();
  const magnitude = im < 0n ? -im : im;
  const imaginary = `${magnitude === 1n ? '' : magnitude.toString()}\\mathrm{i}`;
  if (re === 0n) return `${im < 0n ? '-' : ''}${imaginary}`;
  return `${re} ${im < 0n ? '-' : '+'} ${imaginary}`;
}

export function texParen(z) { return `\\left(${texGaussian(z)}\\right)`; }

/** Reduced fraction, with a positive denominator and an exact sign. */
export function texFraction(numerator, denominator) {
  let n = BigInt(numerator), d = BigInt(denominator);
  if (d === 0n) throw new RangeError('A fraction needs a nonzero denominator.');
  if (d < 0n) { n = -n; d = -d; }
  let a = n < 0n ? -n : n, b = d;
  while (b !== 0n) { [a, b] = [b, a % b]; }
  n /= a; d /= a;
  if (d === 1n) return n.toString();
  return `${n < 0n ? '-' : ''}\\frac{${n < 0n ? -n : n}}{${d}}`;
}

export function inlineMath(tex) { return `\\(${tex}\\)`; }
export function displayMath(tex) { return `\\[${tex}\\]`; }

const DELIMITERS = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
const SKIP_SELECTOR = 'script, style, pre, code, textarea, input, option, svg, .katex, .math-inline, .math-display, [data-no-math]';
let pendingOverflow = false;

/** Make an overflowing formula reachable by keyboard, without adding a tab stop
 *  to every short symbol. Recheck when a proof opens, fonts load, or width changes. */
export function refreshMathOverflow(root = globalThis.document) {
  if (!root?.querySelectorAll) return;
  for (const wrapper of root.querySelectorAll('.math-inline, .math-display')) {
    if (wrapper.clientWidth > 0 && wrapper.scrollWidth > wrapper.clientWidth + 1) {
      wrapper.tabIndex = 0;
      wrapper.setAttribute('aria-description', 'This formula scrolls horizontally.');
    } else {
      wrapper.removeAttribute('tabindex');
      wrapper.removeAttribute('aria-description');
    }
  }
}

function scheduleOverflowCheck() {
  if (pendingOverflow || typeof globalThis.requestAnimationFrame !== 'function') return;
  pendingOverflow = true;
  globalThis.requestAnimationFrame(() => {
    pendingOverflow = false;
    refreshMathOverflow();
  });
}

function makeFormula(doc, tex, displayMode) {
  const span = doc.createElement('span');
  span.className = displayMode ? 'math-display' : 'math-inline';
  span.dataset.tex = tex;
  try {
    katex.render(tex, span, { ...MATH_OPTIONS, displayMode });
  } catch (error) {
    // A typography error must never alter the result or stop the calculator.
    // Keep the author's expression visible, and make failures easy to diagnose.
    span.textContent = tex;
    span.dataset.mathError = error.message;
    span.title = 'This expression could not be typeset.';
    console.error('Math typesetting error:', error.message);
  }
  return span;
}

function richFragment(doc, value) {
  const fragment = doc.createDocumentFragment();
  const text = String(value);
  let cursor = 0;
  for (const match of text.matchAll(DELIMITERS)) {
    if (match.index > cursor) fragment.append(doc.createTextNode(text.slice(cursor, match.index)));
    fragment.append(makeFormula(doc, match[1] ?? match[2], match[2] !== undefined));
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) fragment.append(doc.createTextNode(text.slice(cursor)));
  return fragment;
}

/** Set prose with explicit \(...\) / \[...\] expressions. Prose is always a
 *  text node; it is never interpreted as HTML, and arbitrary user input is not TeX. */
export function setRichText(element, value) {
  element.replaceChildren(richFragment(element.ownerDocument, value));
  scheduleOverflowCheck();
  return element;
}

/** Typeset explicitly delimited expressions already present in static HTML. */
export function typesetMath(root) {
  if (!root) return;
  const doc = root.ownerDocument || root;
  const walker = doc.createTreeWalker(root, 4); // NodeFilter.SHOW_TEXT
  const targets = [];
  while (walker.nextNode()) {
    const text = walker.currentNode;
    if ((text.data.includes('\\(') || text.data.includes('\\[')) &&
        !text.parentElement?.closest(SKIP_SELECTOR)) targets.push(text);
  }
  for (const text of targets) text.replaceWith(richFragment(doc, text.data));
  scheduleOverflowCheck();
}

/** Typeset static page content; dynamic panels call setRichText themselves. */
import { typesetMath, refreshMathOverflow } from './math.js';

typesetMath(document.body);
document.addEventListener('toggle', () => refreshMathOverflow(), true);
window.addEventListener('resize', () => refreshMathOverflow());
if (document.fonts?.ready) document.fonts.ready.then(() => refreshMathOverflow());

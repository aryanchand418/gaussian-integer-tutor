/* Small navigation helpers. Calculation code and mathematical content are separate. */
function revealFragment(hash, scroll = true) {
  if (!hash || hash === '#') return;
  let id;
  try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
  const target = document.getElementById(id);
  if (!target) return;
  for (let el = target; el; el = el.parentElement) {
    if (el instanceof HTMLDetailsElement) el.open = true;
  }
  if (scroll) requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'auto' }));
}

window.addEventListener('hashchange', () => revealFragment(location.hash));
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
  const url = new URL(link.href, location.href);
  if (url.origin === location.origin && url.pathname === location.pathname && url.hash) {
    revealFragment(url.hash, url.hash === location.hash);
  }
});
if (location.hash) {
  revealFragment(location.hash, false);
  window.addEventListener('load', () => revealFragment(location.hash), { once: true });
}

// Include the complete proof text in print, then restore each disclosure.
let proofPrintState = null;
if (document.querySelector('.proof-page')) {
  window.addEventListener('beforeprint', () => {
    if (proofPrintState) return;
    proofPrintState = [...document.querySelectorAll('details')].map(el => [el, el.open]);
    for (const [el] of proofPrintState) el.open = true;
  });
  window.addEventListener('afterprint', () => {
    if (!proofPrintState) return;
    for (const [el, open] of proofPrintState) el.open = open;
    proofPrintState = null;
  });
}

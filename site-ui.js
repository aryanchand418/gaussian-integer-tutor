/* Navigation and disclosures only. The mathematical engine is independent. */
let printing = false;
const contents = document.querySelector('.proof-contents');
const desktop = window.matchMedia('(min-width: 1000px)');
if (contents) {
  const adaptContents = () => {
    contents.open = desktop.matches;
    const summary = contents.querySelector('summary');
    if (desktop.matches) summary.setAttribute('tabindex', '-1');
    else summary.removeAttribute('tabindex');
  };
  adaptContents();
  desktop.addEventListener('change', adaptContents);
  contents.addEventListener('toggle', () => {
    if (desktop.matches && !contents.open && !printing) contents.open = true;
  });
}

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
    if (contents && contents.contains(link) && !desktop.matches) contents.open = false;
  }
});
if (location.hash) {
  revealFragment(location.hash, false);
  window.addEventListener('load', () => revealFragment(location.hash), { once: true });
}

const sectionLinks = [...document.querySelectorAll('.site-nav a[data-section]')];
if (sectionLinks.length) {
  const sections = sectionLinks.map(link => document.getElementById(link.dataset.section)).filter(Boolean);
  let scheduled = false;
  const highlight = () => {
    scheduled = false;
    const offset = document.querySelector('.site-header')?.getBoundingClientRect().height || 80;
    let active = sections[0];
    for (const section of sections) if (section.getBoundingClientRect().top <= offset + 150) active = section;
    for (const link of sectionLinks) {
      if (link.dataset.section === active?.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  };
  window.addEventListener('scroll', () => {
    if (!scheduled) { scheduled = true; requestAnimationFrame(highlight); }
  }, { passive: true });
  window.addEventListener('resize', highlight);
  highlight();
}

let proofPrintState = [];
if (document.querySelector('.proof-article')) {
  window.addEventListener('beforeprint', () => {
    if (printing) return;
    printing = true;
    proofPrintState = [...document.querySelectorAll('details')].map(el => [el, el.open]);
    for (const [el] of proofPrintState) el.open = true;
  });
  window.addEventListener('afterprint', () => {
    for (const [el, open] of proofPrintState) el.open = open;
    proofPrintState = [];
    printing = false;
  });
}

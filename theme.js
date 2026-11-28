/* Load this small classic script in <head>, before the stylesheets.
   Theme preference is independent of the calculator and its mathematics. */
(() => {
  'use strict';

  const storageKey = 'gaussian-tutor-theme';
  const root = document.documentElement;
  const validTheme = value => value === 'light' || value === 'dark';
  let controls = [];
  let initialized = false;
  let unsavedChoice = false;
  let systemTheme = null;

  try {
    if (typeof window.matchMedia === 'function') {
      systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    }
  } catch {
    // Light is the fallback when a browser cannot report a system preference.
  }

  function readPreference() {
    try {
      const value = window.localStorage.getItem(storageKey);
      return validTheme(value) ? value : null;
    } catch {
      return undefined; // Storage may be blocked; the control still works.
    }
  }

  let preference = readPreference() ?? null;

  function applyTheme() {
    const theme = preference ?? (systemTheme?.matches ? 'dark' : 'light');
    root.dataset.theme = theme;
    const browserColor = document.querySelector('meta[name="theme-color"]');
    if (browserColor) browserColor.setAttribute('content', theme === 'dark' ? '#181c22' : '#ffffff');
    for (const button of controls) {
      button.setAttribute('aria-pressed', String(button.dataset.themeChoice === theme));
    }
  }

  function chooseTheme(theme) {
    if (!validTheme(theme)) return;
    preference = theme;
    try {
      window.localStorage.setItem(storageKey, theme);
      unsavedChoice = false;
    } catch {
      // Retain this choice for the current page even if saving is unavailable.
      unsavedChoice = true;
    }
    applyTheme();
  }

  // Set the page theme before any content is painted.
  applyTheme();

  function initializeControls() {
    if (initialized) return;
    initialized = true;
    controls = [...document.querySelectorAll('[data-theme-choice]')]
      .filter(button => validTheme(button.dataset.themeChoice));
    for (const button of controls) {
      button.addEventListener('click', () => chooseTheme(button.dataset.themeChoice));
    }
    applyTheme();
    for (const group of document.querySelectorAll('[data-theme-controls]')) {
      group.hidden = false;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeControls, { once: true });
  } else {
    initializeControls();
  }

  const followSystem = () => {
    if (preference === null) applyTheme();
  };
  if (systemTheme?.addEventListener) {
    systemTheme.addEventListener('change', followSystem);
  } else if (systemTheme?.addListener) {
    systemTheme.addListener(followSystem);
  }

  // A choice made in another tab applies here too.
  window.addEventListener('storage', event => {
    if (event.key !== storageKey && event.key !== null) return;
    try {
      if (event.storageArea && event.storageArea !== window.localStorage) return;
    } catch {
      // Some privacy settings deny access to the storage object itself.
    }
    preference = validTheme(event.newValue) ? event.newValue : null;
    unsavedChoice = false;
    applyTheme();
  });

  // Refresh a page restored from the browser's back/forward cache.
  window.addEventListener('pageshow', () => {
    const saved = readPreference();
    if (saved !== undefined && !unsavedChoice) preference = saved;
    applyTheme();
  });
})();

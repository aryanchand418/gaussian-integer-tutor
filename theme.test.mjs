import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('./theme.js', import.meta.url), 'utf8');
const key = 'gaussian-tutor-theme';

class Events {
  listeners = new Map();
  addEventListener(name, handler, options = {}) {
    const entries = this.listeners.get(name) ?? [];
    entries.push({ handler, once: options.once });
    this.listeners.set(name, entries);
  }
  dispatch(name, properties = {}) {
    const entries = [...(this.listeners.get(name) ?? [])];
    for (const entry of entries) {
      entry.handler({ type: name, target: this, ...properties });
      if (entry.once) this.listeners.set(name, this.listeners.get(name).filter(x => x !== entry));
    }
  }
}

class Button extends Events {
  constructor(theme) {
    super();
    this.dataset = { themeChoice: theme };
    this.attributes = { 'aria-pressed': 'false' };
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  click() { this.dispatch('click'); }
}

function createPage({ dark = false, saved, values = new Map(), readDenied = false,
  writeDenied = false, readyState = 'loading', mediaMissing = false, legacyMedia = false } = {}) {
  if (saved !== undefined) values.set(key, saved);
  const storage = {
    getItem(name) {
      if (readDenied) throw new Error('Storage read denied');
      return values.get(name) ?? null;
    },
    setItem(name, value) {
      if (writeDenied) throw new Error('Storage write denied');
      values.set(name, value);
    }
  };
  const light = new Button('light');
  const darkButton = new Button('dark');
  const group = { hidden: true };
  const meta = { content: '', setAttribute(name, value) { this[name] = value; } };
  const document = new Events();
  document.readyState = readyState;
  document.documentElement = { dataset: {} };
  document.querySelector = selector => selector === 'meta[name="theme-color"]' ? meta : null;
  document.querySelectorAll = selector => selector === '[data-theme-choice]' ? [light, darkButton] : [group];
  const media = new Events();
  media.matches = dark;
  if (legacyMedia) {
    media.addListener = handler => Events.prototype.addEventListener.call(media, 'change', handler);
    media.addEventListener = undefined;
  }
  const window = new Events();
  window.localStorage = storage;
  if (!mediaMissing) window.matchMedia = query => {
    assert.equal(query, '(prefers-color-scheme: dark)');
    return media;
  };
  vm.runInNewContext(source, { document, window });
  return {
    light, darkButton, group, meta, storage, values, window, document,
    get theme() { return document.documentElement.dataset.theme; },
    ready() { document.readyState = 'complete'; document.dispatch('DOMContentLoaded'); },
    system(value) { media.matches = value; media.dispatch('change', { matches: value }); },
    storageEvent(value, eventKey = key, storageArea = storage) {
      if (eventKey === key) value === null ? values.delete(key) : values.set(key, value);
      if (eventKey === null) values.clear();
      window.dispatch('storage', { key: eventKey, newValue: value, storageArea });
    }
  };
}

test('first visit applies the device theme before DOM initialization and exposes usable controls afterward', () => {
  for (const dark of [false, true]) {
    const page = createPage({ dark });
    assert.equal(page.theme, dark ? 'dark' : 'light');
    assert.equal(page.meta.content, dark ? '#181c22' : '#ffffff');
    assert.equal(page.group.hidden, true);
    page.ready();
    assert.equal(page.group.hidden, false);
    assert.equal(page.light.attributes['aria-pressed'], String(!dark));
    assert.equal(page.darkButton.attributes['aria-pressed'], String(dark));
    assert.equal(page.values.has(key), false, 'automatic preference is not saved as an explicit choice');
  }
});

test('a saved choice wins over the device preference', () => {
  assert.equal(createPage({ dark: true, saved: 'light' }).theme, 'light');
  assert.equal(createPage({ dark: false, saved: 'dark' }).theme, 'dark');
});

test('clicking Light or Dark updates the page, pressed state, storage, and subsequent page loads', () => {
  const page = createPage();
  page.ready();
  page.darkButton.click();
  assert.equal(page.theme, 'dark');
  assert.equal(page.meta.content, '#181c22');
  assert.equal(page.darkButton.attributes['aria-pressed'], 'true');
  assert.equal(page.light.attributes['aria-pressed'], 'false');
  assert.equal(page.values.get(key), 'dark');
  assert.equal(createPage({ values: page.values }).theme, 'dark');
  page.light.click();
  assert.equal(page.theme, 'light');
  assert.equal(page.meta.content, '#ffffff');
  assert.equal(page.light.attributes['aria-pressed'], 'true');
  assert.equal(page.values.get(key), 'light');
});

test('system changes are followed until an explicit choice, including selecting the already active mode', () => {
  const page = createPage();
  page.ready();
  page.system(true);
  assert.equal(page.theme, 'dark');
  page.darkButton.click();
  page.system(false);
  assert.equal(page.theme, 'dark');
  assert.equal(page.values.get(key), 'dark');
});

test('changes from another tab synchronize the theme, and clearing the preference returns to the device theme', () => {
  const page = createPage({ dark: true, saved: 'light' });
  page.ready();
  page.storageEvent('dark');
  assert.equal(page.theme, 'dark');
  assert.equal(page.darkButton.attributes['aria-pressed'], 'true');
  page.storageEvent('light');
  assert.equal(page.theme, 'light');
  page.storageEvent(null);
  assert.equal(page.theme, 'dark');
  page.storageEvent('light');
  page.storageEvent(null, null);
  assert.equal(page.theme, 'dark');
  page.system(false);
  assert.equal(page.theme, 'light');
});

test('unrelated keys and sessionStorage events do not change the theme', () => {
  const page = createPage({ saved: 'dark' });
  page.storageEvent('light', 'other-preference');
  assert.equal(page.theme, 'dark');
  page.storageEvent('light', key, {});
  assert.equal(page.theme, 'dark');
});

test('invalid saved themes cannot become attributes and safely fall back to the system', () => {
  const page = createPage({ dark: true, saved: 'invalid-value' });
  assert.equal(page.theme, 'dark');
  page.storageEvent('invalid-value');
  page.system(false);
  assert.equal(page.theme, 'light');
});

test('blocked storage does not disable selection or lose the in-page choice on pageshow', () => {
  const page = createPage({ readDenied: true, writeDenied: true });
  page.ready();
  page.darkButton.click();
  page.window.dispatch('pageshow');
  page.system(false);
  assert.equal(page.theme, 'dark');
  assert.equal(page.values.has(key), false);
});

test('a failed write cannot be undone by a stale stored choice on pageshow', () => {
  const page = createPage({ saved: 'light', writeDenied: true });
  page.ready();
  page.darkButton.click();
  page.window.dispatch('pageshow');
  assert.equal(page.theme, 'dark');
  assert.equal(page.values.get(key), 'light');
});

test('back/forward restoration reads a choice made while the page was suspended', () => {
  const page = createPage({ saved: 'light' });
  page.ready();
  page.values.set(key, 'dark');
  page.window.dispatch('pageshow');
  assert.equal(page.theme, 'dark');
  assert.equal(page.darkButton.attributes['aria-pressed'], 'true');
});

test('light remains the fallback without matchMedia and controls can initialize after DOM readiness', () => {
  const page = createPage({ mediaMissing: true, readyState: 'complete' });
  assert.equal(page.theme, 'light');
  assert.equal(page.group.hidden, false);
  page.darkButton.click();
  assert.equal(page.theme, 'dark');
});

test('older media-query listeners still follow device changes', () => {
  const page = createPage({ legacyMedia: true });
  page.system(true);
  assert.equal(page.theme, 'dark');
});

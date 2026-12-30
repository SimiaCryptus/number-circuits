import { initCalculator } from './ui/calculator.js';
import { initBrowser } from './ui/browser.js';
import { initFloatingPanels } from './ui/floating-panels.js';
import { createExperimentConfig } from '../../../js/experiment-config.js';

let expConfig = null;
const panels = initFloatingPanels();

const opDiv = document.getElementById('op-div');
const opSqrt = document.getElementById('op-sqrt');
const opPow = document.getElementById('op-pow');
const opFact = document.getElementById('op-fact');

const getOps = () => ({
  div: opDiv.checked,
  sqrt: opSqrt.checked,
  pow: opPow.checked,
  fact: opFact.checked,
});

function syncDomainButtons() {
  const domain = opSqrt.checked ? 'quad' : opDiv.checked ? 'rat' : 'int';
  document.querySelectorAll('.nc-domain-btn').forEach((btn) => {
    const active = btn.dataset.domain === domain;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function setDomain(domain, { autoRun = true } = {}) {
  if (domain === 'quad') {
    opDiv.checked = true;
    opSqrt.checked = true;
  } else if (domain === 'rat') {
    opDiv.checked = true;
    opSqrt.checked = false;
  } else {
    opDiv.checked = false;
    opSqrt.checked = false;
  }
  syncDomainButtons();
  updateCalc();
  expConfig?.notifyChange();
  if (autoRun) browserApi.run();
}

const updateCalc = initCalculator(document.getElementById('calc'), getOps);
const browserApi = initBrowser(document.getElementById('stage'), getOps, {
  onShowDetail: () => panels.open('detail'),
});

for (const btn of document.querySelectorAll('.nc-domain-btn')) {
  btn.addEventListener('click', () => setDomain(btn.dataset.domain));
}

for (const el of [opDiv, opSqrt, opPow, opFact]) {
  el.addEventListener('change', () => {
    syncDomainButtons();
    updateCalc();
    expConfig?.notifyChange();
  });
}

// Calculator input & mode change notifications
const cMode = document.getElementById('c-mode');
const cInput = document.getElementById('c-input');
cMode?.addEventListener('change', () => expConfig?.notifyChange());
cInput?.addEventListener('input', () => expConfig?.notifyChange());

// Browser search parameter change notifications
for (const id of ['b-N', 'b-K', 'b-D', 'b-rad']) {
  const el = document.getElementById(id);
  el?.addEventListener('input', () => expConfig?.notifyChange());
  el?.addEventListener('change', () => expConfig?.notifyChange());
}
for (const id of ['b-mode', 'b-minimal', 'b-identity']) {
  document.getElementById(id)?.addEventListener('change', () => expConfig?.notifyChange());
}

// Example chips: drop an expression into the calculator and enable any required ops.
for (const chip of document.querySelectorAll('[data-example]')) {
  chip.addEventListener('click', () => {
    const reqOps = (chip.dataset.ops || '').split(',').filter(Boolean);
    if (reqOps.includes('div')) opDiv.checked = true;
    if (reqOps.includes('sqrt')) opSqrt.checked = true;
    if (reqOps.includes('pow')) opPow.checked = true;
    if (reqOps.includes('fact')) opFact.checked = true;
    syncDomainButtons();
    panels.open('calc');
    cMode.value = 'expr';
    cInput.value = chip.dataset.example;
    cInput.dispatchEvent(new Event('input'));
    cInput.focus();
  });
}

// Circuit accent hue slider: overrides --hue and refreshes the chart.
const hue = document.getElementById('hue');
const hueVal = document.getElementById('hue-val');
if (hue) {
  hue.addEventListener('input', () => {
    document.documentElement.classList.add('has-custom-hue');
    document.documentElement.style.setProperty('--hue', hue.value);
    if (hueVal) hueVal.textContent = `${hue.value}°`;
    window.dispatchEvent(new Event('themechange'));
    expConfig?.notifyChange();
  });
}

// Picking a Point-CAD theme clears any custom hue override so the theme palette shines.
const themeMenu = document.getElementById('theme-menu');
if (themeMenu) {
  themeMenu.addEventListener('click', () => {
    document.documentElement.classList.remove('has-custom-hue');
  });
}

// ---- config-centric schema & URL/favorites lifecycle --------------------
const optIntParser = (min, max) => (raw) => {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) && n >= min ? String(Math.min(n, max)) : '';
};

const CONFIG_SCHEMA = {
  view: { type: 'enum', options: ['browser', 'calc'], default: 'browser' },
  calcMode: { type: 'enum', options: ['expr', 'int'], default: 'expr', urlKey: 'cmode' },
  calcInput: { type: 'string', default: '(1+1)*(1+1+1)', urlKey: 'expr' },
  opDiv: { type: 'bool', default: false, urlKey: 'div' },
  opSqrt: { type: 'bool', default: false, urlKey: 'sqrt' },
  opPow: { type: 'bool', default: false, urlKey: 'pow' },
  opFact: { type: 'bool', default: false, urlKey: 'fact' },
  bN: { type: 'string', default: '', urlKey: 'N', parse: optIntParser(1, 1000000000) },
  bK: { type: 'string', default: '', urlKey: 'K', parse: optIntParser(1, 1000) },
  bD: { type: 'string', default: '', urlKey: 'D', parse: optIntParser(1, 10000) },
  bRad: { type: 'string', default: '', urlKey: 'rad', parse: optIntParser(2, 10000) },
  bMode: { type: 'enum', options: ['value', 'tree'], default: 'value', urlKey: 'bmode' },
  bMinimal: { type: 'bool', default: true, urlKey: 'min' },
  bIdentity: { type: 'bool', default: false, urlKey: 'id' },
  hue: { type: 'int', min: 0, max: 360, default: 275 },
};

function readDomState() {
  return {
    view: panels.isOpen('calc') ? 'calc' : 'browser',
    calcMode: cMode.value,
    calcInput: cInput.value,
    opDiv: opDiv.checked,
    opSqrt: opSqrt.checked,
    opPow: opPow.checked,
    opFact: opFact.checked,
    bN: document.getElementById('b-N').value.trim(),
    bK: document.getElementById('b-K').value.trim(),
    bD: document.getElementById('b-D').value.trim(),
    bRad: document.getElementById('b-rad').value.trim(),
    bMode: document.getElementById('b-mode').value,
    bMinimal: document.getElementById('b-minimal').checked,
    bIdentity: document.getElementById('b-identity').checked,
    hue: hue ? +hue.value : 275,
  };
}

function applyDomState(s) {
  if (s.view === 'calc') panels.open('calc');
  cMode.value = s.calcMode;
  cInput.value = s.calcInput;
  opDiv.checked = Boolean(s.opDiv);
  opSqrt.checked = Boolean(s.opSqrt);
  opPow.checked = Boolean(s.opPow);
  opFact.checked = Boolean(s.opFact);
  syncDomainButtons();
  document.getElementById('b-N').value = s.bN ? String(s.bN) : '';
  document.getElementById('b-K').value = s.bK ? String(s.bK) : '';
  document.getElementById('b-D').value = s.bD ? String(s.bD) : '';
  document.getElementById('b-rad').value = s.bRad ? String(s.bRad) : '';
  document.getElementById('b-mode').value = s.bMode;
  document.getElementById('b-minimal').checked = Boolean(s.bMinimal);
  document.getElementById('b-identity').checked = Boolean(s.bIdentity);
  if (hue) {
    hue.value = String(s.hue);
    if (hueVal) hueVal.textContent = `${s.hue}°`;
    if (s.hue !== CONFIG_SCHEMA.hue.default) {
      document.documentElement.classList.add('has-custom-hue');
      document.documentElement.style.setProperty('--hue', String(s.hue));
    } else {
      document.documentElement.classList.remove('has-custom-hue');
      document.documentElement.style.removeProperty('--hue');
    }
    window.dispatchEvent(new Event('themechange'));
  }
  updateCalc();
}

// Reset Defaults footer action
const resetDefaultsBtn = document.getElementById('btn-reset-defaults');
if (resetDefaultsBtn) {
  resetDefaultsBtn.addEventListener('click', () => {
    expConfig?.resetDefaults({ push: true });
  });
}

let launchHandled = false;
expConfig = createExperimentConfig({
  slug: 'number-circuits',
  version: 1,
  schema: CONFIG_SCHEMA,
  getState: readDomState,
  applyState: applyDomState,
  onLaunchFlags: ({ autoplay }) => {
    launchHandled = true;
    if (autoplay === false) {
      browserApi.stop();
    } else {
      browserApi.run();
    }
  },
});

// Auto-populate the default plot canvas on load unless launch flags already handled it.
if (!launchHandled) {
  browserApi.run();
}

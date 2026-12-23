import { initCalculator } from './ui/calculator.js';
import { initBrowser } from './ui/browser.js';
import { createExperimentConfig } from '../../../js/experiment-config.js';

let expConfig = null;

function activateView(tabName) {
  const next = tabName === 'browser' ? 'browser' : 'calc';
  document
    .querySelectorAll('.tab')
    .forEach((b) => b.classList.toggle('active', b.dataset.tab === next));
  document
    .querySelectorAll('.panel')
    .forEach((p) => p.classList.toggle('active', p.id === next));
  expConfig?.notifyChange();
}

function getActiveView() {
  const activeBtn = document.querySelector('.tab.active');
  return activeBtn?.dataset.tab === 'browser' ? 'browser' : 'calc';
}

for (const btn of document.querySelectorAll('.tab')) {
  btn.addEventListener('click', () => activateView(btn.dataset.tab));
}

const getOps = () => ({
  pow: document.getElementById('op-pow').checked,
  fact: document.getElementById('op-fact').checked,
});

const updateCalc = initCalculator(document.getElementById('calc'), getOps);
const browserApi = initBrowser(document.getElementById('browser'), getOps);

for (const id of ['op-pow', 'op-fact']) {
  document.getElementById(id).addEventListener('change', () => {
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
for (const id of ['b-N', 'b-K']) {
  const el = document.getElementById(id);
  el?.addEventListener('input', () => expConfig?.notifyChange());
  el?.addEventListener('change', () => expConfig?.notifyChange());
}
for (const id of ['b-mode', 'b-minimal', 'b-identity']) {
  document.getElementById(id)?.addEventListener('change', () => expConfig?.notifyChange());
}

// Pressing Run from Calculator switches directly to Browser so the landscape is visible.
const runBtn = document.getElementById('b-run');
if (runBtn) {
  runBtn.addEventListener('click', () => activateView('browser'), true);
}

// Example chips: drop an expression into the calculator.
for (const chip of document.querySelectorAll('[data-example]')) {
  chip.addEventListener('click', () => {
    activateView('calc');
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
const CONFIG_SCHEMA = {
  view: { type: 'enum', options: ['calc', 'browser'], default: 'calc' },
  calcMode: { type: 'enum', options: ['expr', 'int'], default: 'expr', urlKey: 'cmode' },
  calcInput: { type: 'string', default: '(1+1)*(1+1+1)', urlKey: 'expr' },
  opPow: { type: 'bool', default: false, urlKey: 'pow' },
  opFact: { type: 'bool', default: false, urlKey: 'fact' },
  bN: { type: 'int', min: 1, max: 1000000, default: 1000, urlKey: 'N' },
  bK: {
    type: 'string',
    default: '',
    urlKey: 'K',
    parse: (raw) => {
      const s = String(raw ?? '').trim();
      if (!s) return '';
      const n = Number.parseInt(s, 10);
      return Number.isFinite(n) && n >= 1 ? String(Math.min(n, 1000)) : '';
    },
  },
  bMode: { type: 'enum', options: ['value', 'tree'], default: 'value', urlKey: 'bmode' },
  bMinimal: { type: 'bool', default: true, urlKey: 'min' },
  bIdentity: { type: 'bool', default: false, urlKey: 'id' },
  hue: { type: 'int', min: 0, max: 360, default: 275 },
};

function readDomState() {
  return {
    view: getActiveView(),
    calcMode: cMode.value,
    calcInput: cInput.value,
    opPow: document.getElementById('op-pow').checked,
    opFact: document.getElementById('op-fact').checked,
    bN: +document.getElementById('b-N').value || 1000,
    bK: document.getElementById('b-K').value.trim(),
    bMode: document.getElementById('b-mode').value,
    bMinimal: document.getElementById('b-minimal').checked,
    bIdentity: document.getElementById('b-identity').checked,
    hue: hue ? +hue.value : 275,
  };
}

function applyDomState(s) {
  activateView(s.view);
  cMode.value = s.calcMode;
  cInput.value = s.calcInput;
  document.getElementById('op-pow').checked = Boolean(s.opPow);
  document.getElementById('op-fact').checked = Boolean(s.opFact);
  document.getElementById('b-N').value = String(s.bN);
  document.getElementById('b-K').value = s.bK ? String(s.bK) : '';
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

expConfig = createExperimentConfig({
  slug: 'number-circuits',
  version: 1,
  schema: CONFIG_SCHEMA,
  getState: readDomState,
  applyState: applyDomState,
  onLaunchFlags: ({ autoplay }) => {
    if (autoplay === true && getActiveView() === 'browser') {
      browserApi.run();
    } else if (autoplay === false) {
      browserApi.stop();
    }
  },
});

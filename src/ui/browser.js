import { Store } from '../engine/store.js';
import { minimalTable, allEntriesTable, spectrum, records, topOps, toCSV, toJSON } from '../engine/projections.js';
import { treesFor, exampleTree } from '../engine/reconstruct.js';
import { costBound } from '../engine/aggregator.js';
import { canonicalize } from '../expr/canonical.js';
import { print } from '../expr/printer.js';
import { renderTree } from './tree-view.js';
import { createChart } from './chart.js';

const PAGE = 50;
const OP_KEY = { '*': 'mul', '+': 'add', '/': 'div', sqrt: 'sqrt', '^': 'pow', '!': 'fact', 1: 'atom' };
const OP_SYM = { '*': '×', '+': '+', '/': '÷', sqrt: '√', '^': '^', '!': '!', 1: '1' };
const OP_NAME = {
  '*': 'Multiplication (×)',
  '+': 'Addition (+)',
  '/': 'Division (÷)',
  sqrt: 'Square root (√)',
  '^': 'Exponentiation (^)',
  '!': 'Factorial (!)',
  1: 'Atom (1)',
};
const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function formatDec(num) {
  if (!Number.isFinite(num)) return String(num);
  if (Math.abs(num - Math.round(num)) < 1e-12) return String(Math.round(num));
  return Number(num.toPrecision(8)).toString();
}

export function initBrowser(root, getOps = () => ({}), { onShowDetail = null } = {}) {
  const $ = (s) => root.querySelector(s) || document.querySelector(s);
  let worker = null;
  let store = new Store();
  let rows = [];
  let rowByKey = new Map();
  let sort = { key: 'n', dir: 1 };
  let page = 0;

  const tree = (r) => (r.tree ??= canonicalize(exampleTree(store, r.n, r.cost)));
  const example = (r) => (r.example ??= print(tree(r)));

  const chart = createChart($('#b-chart'), {
    tooltip: $('#b-chart-tip'),
    zoomLabel: $('#b-zoom-label'),
    getExample: example,
    getTree: tree,
    onSelect: (row) => showDetail(row.n),
  });

  function stop() {
    if (worker) {
      worker.terminate();
      worker = null;
    }
    $('#b-run').disabled = false;
    $('#b-stop').disabled = true;
  }

  function refresh() {
    rows = minimalTable(store);
    rowByKey = new Map(rows.map((r) => [String(r.n), r]));
    renderTable();
    chart.setData(allEntriesTable(store));
    $('#b-records').innerHTML =
      '<h3>Records (within bounds)</h3><table><tr><th>k</th><th>smallest</th><th>largest</th></tr>' +
      records(rows)
        .map(
          (r) =>
            `<tr><td>${r.cost}</td><td>${esc(r.smallestLabel)}</td><td>${esc(r.largestLabel)}</td></tr>`
        )
        .join('') +
      '</table>';
  }

  function renderTable() {
    const cmpVal = (r) => (sort.key === 'n' ? (r.num ?? r.n) : r[sort.key]);
    const sorted = [...rows].sort(
      (a, b) => (cmpVal(a) - cmpVal(b)) * sort.dir || (a.num ?? a.n) - (b.num ?? b.n)
    );
    const pages = Math.max(1, Math.ceil(sorted.length / PAGE));
    page = Math.min(page, pages - 1);
    const slice = sorted.slice(page * PAGE, page * PAGE + PAGE);
    const hasExtended = rows.some((r) => r.kind && r.kind !== 'int');
    $('#b-table tbody').innerHTML = slice
      .map((r) => {
        const opKey = OP_KEY[r.topOp] || 'atom';
        const badge =
          hasExtended && r.kind !== 'int'
            ? ` <span class="nc-kind-dot nc-kind-${r.kind}" title="${r.kind === 'rat' ? 'Rational' : 'Quadratic'}"></span>`
            : '';
        const opIcons = (r.topOps || [r.topOp || '1'])
          .map(
            (op) =>
              `<span class="nc-op-icon" data-op="${OP_KEY[op] || 'atom'}" title="Top-level ${OP_NAME[op] || op}">${OP_SYM[op] || esc(op)}</span>`
          )
          .join('');
        return `<tr data-n="${esc(r.n)}" data-op="${opKey}"><td>${esc(r.label)}${badge}</td><td>${r.cost}</td><td class="nc-ops-cell"><span class="nc-op-icons">${opIcons}</span></td><td>${r.count}</td><td class="expr">${esc(example(r))}</td></tr>`;
      })
      .join('');
    $('#b-page').textContent = ` ${page + 1} / ${pages} `;
  }

  function showDetail(valKey) {
    const row = rowByKey.get(String(valKey));
    const key = row ? row.n : valKey;
    const c = store.minCost(key);
    if (c === undefined) return;
    chart.setSelected(key);
    const reps = treesFor(store, key, c, 200);
    const spec = spectrum(store, key);
    const label = row ? row.label : String(key);
    const dec =
      row && row.kind !== 'int' ? ` <span class="nc-detail-dec">(≈ ${formatDec(row.num)})</span>` : '';
    const polyHtml =
      row && row.minPoly && row.kind === 'quad'
        ? `<p>Minimal polynomial: <code>${esc(row.minPoly)}</code></p>`
        : '';
    const opIcons = (row?.topOps || ['1'])
      .map(
        (op) =>
          `<span class="nc-op-icon" data-op="${OP_KEY[op] || 'atom'}" title="${OP_NAME[op] || op}">${OP_SYM[op] || esc(op)}</span>`
      )
      .join('');
    const d = $('#b-detail');
    d.innerHTML = `<h3>${esc(label)}${dec}, C = ${c}</h3>
      <p class="nc-detail-note">○ Minimal representation for ${esc(label)} (C = ${c})</p>
      ${polyHtml}
      <p>Top-level operators (all minimal circuits): <span class="nc-op-icons">${opIcons}</span></p>
      <p>Cost spectrum: ${Object.entries(spec)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' · ')}</p>
      <h4>Minimal canonical trees (${reps.length}${reps.length >= 200 ? '+' : ''})</h4>
      <ul class="reps">${reps.map((r) => `<li>${esc(print(r))}</li>`).join('')}</ul>`;
    if (reps[0]) d.appendChild(renderTree(reps[0]));
    onShowDetail?.();
  }

  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function run() {
    stop();
    store = new Store();
    rows = [];
    rowByKey = new Map();
    page = 0;
    $('#b-detail').innerHTML = '';
    chart.setData([], { reset: true });
    const optBound = (sel, minVal = 1) => {
      const raw = $(sel)?.value?.trim();
      if (!raw) return null;
      const v = Number(raw);
      return Number.isFinite(v) && v >= minVal ? v : null;
    };
    const ops = getOps();
    const N = optBound('#b-N', 1);
    const K = optBound('#b-K', 1) ?? costBound(N ?? Infinity, ops);
    const D = optBound('#b-D', 1);
    const maxRad = optBound('#b-rad', 2);
    const opts = {
      N,
      K,
      D,
      maxRad,
      mode: $('#b-mode').value,
      minimalOnly: $('#b-minimal').checked,
      includeIdentity: $('#b-identity').checked,
      ops,
    };
    worker = new Worker(new URL('../workers/aggregator.worker.js', import.meta.url), {
      type: 'module',
    });
    $('#b-run').disabled = true;
    $('#b-stop').disabled = false;
    worker.onmessage = ({ data }) => {
      if (data.type === 'level') {
        for (const e of data.entries) store.add(e);
        const kStr = Number.isFinite(data.K) ? data.K : '∞';
        $('#b-progress').textContent = `cost ${data.level}/${kStr}, ${data.totalValues} values`;
        refresh();
      } else if (data.type === 'done') {
        $('#b-progress').textContent += ' — done';
        stop();
      } else if (data.type === 'error') {
        $('#b-progress').textContent = 'Error: ' + data.message;
        stop();
      }
    };
    worker.postMessage(opts);
  }

  $('#b-run').onclick = run;
  $('#b-stop').onclick = () => {
    stop();
    $('#b-progress').textContent += ' — stopped';
  };
  $('#b-zoom-in')?.addEventListener('click', () => chart.zoomIn());
  $('#b-zoom-out')?.addEventListener('click', () => chart.zoomOut());
  $('#b-zoom-reset')?.addEventListener('click', () => chart.resetView());

  $('#b-table thead').onclick = (ev) => {
    const key = ev.target.dataset.key;
    if (!key) return;
    sort = sort.key === key ? { key, dir: -sort.dir } : { key, dir: 1 };
    renderTable();
  };
  $('#b-table tbody').onclick = (ev) => {
    const tr = ev.target.closest('tr');
    if (tr) showDetail(tr.dataset.n);
  };
  $('#b-prev').onclick = () => {
    page = Math.max(0, page - 1);
    renderTable();
  };
  $('#b-next').onclick = () => {
    page++;
    renderTable();
  };
  $('#b-json').onclick = () => {
    rows.forEach(example);
    download('circuits.json', toJSON(rows), 'application/json');
  };
  $('#b-csv').onclick = () => {
    rows.forEach(example);
    download('circuits.csv', toCSV(rows), 'text/csv');
  };
  window.addEventListener('themechange', () => chart.render());
  document.addEventListener('themechange', () => chart.render());
  const chartWrap = $('#b-chart-wrap');
  if (chartWrap && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => chart.render()).observe(chartWrap);
  }
  chart.render();
  return { run, stop, isRunning: () => Boolean(worker), chart };
}

import { parse, ParseError } from '../expr/parser.js';
import { evaluate, evaluateExact, cost } from '../expr/ast.js';
import { formatValue, minimalPolynomial, parseValue, isPositive } from '../expr/value.js';
import { canonicalString } from '../expr/canonical.js';
import { print } from '../expr/printer.js';
import { getTable, minimalExpr } from '../engine/recurrence.js';
import { Aggregator } from '../engine/aggregator.js';
import { treesFor, exampleTree } from '../engine/reconstruct.js';
import { renderTree } from './tree-view.js';

const TABLE_CAP = 20000;
const REVERSE_ENUM_CAP = 5000;

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
  );
const kv = (pairs) =>
  `<dl class="kv">${pairs.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;

function formatDec(num) {
  if (!Number.isFinite(num)) return String(num);
  if (Math.abs(num - Math.round(num)) < 1e-12) return String(Math.round(num));
  return Number(num.toPrecision(10)).toString();
}

export function initCalculator(root, getOps = () => ({})) {
  const input = root.querySelector('#c-input');
  const mode = root.querySelector('#c-mode');
  const out = root.querySelector('#c-output');
  const update = () => {
    out.innerHTML = '';
    const src = input.value;
    if (!src.trim()) return;
    const ops = getOps();
    if (mode.value === 'expr') showExpr(src, out, ops);
    else showReverse(src, out, ops);
  };
  input.addEventListener('input', update);
  mode.addEventListener('change', update);
  update();
  return update;
}

function showExpr(src, out, ops) {
  let ast;
  try {
    ast = parse(src, ops);
  } catch (err) {
    if (!(err instanceof ParseError)) throw err;
    const p = err.pos;
    const hl = esc(src.slice(0, p)) + `<mark>${esc(src[p] ?? ' ')}</mark>` + esc(src.slice(p + 1));
    out.innerHTML = `<div class="error">${esc(err.message)} at position ${p}</div><pre class="src">${hl}</pre>`;
    return;
  }
  const exact = evaluateExact(ast);
  const v = exact ? exact.num : evaluate(ast);
  const c = cost(ast);
  const extended = !!(ops.div || ops.sqrt);

  let minimal;
  if (!extended && Number.isSafeInteger(v) && v >= 1 && v <= TABLE_CAP) {
    const t = getTable(v, ops);
    const C = t.C[v];
    minimal = c === C ? 'yes' : `no — C(${v}) = ${C}, e.g. ${esc(print(minimalExpr(t, v)))}`;
  } else if (extended && exact && isPositive(exact)) {
    const kCap = ops.sqrt ? Math.min(c, 8) : Math.min(c, 10);
    if (c <= kCap && exact.num <= 500 && exact.r <= 24n && exact.d <= 50n) {
      const agg = new Aggregator({
        N: Math.max(20, Math.ceil(exact.num * 2)),
        K: kCap,
        D: Math.max(ops.sqrt ? 6 : 12, Number(exact.r)),
        maxRad: Math.max(20, Number(exact.d)),
        ops,
      });
      while (!agg.done() && !agg.best.has(exact.key)) agg.step();
      const C = agg.best.get(exact.key);
      if (C === undefined) {
        minimal = `not reached within bounded search (K ≤ ${kCap})`;
      } else if (c === C) {
        minimal = `yes (minimal within bounded search)`;
      } else {
        const ex = print(exampleTree(agg.store, exact.key, C));
        minimal = `no — C(${esc(formatValue(exact))}) ≤ ${C}, e.g. ${esc(ex)}`;
      }
    } else {
      minimal = `not checked (cost > ${kCap} or outside quick search bounds)`;
    }
  } else if (!exact) {
    minimal = 'degree > 2 or undefined (outside ℚ(√d))';
  } else {
    minimal = `unknown (value > ${TABLE_CAP})`;
  }

  const rows = [['Value', esc(exact ? formatValue(exact) : formatDec(v))]];
  if (!exact || exact.kind !== 'int') {
    rows.push(['Decimal', esc(`≈ ${formatDec(v)}`)]);
  }
  if (exact && exact.kind === 'quad') {
    const poly = minimalPolynomial(exact);
    rows.push(['Quadratic field', esc(`ℚ(√${exact.d}) · ${poly}`)]);
  } else if (exact && exact.kind === 'rat') {
    rows.push(['Domain', 'Rational ∈ ℚ⁺']);
  }
  rows.push(
    ['Cost', esc(c)],
    ['Canonical', esc(canonicalString(ast))],
    ['Fully parenthesized', esc(print(ast, { full: true }))],
    ['Minimal', minimal]
  );

  out.innerHTML = kv(rows);
  out.appendChild(renderTree(ast));
}

function showReverse(src, out, ops) {
  let val;
  try {
    val = parseValue(src);
  } catch (err) {
    out.innerHTML = `<div class="error">${esc(err.message)} — try an integer (12), rational (3/2), or quadratic ((1+√5)/2)</div>`;
    return;
  }
  if (!isPositive(val)) {
    out.innerHTML = `<div class="error">Enter a positive integer, rational, or quadratic number</div>`;
    return;
  }

  const extended = val.kind !== 'int' || !!ops.div || !!ops.sqrt;

  // Fast classical integer path
  if (!extended) {
    const n = Number(val.p);
    if (!Number.isSafeInteger(n) || n > TABLE_CAP) {
      out.innerHTML = `<div class="error">n must be ≤ ${TABLE_CAP}</div>`;
      return;
    }
    const t = getTable(n, ops);
    const C = t.C[n];
    const example = minimalExpr(t, n);
    let html = kv([
      ['n', esc(n)],
      ['C(n)', esc(C)],
      ['Example', esc(print(example))],
    ]);
    if (n <= REVERSE_ENUM_CAP) {
      const agg = new Aggregator({ N: n, K: C, ops }).run();
      const reps = treesFor(agg.store, n, C, 100);
      html += `<h3>Minimal representations (${reps.length}${reps.length >= 100 ? '+' : ''})</h3>`;
      html += `<ul class="reps">${reps.map((r) => `<li>${esc(print(r))}</li>`).join('')}</ul>`;
    }
    out.innerHTML = html;
    out.appendChild(renderTree(example));
    return;
  }

  // Extended reverse lookup for rationals and quadratics
  const effOps = {
    ...ops,
    div: ops.div || val.kind === 'rat' || val.kind === 'quad',
    sqrt: ops.sqrt || val.kind === 'quad',
  };
  const maxK = effOps.sqrt ? 8 : 10;
  const agg = new Aggregator({
    N: Math.max(20, Math.ceil(val.num * 2)),
    K: maxK,
    D: Math.max(effOps.sqrt ? 6 : 12, Number(val.r) * 2),
    maxRad: Math.max(20, Number(val.d)),
    ops: effOps,
  });
  while (!agg.done() && !agg.best.has(val.key)) {
    agg.step();
  }
  const C = agg.best.get(val.key);
  if (C === undefined) {
    out.innerHTML = `<div class="error">Could not reach ${esc(formatValue(val))} within cost K ≤ ${maxK}. Try Browser mode with larger K or bounds.</div>`;
    return;
  }
  const example = exampleTree(agg.store, val.key, C);
  const reps = treesFor(agg.store, val.key, C, 100);
  const kvRows = [
    ['Value', esc(formatValue(val))],
    ...(val.kind !== 'int' ? [['Decimal', esc(`≈ ${formatDec(val.num)}`)]] : []),
    ...(val.kind === 'quad'
      ? [['Quadratic field', esc(`ℚ(√${val.d}) · ${minimalPolynomial(val)}`)]]
      : []),
    ['C(v)', esc(C)],
    ['Example', esc(print(example))],
  ];
  let html = kv(kvRows);
  html += `<h3>Minimal representations (${reps.length}${reps.length >= 100 ? '+' : ''})</h3>`;
  html += `<ul class="reps">${reps.map((r) => `<li>${esc(print(r))}</li>`).join('')}</ul>`;
  out.innerHTML = html;
  out.appendChild(renderTree(example));
}

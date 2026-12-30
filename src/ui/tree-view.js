import { evaluate, evaluateExact } from '../expr/ast.js';
import { formatValue } from '../expr/value.js';

const SYM = { '+': '+', '*': '×', '/': '÷', '^': '^', '!': '!', sqrt: '√' };
const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function renderTree(ast) {
  const root = document.createElement('div');
  root.className = 'tree';
  const ul = document.createElement('ul');
  ul.appendChild(item(ast));
  root.appendChild(ul);
  return root;
}

function formatNodeVal(n) {
  const exact = evaluateExact(n);
  if (exact) return formatValue(exact);
  const v = evaluate(n);
  return Number.isFinite(v) ? Number(v.toPrecision(7)).toString() : String(v);
}

function formatDecimalLabel(n) {
  const exact = evaluateExact(n);
  if (exact && exact.kind === 'int') {
    return { dec: exact.p.toString(), exact: null };
  }
  const v = exact ? exact.num : evaluate(n);
  const dec = Number.isFinite(v) ? Number(v.toPrecision(6)).toString() : String(v);
  const ex = exact ? formatValue(exact) : null;
  return { dec, exact: ex && ex !== dec ? ex : null };
}

function item(n) {
  const li = document.createElement('li');
  if (n.type === '1') {
    li.textContent = '1';
    return li;
  }
  li.innerHTML = `<span class="op">${SYM[n.type] ?? n.type}</span> <span class="val">= ${formatNodeVal(n)}</span>`;
  const ul = document.createElement('ul');
  for (const c of n.children) ul.appendChild(item(c));
  li.appendChild(ul);
  return li;
}

// Compact tree HTML for hover tooltips: intermediate nodes are labeled with their
// canonical decimal value (e.g. 14 -> 2 * 7 -> 1 + 6 -> 2 * 3) so factorizations pop out.
export function renderCompactTreeHtml(ast) {
  if (!ast) return '';
  const walk = (n) => {
    if (n.type === '1') {
      return `<li><span class="nc-tt-leaf">1</span></li>`;
    }
    if (n.type === '+' && n.children.every((c) => c.type === '1')) {
      const count = n.children.length;
      const atoms = count <= 5 ? Array(count).fill('1').join('+') : `${count}×1`;
      return `<li><span class="nc-tt-op">+</span><span class="nc-tt-val">${count}</span><span class="nc-tt-atoms">${atoms}</span></li>`;
    }
    const { dec, exact } = formatDecimalLabel(n);
    const exactTag = exact ? `<span class="nc-tt-exact">${esc(exact)}</span>` : '';
    const kids = n.children.map(walk).join('');
    return `<li><span class="nc-tt-op">${SYM[n.type] ?? esc(n.type)}</span><span class="nc-tt-val">${esc(dec)}</span>${exactTag}<ul>${kids}</ul></li>`;
  };
  return `<div class="nc-tip-tree"><ul>${walk(ast)}</ul></div>`;
}

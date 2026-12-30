// Interactive signed-log scatter plot with pan/zoom, topmost-operator coloring,
// per-value minimal representation rings, and compact circuit-tree hover tooltips.
import { renderCompactTreeHtml } from './tree-view.js';

function themeColor(canvas, name, fallback) {
  const probe = document.createElement('span');
  probe.hidden = true;
  probe.style.color = `var(${name}, ${fallback})`;
  canvas.after(probe);
  const c = getComputedStyle(probe).color;
  probe.remove();
  return c || fallback;
}

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const SUPERSCRIPTS = {
  '-': '⁻',
  0: '⁰',
  1: '¹',
  2: '²',
  3: '³',
  4: '⁴',
  5: '⁵',
  6: '⁶',
  7: '⁷',
  8: '⁸',
  9: '⁹',
};
const toSup = (n) => String(n).replace(/./g, (c) => SUPERSCRIPTS[c] ?? c);

// Signed log10 coordinate for positive values:
//   x = 1      ->  0
//   x > 1      -> +log10(x)
//   0 < x < 1  -> -log10(1/x) = log10(x) < 0
function toLogX(val) {
  if (!Number.isFinite(val) || val <= 0) return 0;
  return Math.log10(val);
}

function niceStep(span, targetTicks = 5) {
  if (!Number.isFinite(span) || span <= 0) return 1;
  const rough = span / targetTicks;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const frac = rough / pow;
  const nice = frac <= 1.5 ? 1 : frac <= 3 ? 2 : frac <= 7 ? 5 : 10;
  return nice * pow;
}

function niceTicks(min, max, targetTicks = 5, integerOnly = false) {
  let step = niceStep(max - min, targetTicks);
  if (integerOnly) step = Math.max(1, Math.round(step));
  const start = Math.ceil(min / step - 1e-9) * step;
  const ticks = [];
  for (let v = start; v <= max + step * 1e-9 && ticks.length < 32; v += step) {
    ticks.push(Math.abs(v) < 1e-12 ? 0 : v);
  }
  return { step, ticks };
}

function formatYTick(v, step) {
  if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
  const decimals = Math.max(0, Math.min(4, -Math.floor(Math.log10(step)) + 1));
  return Number(v.toFixed(decimals)).toString();
}

// Generate clean log-scale X ticks in u = log10(x) space.
function logXTicks(uMin, uMax, plotW) {
  const span = uMax - uMin;
  const target = Math.max(4, Math.min(10, Math.floor(plotW / 85)));
  const ticks = [];
  if (span > 2.2) {
    const step = Math.max(1, Math.round(niceStep(span, target)));
    const start = Math.ceil(uMin / step - 1e-9) * step;
    for (let u = start; u <= uMax + 1e-9 && ticks.length < 30; u += step) {
      const k = Math.round(u);
      ticks.push({ u: k, label: formatPower10(k) });
    }
    return ticks;
  }
  // Zoomed in: include 1, 2, 5 (or 1, 1.5, 2, 3, 5, 7) sub-decade ticks
  const mults = span < 0.7 ? [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8] : [1, 2, 5];
  const dMin = Math.floor(uMin);
  const dMax = Math.ceil(uMax);
  for (let d = dMin; d <= dMax; d++) {
    for (const m of mults) {
      const u = d + Math.log10(m);
      if (u < uMin - 1e-9 || u > uMax + 1e-9) continue;
      const val = m * 10 ** d;
      ticks.push({ u, label: m === 1 ? formatPower10(d) : formatLogVal(val) });
    }
  }
  // If zoomed VERY tightly inside a narrow band, fall back to linear u ticks
  if (ticks.length < 3) {
    const { ticks: ut } = niceTicks(uMin, uMax, 5, false);
    return ut.map((u) => ({ u, label: formatLogVal(10 ** u) }));
  }
  return ticks;
}

function formatPower10(exp) {
  if (exp === 0) return '1';
  if (exp === 1) return '10';
  if (exp === 2) return '100';
  if (exp === 3) return '1000';
  if (exp === -1) return '0.1';
  if (exp === -2) return '0.01';
  if (exp === -3) return '0.001';
  return `10${toSup(exp)}`;
}

function formatLogVal(val) {
  if (!Number.isFinite(val)) return String(val);
  const a = Math.abs(val);
  if (a >= 1e5 || (a > 0 && a < 1e-3)) return val.toExponential(1).replace('e+', 'e');
  if (Math.abs(val - Math.round(val)) < 1e-9) return String(Math.round(val));
  return Number(val.toPrecision(3)).toString();
}

function formatDecimal(num) {
  if (!Number.isFinite(num)) return String(num);
  const a = Math.abs(num);
  if (a >= 1e7 || (a > 0 && a < 1e-4)) return num.toExponential(5).replace('e+', 'e');
  if (Math.abs(num - Math.round(num)) < 1e-12) return String(Math.round(num));
  return Number(num.toPrecision(7)).toString();
}

const KIND_LABELS = {
  int: 'Integer',
  rat: 'Rational',
  quad: 'Quadratic',
};

const LOG10_TO_3LOG3 = (3 * Math.LN10) / Math.log(3);
const LOG10_TO_3LOG2 = (3 * Math.LN10) / Math.LN2;

export function createChart(
  canvas,
  { tooltip = null, zoomLabel = null, onSelect = null, getExample = null, getTree = null } = {}
) {
  let rows = [];
  // Viewport is stored in signed-log X space (u = log10(x)) and linear cost Y space.
  let dataBounds = { uMin: -0.1, uMax: 3.1, yMin: 0, yMax: 25 };
  let view = { ...dataBounds };
  let isCustomView = false;
  let hovered = null;
  let selectedKey = null;

  // Pointer drag state
  let dragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartView = null;

  const padL = 48;
  const padR = 24;
  const padT = 82;
  const padB = 48;

  function getSize() {
    const rect = canvas.getBoundingClientRect();
    const W = Math.max(240, Math.round(rect.width) || +(canvas.dataset.w ??= canvas.width));
    const H = Math.max(180, Math.round(rect.height) || +(canvas.dataset.h ??= canvas.height));
    return { W, H, plotW: W - padL - padR, plotH: H - padT - padB };
  }

  function toScreenX(u, W) {
    return padL + ((u - view.uMin) / (view.uMax - view.uMin)) * (W - padL - padR);
  }
  function toScreenY(cost, H) {
    return H - padB - ((cost - view.yMin) / (view.yMax - view.yMin)) * (H - padT - padB);
  }
  function toDataU(px, W) {
    return view.uMin + ((px - padL) / (W - padL - padR)) * (view.uMax - view.uMin);
  }
  function toDataY(py, H) {
    return view.yMin + ((H - padB - py) / (H - padT - padB)) * (view.yMax - view.yMin);
  }

  function computeBounds(list) {
    if (!list.length) return { uMin: -0.1, uMax: 3.1, yMin: 0, yMax: 20 };
    let minU = Infinity;
    let maxU = -Infinity;
    let maxY = 1;
    for (const r of list) {
      const u = r.logX ?? toLogX(r.num ?? r.n);
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (r.cost > maxY) maxY = r.cost;
    }
    if (!Number.isFinite(minU)) minU = 0;
    if (!Number.isFinite(maxU)) maxU = 1;
    if (maxU - minU < 0.4) {
      minU -= 0.2;
      maxU += 0.2;
    }
    const padU = (maxU - minU) * 0.04;
    return {
      uMin: minU - padU,
      uMax: maxU + padU,
      yMin: 0,
      yMax: Math.max(maxY + 1, 4),
    };
  }

  function updateZoomLabel() {
    if (!zoomLabel) return;
    const baseSpan = dataBounds.uMax - dataBounds.uMin;
    const curSpan = view.uMax - view.uMin;
    const z = baseSpan > 0 && curSpan > 0 ? baseSpan / curSpan : 1;
    if (!isCustomView || Math.abs(z - 1) < 0.04) {
      zoomLabel.textContent = '';
      zoomLabel.hidden = true;
    } else {
      zoomLabel.textContent = `${z < 10 ? z.toFixed(1) : Math.round(z)}×`;
      zoomLabel.hidden = false;
    }
  }

  function clampView(v) {
    const baseSpanU = Math.max(0.5, dataBounds.uMax - dataBounds.uMin);
    const baseSpanY = Math.max(2, dataBounds.yMax - dataBounds.yMin);
    const spanU = Math.max(1e-4, Math.min(Math.max(40, baseSpanU * 3), v.uMax - v.uMin));
    const spanY = Math.max(1.0, Math.min(baseSpanY * 3, v.yMax - v.yMin));
    let uMin = v.uMin;
    let yMin = v.yMin;
    const minAllowU = dataBounds.uMin - baseSpanU * 0.6;
    const maxAllowU = dataBounds.uMax + baseSpanU * 0.6;
    if (uMin < minAllowU) uMin = minAllowU;
    if (uMin + spanU > maxAllowU) uMin = maxAllowU - spanU;
    const minAllowY = -baseSpanY * 0.2;
    const maxAllowY = dataBounds.yMax + baseSpanY * 0.6;
    if (yMin < minAllowY) yMin = minAllowY;
    if (yMin + spanY > maxAllowY) yMin = maxAllowY - spanY;
    return { uMin, uMax: uMin + spanU, yMin, yMax: yMin + spanY };
  }

  function zoomAround(factorU, factorY, anchorU, anchorY) {
    if (!rows.length) return;
    const fu = (anchorU - view.uMin) / (view.uMax - view.uMin);
    const fy = (anchorY - view.yMin) / (view.yMax - view.yMin);
    const newSpanU = (view.uMax - view.uMin) * factorU;
    const newSpanY = (view.yMax - view.yMin) * factorY;
    view = clampView({
      uMin: anchorU - fu * newSpanU,
      uMax: anchorU + (1 - fu) * newSpanU,
      yMin: anchorY - fy * newSpanY,
      yMax: anchorY + (1 - fy) * newSpanY,
    });
    isCustomView = true;
    updateZoomLabel();
    render();
  }

  function hideTooltip() {
    if (!tooltip) return;
    tooltip.hidden = true;
  }

  function showTooltip(row, screenX, screenY, W, H) {
    if (!tooltip || !row) return;
    const kind = row.kind || 'int';
    const label = row.label ?? String(row.n);
    const num = row.num ?? row.n;
    const ex = getExample ? getExample(row) : row.example;
    const treeAst = getTree ? getTree(row) : null;
    let html = `<div class="nc-tip-head">
      <span class="nc-tip-val">${esc(label)}</span>
      <span class="nc-tip-badge nc-tip-${kind}">${KIND_LABELS[kind] || kind}</span>
    </div>`;
    if (kind !== 'int' || Math.abs(num) >= 1e7) {
      html += `<div class="nc-tip-dec">≈ ${esc(formatDecimal(num))} (log₁₀ ≈ ${(row.logX ?? toLogX(num)).toFixed(3)})</div>`;
    }
    html += `<div class="nc-tip-stats"><span>C = <strong>${row.cost}</strong></span><span>#reps = <strong>${row.count}</strong></span></div>`;
    if (row.isMinimal !== false) {
      html += `<div class="nc-tip-note">○ Minimal representation for ${esc(label)} (C = ${row.cost})</div>`;
    } else {
      const extra = row.cost - (row.minCost ?? row.cost);
      html += `<div class="nc-tip-note nc-tip-note-nonmin">Non-minimal representation (minimal C = ${row.minCost}, +${extra})</div>`;
    }
    if (ex) {
      html += `<div class="nc-tip-expr">${esc(ex)}</div>`;
    }
    if (row.minPoly && kind === 'quad') {
      html += `<div class="nc-tip-poly">${esc(row.minPoly)}</div>`;
    }
    if (treeAst) {
      html += renderCompactTreeHtml(treeAst);
    }
    html += `<div class="nc-tip-hint">Click to inspect full circuit</div>`;
    tooltip.innerHTML = html;
    tooltip.hidden = false;

    const tw = tooltip.offsetWidth || 210;
    const th = tooltip.offsetHeight || 120;
    let left = screenX + 16;
    if (left + tw > W - 12) left = screenX - tw - 16;
    left = Math.max(12, Math.min(W - tw - 12, left));
    let top = screenY - Math.min(th / 2, 70);
    if (top + th > H - 12) top = H - th - 12;
    if (top < 60) top = 60;
    tooltip.style.left = `${Math.round(left)}px`;
    tooltip.style.top = `${Math.round(top)}px`;
  }

  function findNearest(px, py, W, H, maxDist = 14) {
    if (!rows.length) return null;
    if (px < padL - 6 || px > W - padR + 6 || py < padT - 6 || py > H - padB + 6) return null;
    let best = null;
    let bestD2 = maxDist * maxDist;
    for (const r of rows) {
      const u = r.logX ?? toLogX(r.num ?? r.n);
      if (u < view.uMin || u > view.uMax || r.cost < view.yMin || r.cost > view.yMax) continue;
      const sx = toScreenX(u, W);
      const sy = toScreenY(r.cost, H);
      const dx = sx - px;
      const dy = sy - py;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = { row: r, sx, sy };
      }
    }
    return best;
  }

  function render() {
    const { W, H, plotW, plotH } = getSize();
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const col = {
      text: themeColor(canvas, '--muted', '#9a96b0'),
      grid: themeColor(canvas, '--border', 'rgba(255,255,255,.12)'),
      dot: themeColor(canvas, '--accent', '#a78bfa'),
      lo: themeColor(canvas, '--accent-2', '#5eead4'),
      hi: themeColor(canvas, '--accent-3', '#f472b6'),
    };
    const opColor = {
      '*': themeColor(canvas, '--op-mul', col.dot),
      '+': themeColor(canvas, '--op-add', col.hi),
      '/': themeColor(canvas, '--op-div', col.lo),
      sqrt: themeColor(canvas, '--op-sqrt', '#4ade80'),
      '^': themeColor(canvas, '--op-pow', '#f472b6'),
      '!': themeColor(canvas, '--op-fact', '#38bdf8'),
      1: themeColor(canvas, '--op-atom', col.text),
    };
    const opLabel = {
      '*': '×',
      '+': '+',
      '/': '÷',
      sqrt: '√',
      '^': '^',
      '!': '!',
      1: '1',
    };
    const opOrder = ['*', '+', '/', 'sqrt', '^', '!', '1'];
    const rowOp = (row) => {
      if (row.topOp) return row.topOp;
      const t = getTree ? getTree(row) : null;
      return t ? t.type : '1';
    };
    const font = '11px system-ui, sans-serif';

    if (!rows.length) {
      ctx.fillStyle = col.text;
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Press Run to explore the landscape', W / 2, H / 2);
      ctx.textAlign = 'start';
      return;
    }

    const x = (u) => toScreenX(u, W);
    const y = (cost) => toScreenY(cost, H);

    // Y grid lines & ticks (cost)
    ctx.font = font;
    ctx.lineWidth = 1;
    const yTicks = niceTicks(Math.max(0, view.yMin), view.yMax, 6, true);
    for (const c of yTicks.ticks) {
      const py = y(c);
      if (py < padT - 1 || py > H - padB + 1) continue;
      ctx.strokeStyle = col.grid;
      ctx.beginPath();
      ctx.moveTo(padL, py);
      ctx.lineTo(W - padR, py);
      ctx.stroke();
      ctx.fillStyle = col.text;
      ctx.textAlign = 'right';
      ctx.fillText(formatYTick(c, yTicks.step), padL - 8, py + 4);
    }

    // Signed-log X grid lines & ticks
    const xTicks = logXTicks(view.uMin, view.uMax, plotW);
    for (const t of xTicks) {
      const px = x(t.u);
      if (px < padL - 1 || px > W - padR + 1) continue;
      ctx.strokeStyle = col.grid;
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, H - padB);
      ctx.stroke();
      ctx.fillStyle = col.text;
      ctx.textAlign = 'center';
      ctx.fillText(t.label, px, H - padB + 16);
    }
    ctx.textAlign = 'left';

    // Clip plot area for curves and points
    ctx.save();
    ctx.beginPath();
    ctx.rect(padL, padT, plotW, plotH);
    ctx.clip();

    // Subtle vertical axis line at x = 1 (u = 0) when negative log space is visible
    if (view.uMin < -0.02 && view.uMax > 0.02) {
      const px1 = x(0);
      ctx.save();
      ctx.strokeStyle = col.text;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px1, padT);
      ctx.lineTo(px1, H - padB);
      ctx.stroke();
      ctx.restore();
    }

    // Signed-log theoretical bounds:
    //   u >= 0 (x >= 1): 3*log3(x) and 3*log2(x)
    //   u <  0 (0<x<1):  1 + 3*log3(1/x) and 1 + 3*log2(1/x)
    const drawBound = (slope, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.7;
      if (view.uMax > 0) {
        const u0 = Math.max(0, view.uMin);
        const u1 = view.uMax;
        ctx.beginPath();
        ctx.moveTo(x(u0), y(slope * u0));
        ctx.lineTo(x(u1), y(slope * u1));
        ctx.stroke();
      }
      if (view.uMin < 0) {
        const u0 = view.uMin;
        const u1 = Math.min(0, view.uMax);
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(x(u0), y(1 - slope * u0));
        ctx.lineTo(x(u1), y(1 - slope * u1));
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    };
    drawBound(LOG10_TO_3LOG3, col.lo);
    drawBound(LOG10_TO_3LOG2, col.hi);

    // Count visible points and present top-level operators
    const presentOps = new Set();
    let visibleCount = 0;
    for (const row of rows) {
      presentOps.add(rowOp(row));
      const u = row.logX ?? toLogX(row.num ?? row.n);
      if (u >= view.uMin && u <= view.uMax && row.cost >= view.yMin && row.cost <= view.yMax) {
        visibleCount++;
      }
    }

    const r = visibleCount > 2000 ? 1.5 : visibleCount > 600 ? 2.1 : 2.9;
    const glow = visibleCount <= 1500;

    const drawDot = (sx, sy, kind, radius) => {
      ctx.beginPath();
      if (kind === 'quad') {
        const d = radius * 1.25;
        ctx.moveTo(sx, sy - d);
        ctx.lineTo(sx + d, sy);
        ctx.lineTo(sx, sy + d);
        ctx.lineTo(sx - d, sy);
        ctx.closePath();
      } else {
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      }
      ctx.fill();
    };

    for (const op of opOrder) {
      if (!presentOps.has(op)) continue;
      const c = opColor[op] || col.dot;
      ctx.fillStyle = c;
      if (glow) {
        ctx.shadowColor = c;
        ctx.shadowBlur = 5;
      }
      for (const passMinimal of [false, true]) {
        ctx.globalAlpha = passMinimal ? 1 : 0.45;
        for (const row of rows) {
          if (rowOp(row) !== op) continue;
          const isMin = row.isMinimal !== false;
          if (isMin !== passMinimal) continue;
          const u = row.logX ?? toLogX(row.num ?? row.n);
          if (u < view.uMin || u > view.uMax || row.cost < view.yMin || row.cost > view.yMax) continue;
          drawDot(x(u), y(row.cost), row.kind || 'int', passMinimal ? r : Math.max(1.2, r * 0.85));
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    // Circle the minimal representation point for every distinct value
    const ringRadius = r + (visibleCount > 400 ? 2.1 : 3.2);
    ctx.lineWidth = visibleCount > 400 ? 1.1 : 1.5;
    ctx.globalAlpha = visibleCount > 400 ? 0.65 : 0.95;
    for (const row of rows) {
      if (row.isMinimal === false) continue;
      const u = row.logX ?? toLogX(row.num ?? row.n);
      if (u < view.uMin || u > view.uMax || row.cost < view.yMin || row.cost > view.yMax) continue;
      ctx.strokeStyle = opColor[rowOp(row)] || col.dot;
      ctx.beginPath();
      ctx.arc(x(u), y(row.cost), ringRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Highlight selected point
    if (selectedKey !== null) {
      const sel = rows.find((row) => row.n === selectedKey && row.isMinimal !== false) || rows.find((row) => row.n === selectedKey);
      if (sel) {
        const sx = x(sel.logX ?? toLogX(sel.num ?? sel.n));
        const sy = y(sel.cost);
        ctx.strokeStyle = col.text;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(sx, sy, r + 4.8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Highlight hovered point with crosshair + halo
    if (hovered) {
      const hr = hovered.row;
      const sx = x(hr.logX ?? toLogX(hr.num ?? hr.n));
      const sy = y(hr.cost);
      const hc = opColor[rowOp(hr)] || col.dot;

      ctx.save();
      ctx.strokeStyle = col.grid;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, padT);
      ctx.lineTo(sx, H - padB);
      ctx.moveTo(padL, sy);
      ctx.lineTo(W - padR, sy);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = hc;
      ctx.shadowColor = hc;
      ctx.shadowBlur = 10;
      drawDot(sx, sy, hr.kind || 'int', Math.max(4, r + 1.8));
      ctx.shadowBlur = 0;

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(6.5, r + 4), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore(); // end clip

    // Legend: topmost operators present + minimal ring + theoretical bounds
    const legend = [];
    for (const op of opOrder) {
      if (op === '1' && presentOps.size > 1) continue;
      if (presentOps.has(op)) legend.push([opColor[op] || col.dot, opLabel[op] || op, 'dot']);
    }
    legend.push(
      [col.text, 'minimal', 'ring'],
      [col.lo, '3·log₃', 'line'],
      [col.hi, '3·log₂', 'line']
    );

    let lx = padL;
    const ly = padT - 18;
    for (const [c, label, shape] of legend) {
      if (shape === 'ring') {
        ctx.strokeStyle = c;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(lx + 4, ly, 4, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = c;
        ctx.beginPath();
        if (shape === 'dot') {
          ctx.arc(lx + 4, ly, 4, 0, Math.PI * 2);
        } else {
          ctx.roundRect ? ctx.roundRect(lx, ly - 1.5, 12, 3, 1.5) : ctx.rect(lx, ly - 1.5, 12, 3);
        }
        ctx.fill();
      }
      const offset = shape === 'line' ? 16 : 12;
      ctx.fillStyle = col.text;
      ctx.fillText(label, lx + offset, ly + 4);
      lx += offset + ctx.measureText(label).width + 11;
    }
  }

  // ---- Event Listeners ----
  canvas.style.cursor = 'grab';

  canvas.addEventListener(
    'wheel',
    (ev) => {
      if (!rows.length) return;
      ev.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const { W, H } = getSize();
      const mx = ev.clientX - rect.left;
      const my = ev.clientY - rect.top;
      const du = toDataU(mx, W);
      const dy = toDataY(my, H);
      const factor = Math.max(0.7, Math.min(1.4, Math.exp(ev.deltaY * 0.0015)));
      const fu = ev.altKey ? 1 : factor;
      const fy = ev.shiftKey ? 1 : factor;
      zoomAround(fu, fy, du, dy);
      const hit = findNearest(mx, my, W, H);
      hovered = hit;
      if (hit) showTooltip(hit.row, hit.sx, hit.sy, W, H);
      else hideTooltip();
      render();
    },
    { passive: false }
  );

  canvas.addEventListener('pointerdown', (ev) => {
    if (!rows.length || ev.button !== 0) return;
    dragging = true;
    dragMoved = false;
    dragStartX = ev.clientX;
    dragStartY = ev.clientY;
    dragStartView = { ...view };
    canvas.setPointerCapture?.(ev.pointerId);
    canvas.style.cursor = 'grabbing';
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (!rows.length) return;
    const rect = canvas.getBoundingClientRect();
    const { W, H, plotW, plotH } = getSize();
    const mx = ev.clientX - rect.left;
    const my = ev.clientY - rect.top;

    if (dragging && dragStartView) {
      const dxPx = ev.clientX - dragStartX;
      const dyPx = ev.clientY - dragStartY;
      if (Math.hypot(dxPx, dyPx) > 3) dragMoved = true;
      if (dragMoved) {
        hideTooltip();
        hovered = null;
        const spanU = dragStartView.uMax - dragStartView.uMin;
        const spanY = dragStartView.yMax - dragStartView.yMin;
        const shiftU = -(dxPx / plotW) * spanU;
        const shiftY = (dyPx / plotH) * spanY;
        view = clampView({
          uMin: dragStartView.uMin + shiftU,
          uMax: dragStartView.uMax + shiftU,
          yMin: dragStartView.yMin + shiftY,
          yMax: dragStartView.yMax + shiftY,
        });
        isCustomView = true;
        updateZoomLabel();
        render();
      }
      return;
    }

    const hit = findNearest(mx, my, W, H);
    const prevKey = hovered ? `${hovered.row.n}:${hovered.row.cost}` : null;
    const nextKey = hit ? `${hit.row.n}:${hit.row.cost}` : null;
    hovered = hit;
    canvas.style.cursor = hit ? 'pointer' : 'grab';
    if (hit) {
      showTooltip(hit.row, hit.sx, hit.sy, W, H);
    } else {
      hideTooltip();
    }
    if (prevKey !== nextKey) render();
  });

  const endDrag = (ev) => {
    if (!dragging) return;
    const wasClick = !dragMoved;
    dragging = false;
    dragStartView = null;
    canvas.releasePointerCapture?.(ev.pointerId);
    canvas.style.cursor = hovered ? 'pointer' : 'grab';
    if (wasClick) {
      const rect = canvas.getBoundingClientRect();
      const { W, H } = getSize();
      const hit = findNearest(ev.clientX - rect.left, ev.clientY - rect.top, W, H);
      if (hit) {
        selectedKey = hit.row.n;
        render();
        onSelect?.(hit.row);
      }
    }
  };

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => {
    if (!dragging && hovered) {
      hovered = null;
      hideTooltip();
      render();
    }
  });
  canvas.addEventListener('dblclick', () => {
    if (!rows.length) return;
    resetView();
  });

  function resetView() {
    isCustomView = false;
    view = { ...dataBounds };
    hovered = null;
    hideTooltip();
    updateZoomLabel();
    render();
  }

  function setData(nextRows, { reset = false } = {}) {
    rows = (nextRows || []).map((row) => ({
      ...row,
      logX: toLogX(row.num ?? row.n),
    }));
    dataBounds = computeBounds(rows);
    if (reset || !isCustomView) {
      view = { ...dataBounds };
      if (reset) {
        isCustomView = false;
        selectedKey = null;
        hovered = null;
        hideTooltip();
      }
    }
    updateZoomLabel();
    render();
  }

  return {
    setData,
    render,
    resetView,
    setSelected(key) {
      selectedKey = key;
      render();
    },
    zoomIn() {
      zoomAround(0.65, 0.65, (view.uMin + view.uMax) / 2, (view.yMin + view.yMax) / 2);
    },
    zoomOut() {
      zoomAround(1 / 0.65, 1 / 0.65, (view.uMin + view.uMax) / 2, (view.yMin + view.yMax) / 2);
    },
    getView: () => ({ ...view, isCustomView }),
  };
}

// Backwards-compatible stateless helper
export function drawChart(canvas, rows) {
  const c = createChart(canvas);
  c.setData(rows, { reset: true });
}

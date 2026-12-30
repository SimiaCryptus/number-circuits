const OP_ORDER = ['*', '+', '/', 'sqrt', '^', '!', '1'];
const OP_RANK = Object.fromEntries(OP_ORDER.map((op, i) => [op, i]));

function extractTopOps(e) {
  if (!e.derivations || !e.derivations.length) return ['1'];
  return [...new Set(e.derivations.map((d) => d[0]))].sort(
    (a, b) => (OP_RANK[a] ?? 99) - (OP_RANK[b] ?? 99)
  );
}

export function minimalTable(store) {
  const rows = [];
  for (const [n, costs] of store.byValue) {
    const c = Math.min(...costs.keys());
    const e = costs.get(c);
    const num = e.num ?? (typeof n === 'number' ? n : Number(n));
    const label = e.label ?? String(n);
    const kind = e.kind ?? 'int';
    const topOps = extractTopOps(e);
    rows.push({
      n,
      num,
      label,
      kind,
      topOp: topOps[0],
      topOps,
      minPoly: e.minPoly ?? null,
      cost: c,
      minCost: c,
      isMinimal: true,
      count: e.count,
      entry: e,
    });
  }
  return rows.sort((a, b) => a.num - b.num || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0));
}

// All (value, cost) entries in the store, flagging each value's minimal-cost representation.
export function allEntriesTable(store) {
  const rows = [];
  for (const [n, costs] of store.byValue) {
    const minC = Math.min(...costs.keys());
    for (const [c, e] of costs) {
      const num = e.num ?? (typeof n === 'number' ? n : Number(n));
      const label = e.label ?? String(n);
      const kind = e.kind ?? 'int';
      const topOps = extractTopOps(e);
      rows.push({
        n,
        num,
        label,
        kind,
        topOp: topOps[0],
        topOps,
        minPoly: e.minPoly ?? null,
        cost: c,
        minCost: minC,
        isMinimal: c === minC,
        count: e.count,
        entry: e,
      });
    }
  }
  return rows.sort(
    (a, b) => a.num - b.num || a.cost - b.cost || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0)
  );
}

export function spectrum(store, n) {
  const out = {};
  const m = store.byValue.get(n);
  if (m) for (const [c, e] of [...m].sort((a, b) => a[0] - b[0])) out[c] = e.count;
  return out;
}

export function valuesAtCost(store, k) {
  const m = store.byCost.get(k);
  if (!m) return [];
  return [...m.values()]
    .sort((a, b) => (a.num ?? a.value) - (b.num ?? b.value))
    .map((e) => e.value);
}

// Smallest/largest value with C(v) = k, within the computed range.
export function records(rows) {
  const m = new Map();
  for (const r of rows) {
    const num = r.num ?? r.n;
    const label = r.label ?? String(r.n);
    const rec = m.get(r.cost);
    if (!rec) {
      m.set(r.cost, {
        cost: r.cost,
        smallest: r.n,
        smallestNum: num,
        smallestLabel: label,
        largest: r.n,
        largestNum: num,
        largestLabel: label,
      });
    } else {
      if (num < rec.smallestNum) {
        rec.smallest = r.n;
        rec.smallestNum = num;
        rec.smallestLabel = label;
      }
      if (num > rec.largestNum) {
        rec.largest = r.n;
        rec.largestNum = num;
        rec.largestLabel = label;
      }
    }
  }
  return [...m.values()].sort((a, b) => a.cost - b.cost);
}

export function topOps(store, n) {
  const c = store.minCost(n);
  const e = store.get(n, c);
  if (!e) return [];
  if (!e.derivations.length) return ['atom'];
  return [...new Set(e.derivations.map((d) => (d[0] === 'sqrt' ? '√' : d[0])))];
}

export function toJSON(rows) {
  return JSON.stringify(
    rows.map(({ n, label, num, kind, cost, count, example }) =>
      kind && kind !== 'int'
        ? { value: label, decimal: num, kind, cost, count, example }
        : { n, cost, count, example }
    ),
    null,
    1
  );
}

export function toCSV(rows) {
  const hasExtended = rows.some((r) => r.kind && r.kind !== 'int');
  if (!hasExtended) {
    const lines = ['n,cost,count,example'];
    for (const r of rows) lines.push(`${r.n},${r.cost},${r.count},"${r.example ?? ''}"`);
    return lines.join('\n');
  }
  const lines = ['value,decimal,kind,cost,count,example'];
  for (const r of rows) {
    lines.push(`"${r.label}",${r.num},${r.kind},${r.cost},${r.count},"${r.example ?? ''}"`);
  }
  return lines.join('\n');
}

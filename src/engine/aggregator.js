import { Store } from './store.js';
import { Atom, node, factorial } from '../expr/ast.js';
import { canonicalize } from '../expr/canonical.js';
import { print } from '../expr/printer.js';
import {
  ONE,
  isOne,
  isPositive,
  addQuad,
  mulQuad,
  divQuad,
  powQuad,
  factQuad,
  sqrtQuad,
  formatValue,
  minimalPolynomial,
} from '../expr/value.js';

export function costBound(N, ops = {}) {
  if (ops.sqrt) return 7;
  if (ops.div) return 9;
  if (!Number.isFinite(N)) return 15;
  return N <= 1 ? 1 : Math.ceil(3 * Math.log2(N));
}

function parseOptionalBound(val, fallback, minVal) {
  if (val === undefined) return fallback;
  if (val === null || val === '' || val === Infinity) return Infinity;
  const n = Number(val);
  return Number.isFinite(n) && n >= minVal ? n : Infinity;
}

// Derivations:
//   [op, x, a, y, b] for binary ops ('+', '*', '/', '^')
//   ['!' | 'sqrt', x, k] for zero-cost unary ops (same cost level)
export class Aggregator {
  constructor({
    N = 1000,
    K,
    D = 12,
    maxRad = 20,
    mode = 'value',
    minimalOnly = true,
    includeIdentity = false,
    maxTrees = 2000,
    ops = {},
  } = {}) {
    this.pow = !!ops.pow;
    this.fact = !!ops.fact;
    this.div = !!ops.div;
    this.sqrt = !!ops.sqrt;
    this.extended = this.div || this.sqrt;
    const normN = parseOptionalBound(N, 1000, 1);
    const normD = parseOptionalBound(D, 12, 1);
    const normRad = parseOptionalBound(maxRad, 20, 2);
    const normK =
      K !== undefined && K !== null && K !== ''
        ? parseOptionalBound(K, Infinity, 1)
        : Number.isFinite(normN)
          ? costBound(normN, ops)
          : Infinity;
    Object.assign(this, {
      N: normN,
      K: Number.isFinite(normK) ? Math.floor(normK) : Infinity,
      D: Number.isFinite(normD) ? Math.floor(normD) : Infinity,
      maxRad: Number.isFinite(normRad) ? Math.floor(normRad) : Infinity,
      mode,
      minimalOnly,
      includeIdentity,
      maxTrees,
    });
    this.store = new Store();
    this.level = 0;
    this.sorted = new Map(); // cost -> sorted values (numbers in int mode; QuadValues in extended mode)
    this.best = new Map(); // value key -> minimal cost found
    this.treeAsts = new Map(); // "v:k" -> canonical ASTs (tree mode)
  }

  done() {
    if (this.level >= this.K) return true;
    return !this.extended && this.minimalOnly && Number.isFinite(this.N) && this.best.size >= this.N;
  }

  run(onLevel) {
    while (!this.done()) {
      const r = this.step();
      if (onLevel) onLevel(r);
    }
    return this;
  }

  dominated(v, k) {
    if (!this.minimalOnly) return false;
    const bc = this.best.get(v);
    return bc !== undefined && bc < k;
  }

  step() {
    return this.extended ? this.stepExtended() : this.stepInt();
  }

  // Fast integer-only path (100% compatible with classical Mahler-Popken integer complexity).
  stepInt() {
    const k = ++this.level;
    const N = Number.isFinite(this.N) ? this.N : Number.MAX_SAFE_INTEGER;
    const found = new Map();

    if (k === 1) {
      found.set(1, { value: 1, num: 1, label: '1', kind: 'int', cost: 1, count: 1, derivations: [] });
    } else {
      const add = (op, x, a, y, b, v) => {
        if (this.dominated(v, k)) return;
        let e = found.get(v);
        if (!e) {
          e = { value: v, num: v, label: String(v), kind: 'int', cost: k, count: 0, derivations: [] };
          found.set(v, e);
        }
        const cl = this.store.get(x, a).count,
          cr = this.store.get(y, b).count;
        e.count += op !== '^' && a === b && x === y ? (cl * (cl + 1)) / 2 : cl * cr;
        e.derivations.push([op, x, a, y, b]);
      };

      for (let a = 1; 2 * a <= k; a++) {
        const b = k - a;
        const A = this.sorted.get(a),
          B = this.sorted.get(b);
        if (!A || !B || !A.length || !B.length) continue;
        for (const x of A) {
          if (x + B[0] > N && x * B[0] > N) break;
          for (const y of B) {
            if (a === b && y < x) continue;
            if (x + y > N) break;
            add('+', x, a, y, b, x + y);
          }
          for (const y of B) {
            if (a === b && y < x) continue;
            if (x * y > N) break;
            if (!this.includeIdentity && (x === 1 || y === 1)) continue;
            add('*', x, a, y, b, x * y);
          }
        }
      }

      if (this.pow) {
        // Not commutative: try every split in both orders.
        for (let a = 1; a < k; a++) {
          const b = k - a;
          const A = this.sorted.get(a),
            B = this.sorted.get(b);
          if (!A || !B) continue;
          for (const x of A) {
            if (x === 1 && !this.includeIdentity) continue;
            for (const y of B) {
              if (y === 1 && !this.includeIdentity) continue;
              const v = x ** y;
              if (!Number.isFinite(v) || v > N) break;
              add('^', x, a, y, b, v);
            }
          }
        }
      }
    }

    if (this.fact) this.applyFactorialInt(found, k);

    const entries = [...found.values()].sort((p, q) => p.value - q.value);
    if (this.mode === 'tree') for (const e of entries) this.buildTrees(e);
    for (const e of entries) {
      this.store.add(e);
      if (!this.best.has(e.value)) this.best.set(e.value, k);
    }
    this.sorted.set(
      k,
      entries.map((e) => e.value)
    );
    return { level: k, K: this.K, newValues: entries.length, totalValues: this.best.size, entries };
  }

  // Exact rational & quadratic path using QuadValue from src/expr/value.js.
  stepExtended() {
    const k = ++this.level;
    const hasN = Number.isFinite(this.N);
    const N = this.N;
    const maxD = Number.isFinite(this.D) ? BigInt(this.D) : null;
    const maxRad = Number.isFinite(this.maxRad) ? BigInt(this.maxRad) : null;
    const maxCoeff = hasN && Number.isFinite(this.D) ? BigInt(Math.max(100, Math.ceil(N * this.D * 4))) : null;
    const found = new Map(); // key -> Entry
    const foundVals = new Map(); // key -> QuadValue

    const inBounds = (v) => {
      if (!v) return false;
      if (!this.sqrt && v.kind === 'quad') return false;
      if (!Number.isFinite(v.num) || v.num <= 0) return false;
      if (hasN && v.num > N) return false;
      if (!isPositive(v)) return false;
      if (maxD !== null && v.r > maxD) return false;
      if (maxRad !== null && v.d > maxRad) return false;
      if (maxCoeff !== null) {
        const ap = v.p < 0n ? -v.p : v.p;
        const aq = v.q < 0n ? -v.q : v.q;
        if (ap > maxCoeff || aq > maxCoeff) return false;
      }
      return true;
    };

    const ensureEntry = (v) => {
      let e = found.get(v.key);
      if (!e) {
        e = {
          value: v.key,
          num: v.num,
          label: formatValue(v),
          kind: v.kind,
          minPoly: minimalPolynomial(v),
          cost: k,
          count: 0,
          derivations: [],
        };
        found.set(v.key, e);
        foundVals.set(v.key, v);
      }
      return e;
    };

    if (k === 1) {
      const e = ensureEntry(ONE);
      e.count = 1;
    } else {
      const add = (op, x, a, y, b, v) => {
        if (!inBounds(v) || this.dominated(v.key, k)) return;
        const e = ensureEntry(v);
        const cl = this.store.get(x.key, a).count;
        const cr = this.store.get(y.key, b).count;
        const comm = op === '+' || op === '*';
        e.count += comm && a === b && x.key === y.key ? (cl * (cl + 1)) / 2 : cl * cr;
        e.derivations.push([op, x.key, a, y.key, b]);
      };

      // Commutative ops: '+' and '*'
      for (let a = 1; 2 * a <= k; a++) {
        const b = k - a;
        const A = this.sorted.get(a);
        const B = this.sorted.get(b);
        if (!A || !B || !A.length || !B.length) continue;
        for (let i = 0; i < A.length; i++) {
          const x = A[i];
          const jStart = a === b ? i : 0;
          for (let j = jStart; j < B.length; j++) {
            const y = B[j];
            if (!hasN || x.num + y.num <= N + 1e-9) {
              add('+', x, a, y, b, addQuad(x, y));
            }
            if (!this.includeIdentity && (isOne(x) || isOne(y))) continue;
            if (!hasN || x.num * y.num <= N + 1e-9) {
              add('*', x, a, y, b, mulQuad(x, y));
            }
          }
        }
      }

      // Non-commutative ops: '/' and '^'
      if (this.div || this.pow) {
        for (let a = 1; a < k; a++) {
          const b = k - a;
          const A = this.sorted.get(a);
          const B = this.sorted.get(b);
          if (!A || !B || !A.length || !B.length) continue;
          for (let i = 0; i < A.length; i++) {
            const x = A[i];
            for (let j = 0; j < B.length; j++) {
              const y = B[j];
              if (this.div) {
                if (this.includeIdentity || !isOne(y)) {
                  if (!hasN || x.num / y.num <= N + 1e-9) {
                    add('/', x, a, y, b, divQuad(x, y));
                  }
                }
              }
              if (this.pow) {
                if (this.includeIdentity || (!isOne(x) && !isOne(y))) {
                  if (y.kind === 'int' || (this.sqrt && y.kind === 'rat' && y.r === 2n)) {
                    const approx = x.num ** y.num;
                    if (Number.isFinite(approx) && approx > 0 && (!hasN || approx <= N + 1e-9)) {
                      add('^', x, a, y, b, powQuad(x, y));
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    // Close level k under zero-cost unary ops ('!' and 'sqrt')
    if (this.fact || this.sqrt) {
      const queue = [...foundVals.keys()];
      const appliedFact = new Set();
      const appliedSqrt = new Set();
      for (let qi = 0; qi < queue.length; qi++) {
        const key = queue[qi];
        const x = foundVals.get(key);
        const srcEntry = found.get(key);
        if (this.fact && x.kind === 'int' && x.p >= 3n && !appliedFact.has(key)) {
          appliedFact.add(key);
          const v = factQuad(x);
          if (inBounds(v) && !this.dominated(v.key, k)) {
            const isNew = !found.has(v.key);
            const e = ensureEntry(v);
            e.count += srcEntry.count;
            e.derivations.push(['!', key, k]);
            if (isNew) queue.push(v.key);
          }
        }
        if (this.sqrt && !isOne(x) && !appliedSqrt.has(key)) {
          appliedSqrt.add(key);
          const v = sqrtQuad(x);
          if (v && v.key !== key && inBounds(v) && !this.dominated(v.key, k)) {
            const isNew = !found.has(v.key);
            const e = ensureEntry(v);
            e.count += srcEntry.count;
            e.derivations.push(['sqrt', key, k]);
            if (isNew) queue.push(v.key);
          }
        }
      }
    }

    const entries = [...found.values()].sort(
      (p, q) => p.num - q.num || (p.value < q.value ? -1 : p.value > q.value ? 1 : 0)
    );
    if (this.mode === 'tree') for (const e of entries) this.buildTrees(e);
    for (const e of entries) {
      this.store.add(e);
      if (!this.best.has(e.value)) this.best.set(e.value, k);
    }
    this.sorted.set(
      k,
      entries.map((e) => foundVals.get(e.value))
    );
    return { level: k, K: this.K, newValues: entries.length, totalValues: this.best.size, entries };
  }

  // Factorial keeps the cost, so close the level under '!' in increasing value order
  // (x! > x for x >= 3, so each source is complete before it is used).
  applyFactorialInt(found, k) {
    const limitN = Number.isFinite(this.N) ? this.N : Number.MAX_SAFE_INTEGER;
    const queue = [...found.keys()].sort((p, q) => p - q);
    for (let i = 0; i < queue.length; i++) {
      const x = queue[i];
      if (x < 3) continue; // 1! = 1 and 2! = 2 would be self-loops
      const v = factorial(x);
      if (!Number.isFinite(v) || v > limitN || this.dominated(v, k)) continue;
      let e = found.get(v);
      if (!e) {
        e = { value: v, num: v, label: String(v), kind: 'int', cost: k, count: 0, derivations: [] };
        found.set(v, e);
        let j = queue.length;
        while (j > i + 1 && queue[j - 1] > v) j--;
        queue.splice(j, 0, v);
      }
      e.count += found.get(x).count;
      e.derivations.push(['!', x, k]);
    }
  }

  buildTrees(e) {
    const map = new Map();
    const put = (t) => {
      const s = print(t);
      if (!map.has(s)) map.set(s, t);
      return map.size >= this.maxTrees;
    };
    if (e.derivations.length === 0) {
      map.set('1', Atom());
    } else {
      outer: for (const d of e.derivations) {
        if (d[0] === '!' || d[0] === 'sqrt') {
          for (const t of this.treeAsts.get(`${d[1]}:${d[2]}`) || []) {
            if (put(canonicalize(node(d[0], [t])))) {
              e.truncated = true;
              break outer;
            }
          }
          continue;
        }
        const [op, x, a, y, b] = d;
        const L = this.treeAsts.get(`${x}:${a}`) || [];
        const R = this.treeAsts.get(`${y}:${b}`) || [];
        const same = (op === '+' || op === '*') && x === y && a === b;
        for (let i = 0; i < L.length; i++) {
          for (let j = same ? i : 0; j < R.length; j++) {
            if (put(canonicalize(node(op, [L[i], R[j]])))) {
              e.truncated = true;
              break outer;
            }
          }
        }
      }
    }
    this.treeAsts.set(`${e.value}:${e.cost}`, [...map.values()]);
    e.trees = [...map.keys()];
    e.count = e.trees.length;
  }
}

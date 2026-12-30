// Exact arithmetic for integers (Z), rationals (Q), and real quadratic irrationals Q(sqrt(d)).
// Every value has canonical form (p + q * sqrt(d)) / r where:
//   p, q, d, r are BigInts
//   r >= 1n
//   d >= 1n is squarefree; if q === 0n then d === 1n
//   gcd(|p|, |q|, r) === 1n

function absBig(n) {
  return n < 0n ? -n : n;
}

export function gcdBig(a, b) {
  a = absBig(a);
  b = absBig(b);
  while (b !== 0n) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

// Integer square root: floor(sqrt(n)) for n >= 0n.
export function isqrtBig(n) {
  if (n < 0n) return -1n;
  if (n < 2n) return n;
  // Use floating-point estimate when safe, then Newton-Raphson.
  let x = n <= 9007199254740991n ? BigInt(Math.floor(Math.sqrt(Number(n)))) : 1n << (BigInt(n.toString(2).length + 1) >> 1n);
  if (x === 0n) x = 1n;
  while (true) {
    const nx = (x + n / x) >> 1n;
    if (nx >= x) break;
    x = nx;
  }
  while ((x + 1n) * (x + 1n) <= n) x++;
  while (x * x > n) x--;
  return x;
}

// Factor n >= 1n as s^2 * sf where sf is squarefree.
// Fast path for small numbers (which covers almost all circuit searches).
const SF_CACHE_MAX = 4096;
const sfRoot = new Int32Array(SF_CACHE_MAX + 1);
const sfFree = new Int32Array(SF_CACHE_MAX + 1);
(function initSquareFreeCache() {
  for (let i = 1; i <= SF_CACHE_MAX; i++) {
    sfRoot[i] = 1;
    sfFree[i] = i;
  }
  for (let s = 2; s * s <= SF_CACHE_MAX; s++) {
    const sq = s * s;
    for (let m = sq; m <= SF_CACHE_MAX; m += sq) {
      sfRoot[m] = s;
      sfFree[m] = m / sq;
    }
  }
})();

export function squareFreeDecomp(n) {
  if (n <= 1n) return [1n, n];
  if (n <= BigInt(SF_CACHE_MAX)) {
    const idx = Number(n);
    return [BigInt(sfRoot[idx]), BigInt(sfFree[idx])];
  }
  let s = 1n;
  let rem = n;
  // Pull out factors of 2
  while ((rem & 3n) === 0n) {
    rem >>= 2n;
    s <<= 1n;
  }
  // Trial division by odd primes up to min(sqrt(rem), 10000)
  for (let f = 3n; f * f <= rem && f <= 10000n; f += 2n) {
    const sq = f * f;
    while (rem % sq === 0n) {
      rem /= sq;
      s *= f;
    }
  }
  // Check if remaining part itself is a perfect square
  if (rem > 1n) {
    const rt = isqrtBig(rem);
    if (rt * rt === rem) {
      s *= rt;
      rem = 1n;
    }
  }
  return [s, rem];
}

export function makeQuad(p, q = 0n, d = 1n, r = 1n) {
  p = BigInt(p);
  q = BigInt(q);
  d = BigInt(d);
  r = BigInt(r);
  if (r === 0n) return null;
  if (r < 0n) {
    p = -p;
    q = -q;
    r = -r;
  }
  if (q === 0n || d === 0n) {
    q = 0n;
    d = 1n;
  } else {
    if (d < 0n) return null; // non-real
    const [s, sf] = squareFreeDecomp(d);
    q *= s;
    d = sf;
    if (d === 1n) {
      p += q;
      q = 0n;
    }
  }
  const g = gcdBig(gcdBig(p, q), r);
  if (g > 1n) {
    p /= g;
    q /= g;
    r /= g;
  }
  const kind = q !== 0n ? 'quad' : r === 1n ? 'int' : 'rat';
  const num =
    kind === 'int'
      ? Number(p)
      : kind === 'rat'
        ? Number(p) / Number(r)
        : (Number(p) + Number(q) * Math.sqrt(Number(d))) / Number(r);
  const key =
    kind === 'int'
      ? p.toString()
      : kind === 'rat'
        ? `${p}/${r}`
        : `${p},${q},${d},${r}`;
  return { p, q, d, r, kind, num, key };
}

export const ZERO = makeQuad(0n);
export const ONE = makeQuad(1n);

export function isZero(v) {
  return v.p === 0n && v.q === 0n;
}

export function isOne(v) {
  return v.p === 1n && v.q === 0n && v.r === 1n;
}

export function isPositive(v) {
  if (v.q === 0n) return v.p > 0n;
  if (v.p >= 0n && v.q > 0n) return true;
  if (v.p <= 0n && v.q < 0n) return false;
  const p2 = v.p * v.p;
  const q2d = v.q * v.q * v.d;
  return v.p > 0n ? p2 > q2d : q2d > p2;
}

export function negQuad(v) {
  return makeQuad(-v.p, -v.q, v.d, v.r);
}

export function addQuad(a, b) {
  if (a.q === 0n) {
    return makeQuad(a.p * b.r + b.p * a.r, b.q * a.r, b.d, a.r * b.r);
  }
  if (b.q === 0n) {
    return makeQuad(a.p * b.r + b.p * a.r, a.q * b.r, a.d, a.r * b.r);
  }
  if (a.d === b.d) {
    return makeQuad(a.p * b.r + b.p * a.r, a.q * b.r + b.q * a.r, a.d, a.r * b.r);
  }
  return null; // degree 4 (distinct radicands)
}

export function subQuad(a, b) {
  return addQuad(a, { p: -b.p, q: -b.q, d: b.d, r: b.r });
}

export function mulQuad(a, b) {
  if (a.q === 0n) {
    return makeQuad(a.p * b.p, a.p * b.q, b.d, a.r * b.r);
  }
  if (b.q === 0n) {
    return makeQuad(b.p * a.p, b.p * a.q, a.d, a.r * b.r);
  }
  if (a.d === b.d) {
    return makeQuad(
      a.p * b.p + a.q * b.q * a.d,
      a.p * b.q + a.q * b.p,
      a.d,
      a.r * b.r
    );
  }
  // Product of two pure surds: (q1*sqrt(d1)/r1) * (q2*sqrt(d2)/r2) = q1*q2*sqrt(d1*d2)/(r1*r2)
  if (a.p === 0n && b.p === 0n) {
    return makeQuad(0n, a.q * b.q, a.d * b.d, a.r * b.r);
  }
  return null; // degree 4
}

export function invQuad(b) {
  if (isZero(b)) return null;
  if (b.q === 0n) {
    return makeQuad(b.r, 0n, 1n, b.p);
  }
  const denom = b.p * b.p - b.q * b.q * b.d;
  if (denom === 0n) return null;
  return makeQuad(b.r * b.p, -b.r * b.q, b.d, denom);
}

export function divQuad(a, b) {
  const inv = invQuad(b);
  return inv ? mulQuad(a, inv) : null;
}

export function sqrtQuad(a) {
  if (isZero(a)) return ZERO;
  if (!isPositive(a)) return null;
  if (a.q === 0n) {
    // sqrt(p / r) = sqrt(p * r) / r
    return makeQuad(0n, 1n, a.p * a.r, a.r);
  }
  // Quadratic denesting: sqrt((p + q*sqrt(d)) / r)
  // Norm N = p^2 - q^2 * d must be a non-negative perfect square s^2, and p > 0.
  if (a.p <= 0n) return null;
  const norm = a.p * a.p - a.q * a.q * a.d;
  if (norm < 0n) return null;
  const s = isqrtBig(norm);
  if (s * s !== norm) return null;
  const A = 2n * a.r * (a.p + s);
  const B = 2n * a.r * (a.p - s);
  const rA = isqrtBig(A);
  const signQ = a.q > 0n ? 1n : -1n;
  if (rA * rA === A) {
    // sqrt(A) = rA (rational), sqrt(B) = v * sqrt(d)
    const [v, sf] = squareFreeDecomp(B);
    if (sf === 1n) return makeQuad(rA + signQ * v, 0n, 1n, 2n * a.r);
    return makeQuad(rA, signQ * v, sf, 2n * a.r);
  }
  const rB = isqrtBig(B);
  if (rB * rB === B) {
    // sqrt(B) = rB (rational), sqrt(A) = v * sqrt(d)
    const [v, sf] = squareFreeDecomp(A);
    if (sf === 1n) return makeQuad(v + signQ * rB, 0n, 1n, 2n * a.r);
    return makeQuad(signQ * rB, v, sf, 2n * a.r);
  }
  return null;
}

export function powQuad(base, exp) {
  if (exp.kind === 'int') {
    let e = exp.p;
    if (e === 0n) return ONE;
    if (isOne(base)) return ONE;
    if (isZero(base)) return e > 0n ? ZERO : null;
    let b = base;
    if (e < 0n) {
      b = invQuad(base);
      if (!b) return null;
      e = -e;
    }
    if (e > 64n) return null; // avoid huge BigInt blowup
    let acc = ONE;
    while (e > 0n) {
      if ((e & 1n) === 1n) {
        acc = mulQuad(acc, b);
        if (!acc) return null;
      }
      e >>= 1n;
      if (e > 0n) {
        b = mulQuad(b, b);
        if (!b) return null;
      }
    }
    return acc;
  }
  // Half-integer exponents (e.g. x^(1/2) = sqrt(x), x^(3/2) = x*sqrt(x))
  if (exp.kind === 'rat' && exp.r === 2n) {
    const s = sqrtQuad(base);
    if (!s) return null;
    return powQuad(s, makeQuad(exp.p));
  }
  return null;
}

export function factQuad(a) {
  if (a.kind !== 'int' || a.p < 0n || a.p > 20n) return null;
  let r = 1n;
  for (let i = 2n; i <= a.p; i++) r *= i;
  return makeQuad(r);
}

export function equalsQuad(a, b) {
  return a && b && a.key === b.key;
}

// Human-readable exact formatting, e.g. "6", "3/2", "√2", "(1 + √5)/2", "√2/2"
export function formatValue(v) {
  if (typeof v === 'number') return String(v);
  if (!v) return '—';
  if (v.kind === 'int') return v.p.toString();
  if (v.kind === 'rat') return `${v.p}/${v.r}`;
  const absQ = absBig(v.q);
  const radStr = absQ === 1n ? `√${v.d}` : `${absQ}√${v.d}`;
  let numStr;
  if (v.p === 0n) {
    numStr = v.q < 0n ? `-${radStr}` : radStr;
  } else {
    numStr = v.q > 0n ? `${v.p} + ${radStr}` : `${v.p} - ${radStr}`;
  }
  if (v.r === 1n) return numStr;
  return v.p === 0n ? `${numStr}/${v.r}` : `(${numStr})/${v.r}`;
}

// Minimal polynomial string for quadratics (and linear for rationals).
export function minimalPolynomial(v) {
  if (!v || typeof v === 'number' || v.kind === 'int') return null;
  if (v.kind === 'rat') {
    const sign = v.p >= 0n ? '−' : '+';
    return `${v.r}x ${sign} ${absBig(v.p)} = 0`;
  }
  // (r*x - p)^2 = q^2 * d  =>  r^2 x^2 - 2pr x + (p^2 - q^2 d) = 0
  let A = v.r * v.r;
  let B = -2n * v.p * v.r;
  let C = v.p * v.p - v.q * v.q * v.d;
  const g = gcdBig(gcdBig(A, B), C);
  A /= g;
  B /= g;
  C /= g;
  const parts = [];
  parts.push(A === 1n ? 'x²' : `${A}x²`);
  if (B !== 0n) {
    const sign = B > 0n ? '+' : '−';
    const absB = absBig(B);
    parts.push(`${sign} ${absB === 1n ? 'x' : `${absB}x`}`);
  }
  if (C !== 0n) {
    const sign = C > 0n ? '+' : '−';
    parts.push(`${sign} ${absBig(C)}`);
  }
  return `${parts.join(' ')} = 0`;
}

// Parse a user-supplied target number (integer, rational, or quadratic) for reverse lookup.
// Supports: "12", "3/2", "sqrt(2)", "√2", "1 + √5", "(1 + sqrt(5))/2", "phi", "φ", "2*√3 - 1"
export function parseValue(src) {
  const text = String(src ?? '').trim();
  if (!text) throw new Error('Empty value');
  let i = 0;
  const skip = () => {
    while (i < text.length && /\s/.test(text[i])) i++;
  };
  const peek = () => {
    skip();
    return text[i];
  };

  function expr() {
    let left = term();
    while (true) {
      const ch = peek();
      if (ch === '+' || ch === '-' || ch === '−') {
        i++;
        const right = term();
        left = ch === '+' ? addQuad(left, right) : subQuad(left, right);
        if (!left) throw new Error('Value is not a quadratic number (mixed distinct square roots)');
      } else break;
    }
    return left;
  }

  function term() {
    let left = unary();
    while (true) {
      const ch = peek();
      if (ch === '*' || ch === '×' || ch === '/' || ch === '÷') {
        i++;
        const right = unary();
        left = ch === '*' || ch === '×' ? mulQuad(left, right) : divQuad(left, right);
        if (!left) throw new Error('Division by zero or non-quadratic product');
      } else if (ch === '√' || text.slice(i, i + 4).toLowerCase() === 'sqrt') {
        // Implicit multiplication like 2√3 or 2sqrt(3)
        const right = unary();
        left = mulQuad(left, right);
        if (!left) throw new Error('Non-quadratic product');
      } else break;
    }
    return left;
  }

  function unary() {
    const ch = peek();
    if (ch === '+') {
      i++;
      return unary();
    }
    if (ch === '-' || ch === '−') {
      i++;
      return negQuad(unary());
    }
    if (ch === '√') {
      i++;
      const inner = unary();
      const res = sqrtQuad(inner);
      if (!res) throw new Error('Square root is not a real quadratic number');
      return res;
    }
    return primary();
  }

  function primary() {
    skip();
    const rest = text.slice(i);
    const sqrtMatch = rest.match(/^sqrt\b/i);
    if (sqrtMatch) {
      i += sqrtMatch[0].length;
      if (peek() !== '(') throw new Error("Expected '(' after sqrt");
      i++;
      const inner = expr();
      if (peek() !== ')') throw new Error("Expected ')'");
      i++;
      const res = sqrtQuad(inner);
      if (!res) throw new Error('Square root is not a real quadratic number');
      return res;
    }
    const phiMatch = rest.match(/^(phi|φ)\b/i);
    if (phiMatch) {
      i += phiMatch[0].length;
      return makeQuad(1n, 1n, 5n, 2n);
    }
    if (text[i] === '(') {
      i++;
      const e = expr();
      if (peek() !== ')') throw new Error("Expected ')'");
      i++;
      return e;
    }
    const numMatch = rest.match(/^\d+/);
    if (numMatch) {
      i += numMatch[0].length;
      return makeQuad(BigInt(numMatch[0]));
    }
    throw new Error(`Unexpected '${text[i] ?? 'end of input'}'`);
  }

  const val = expr();
  if (peek() !== undefined) {
    throw new Error(`Unexpected '${text[i]}'`);
  }
  return val;
}

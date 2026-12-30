import { ONE, addQuad, mulQuad, divQuad, powQuad, factQuad, sqrtQuad } from './value.js';

// Nodes: { type: '1' }
//      | { type: '+' | '*', children: Node[] }  (binary from parser, n-ary after canonicalization)
//      | { type: '/' | '^', children: [left, right] }
//      | { type: '!' | 'sqrt', children: [operand] }
export const Atom = () => ({ type: '1' });
export const Add = (...children) => ({ type: '+', children });
export const Mul = (...children) => ({ type: '*', children });
export const Div = (a, b) => ({ type: '/', children: [a, b] });
export const Pow = (base, exp) => ({ type: '^', children: [base, exp] });
export const Fact = (x) => ({ type: '!', children: [x] });
export const Sqrt = (x) => ({ type: 'sqrt', children: [x] });
export const node = (op, children) => ({ type: op, children });

export const ALL_OPS = { pow: true, fact: true, div: true, sqrt: true };

export function factorial(n) {
  if (!Number.isInteger(n) || n < 0) return NaN;
  let r = 1;
  for (let i = 2; i <= n; i++) {
    r *= i;
    if (!Number.isFinite(r)) return Infinity;
  }
  return r;
}

export function evaluate(n) {
  switch (n.type) {
    case '1':
      return 1;
    case '!':
      return factorial(evaluate(n.children[0]));
    case 'sqrt':
      return Math.sqrt(evaluate(n.children[0]));
    case '/':
      return evaluate(n.children[0]) / evaluate(n.children[1]);
    case '^':
      return evaluate(n.children[0]) ** evaluate(n.children[1]);
  }
  let acc = n.type === '+' ? 0 : 1;
  for (const c of n.children) acc = n.type === '+' ? acc + evaluate(c) : acc * evaluate(c);
  return acc;
}

// Exact evaluation in Q(sqrt(d)). Returns null if result leaves degree <= 2 or is undefined.
export function evaluateExact(n) {
  switch (n.type) {
    case '1':
      return ONE;
    case '!': {
      const x = evaluateExact(n.children[0]);
      return x ? factQuad(x) : null;
    }
    case 'sqrt': {
      const x = evaluateExact(n.children[0]);
      return x ? sqrtQuad(x) : null;
    }
    case '/': {
      const l = evaluateExact(n.children[0]);
      const r = evaluateExact(n.children[1]);
      return l && r ? divQuad(l, r) : null;
    }
    case '^': {
      const b = evaluateExact(n.children[0]);
      const e = evaluateExact(n.children[1]);
      return b && e ? powQuad(b, e) : null;
    }
    case '+': {
      let acc = null;
      for (const c of n.children) {
        const v = evaluateExact(c);
        if (!v) return null;
        acc = acc ? addQuad(acc, v) : v;
        if (!acc) return null;
      }
      return acc;
    }
    case '*': {
      let acc = null;
      for (const c of n.children) {
        const v = evaluateExact(c);
        if (!v) return null;
        acc = acc ? mulQuad(acc, v) : v;
        if (!acc) return null;
      }
      return acc;
    }
  }
  return null;
}

export function cost(n) {
  if (n.type === '1') return 1;
  let s = 0;
  for (const c of n.children) s += cost(c);
  return s;
}

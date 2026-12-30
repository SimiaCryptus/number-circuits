import { Atom, Add, Mul, Div, Pow, Fact, Sqrt, ALL_OPS } from './ast.js';

export class ParseError extends Error {
  constructor(message, pos) {
    super(message);
    this.pos = pos;
  }
}

// expr    := term ('+' term)*
// term    := power (('*' | '/') power)*
// power   := postfix ('^' power)?        (right-associative)
// postfix := factor '!'*
// factor  := '1' | '(' expr ')' | '√' factor | 'sqrt' '(' expr ')'
export function parse(src, ops = ALL_OPS) {
  let i = 0;
  const skip = () => {
    while (i < src.length && /\s/.test(src[i])) i++;
  };
  const peek = () => {
    skip();
    return src[i];
  };

  function expr() {
    let left = term();
    while (peek() === '+') {
      i++;
      left = Add(left, term());
    }
    return left;
  }
  function term() {
    let left = power();
    while (true) {
      const ch = peek();
      if (ch === '*') {
        i++;
        left = Mul(left, power());
      } else if (ch === '/') {
        if (!ops.div) throw new ParseError(`'/' (division) is not enabled`, i);
        i++;
        left = Div(left, power());
      } else break;
    }
    return left;
  }
  function power() {
    const base = postfix();
    if (peek() === '^') {
      if (!ops.pow) throw new ParseError(`'^' (exponent) is not enabled`, i);
      i++;
      return Pow(base, power());
    }
    return base;
  }
  function postfix() {
    let e = factor();
    while (peek() === '!') {
      if (!ops.fact) throw new ParseError(`'!' (factorial) is not enabled`, i);
      i++;
      e = Fact(e);
    }
    return e;
  }
  function factor() {
    const ch = peek();
    if (ch === '1') {
      i++;
      return Atom();
    }
    if (ch === '√') {
      if (!ops.sqrt) throw new ParseError(`'√' (square root) is not enabled`, i);
      i++;
      return Sqrt(factor());
    }
    if (src.slice(i, i + 4).toLowerCase() === 'sqrt' && !/[a-z0-9_]/i.test(src[i + 4] ?? '')) {
      if (!ops.sqrt) throw new ParseError(`'sqrt' (square root) is not enabled`, i);
      i += 4;
      if (peek() !== '(') throw new ParseError(`Expected '(' after sqrt`, i);
      i++;
      const e = expr();
      if (peek() !== ')') throw new ParseError(`Expected ')'`, i);
      i++;
      return Sqrt(e);
    }
    if (ch === '(') {
      i++;
      const e = expr();
      if (peek() !== ')') throw new ParseError(`Expected ')'`, i);
      i++;
      return e;
    }
    if (ch === undefined) throw new ParseError('Unexpected end of input', i);
    throw new ParseError(`Unexpected '${ch}'`, i);
  }

  const result = expr();
  if (peek() !== undefined) {
    const ch = src[i];
    const hint = ch === '1' ? ' (digit concatenation is not allowed)' : '';
    throw new ParseError(`Unexpected '${ch}'${hint}`, i);
  }
  return result;
}

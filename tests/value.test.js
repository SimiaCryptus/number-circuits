import { test, eq, ok } from './harness.js';
import {
  makeQuad,
  addQuad,
  mulQuad,
  divQuad,
  sqrtQuad,
  powQuad,
  formatValue,
  minimalPolynomial,
  parseValue,
} from '../src/expr/value.js';

test('rational reduction and formatting', () => {
  const v = makeQuad(6n, 0n, 1n, 4n);
  eq(v.kind, 'rat');
  eq(formatValue(v), '3/2');
  eq(v.num, 1.5);
});

test('quadratic normalization extracts square factors', () => {
  const v = makeQuad(0n, 1n, 8n, 2n); // sqrt(8)/2 = sqrt(2)
  eq(v.kind, 'quad');
  eq(formatValue(v), '√2');
  eq(minimalPolynomial(v), 'x² − 2 = 0');
});

test('quadratic rationalization via division', () => {
  const one = makeQuad(1n);
  const onePlusSqrt2 = makeQuad(1n, 1n, 2n, 1n);
  const inv = divQuad(one, onePlusSqrt2);
  eq(formatValue(inv), '-1 + √2');
  eq(minimalPolynomial(inv), 'x² + 2x − 1 = 0');
});

test('golden ratio arithmetic and minimal polynomial', () => {
  const phi = makeQuad(1n, 1n, 5n, 2n);
  eq(formatValue(phi), '(1 + √5)/2');
  eq(minimalPolynomial(phi), 'x² − x − 1 = 0');
  const phiSq = mulQuad(phi, phi);
  const phiPlusOne = addQuad(phi, makeQuad(1n));
  eq(phiSq.key, phiPlusOne.key);
});

test('sqrt of rational and quadratic denesting', () => {
  const half = makeQuad(1n, 0n, 1n, 2n);
  eq(formatValue(sqrtQuad(half)), '√2/2');
  const fourNinths = makeQuad(4n, 0n, 1n, 9n);
  eq(formatValue(sqrtQuad(fourNinths)), '2/3');
  // sqrt(3 + 2*sqrt(2)) = 1 + sqrt(2)
  const nested = makeQuad(3n, 2n, 2n, 1n);
  eq(formatValue(sqrtQuad(nested)), '1 + √2');
  // sqrt(3 - 2*sqrt(2)) = -1 + sqrt(2)
  const nestedMinus = makeQuad(3n, -2n, 2n, 1n);
  eq(formatValue(sqrtQuad(nestedMinus)), '-1 + √2');
});

test('powQuad with integer and half-integer exponents', () => {
  const sqrt2 = makeQuad(0n, 1n, 2n, 1n);
  eq(formatValue(powQuad(sqrt2, makeQuad(2n))), '2');
  const two = makeQuad(2n);
  const half = makeQuad(1n, 0n, 1n, 2n);
  eq(formatValue(powQuad(two, half)), '√2');
});

test('parseValue handles integers, rationals, quadratics, and phi', () => {
  eq(formatValue(parseValue('12')), '12');
  eq(formatValue(parseValue('6/4')), '3/2');
  eq(formatValue(parseValue('sqrt(2)')), '√2');
  eq(formatValue(parseValue('√2')), '√2');
  eq(formatValue(parseValue('(1 + sqrt(5)) / 2')), '(1 + √5)/2');
  eq(formatValue(parseValue('phi')), '(1 + √5)/2');
  eq(formatValue(parseValue('√2 - 1')), '-1 + √2');
  ok(parseValue('1/(1+√2)').key === parseValue('√2 - 1').key);
});

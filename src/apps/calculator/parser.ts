/**
 * A small, safe arithmetic parser (no `eval`), with exact decimals.
 *
 *   expression := term (("+" | "-") term)*
 *   term       := unary (("*" | "/") unary | implicit product)*
 *   unary      := ("+" | "-") unary | power
 *   power      := primary ("^" unary)?          right associative
 *   primary    := NUMBER | "(" expression ")"
 *
 * Implicit multiplication works where it is unambiguous: 2(3), (1+2)(3) and (2)3.
 */
import { Decimal } from 'decimal.js';

/** The Python version's decimal context: 34 digits, round half even. */
const Exact = Decimal.clone({
  precision: 34,
  rounding: Decimal.ROUND_HALF_EVEN,
  maxE: 999_999,
  minE: -999_999,
});

const ALIASES: Record<string, string> = {
  '×': '*',
  x: '*',
  X: '*',
  '÷': '/',
  '−': '-',
  '–': '-',
  ',': '.',
};
const MAX_EXPONENT = 10_000;
/** Significant digits shown in results. */
const MAX_DIGITS = 12;

/** A message for the user: bad syntax, division by zero and so on. */
export class CalcError extends Error {
  override name = 'CalcError';
}

interface Token {
  kind: 'num' | 'op' | '(' | ')';
  text: string;
}

const plain = (char: string) => ALIASES[char] ?? char;
const isDigit = (char: string | undefined) => char !== undefined && char >= '0' && char <= '9';

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const char = plain(source[i]!);
    if (/\s/.test(char)) i += 1;
    else if (isDigit(char) || char === '.') {
      let text = '';
      while (i < source.length && (isDigit(source[i]) || plain(source[i]!) === '.')) {
        text += plain(source[i]!);
        i += 1;
      }
      if (text === '.' || text.indexOf('.') !== text.lastIndexOf('.')) {
        throw new CalcError(`Invalid number '${text}'`);
      }
      // An exponent suffix, as formatNumber writes it.
      if (source[i] === 'e' || source[i] === 'E') {
        let j = i + 1;
        const sign = ['+', '-'].includes(plain(source[j] ?? '')) ? plain(source[j++]!) : '';
        let digits = '';
        while (isDigit(source[j])) digits += source[j++];
        if (!digits) throw new CalcError('Invalid number');
        text += `e${sign}${digits}`;
        i = j;
      }
      tokens.push({ kind: 'num', text });
    } else if ('+-*/^'.includes(char)) {
      tokens.push({ kind: 'op', text: char });
      i += 1;
    } else if (char === '(' || char === ')') {
      tokens.push({ kind: char, text: char });
      i += 1;
    } else throw new CalcError(`Unexpected '${source[i]}'`);
  }
  return tokens;
}

function finite(value: Decimal): Decimal {
  if (!value.isFinite()) throw new CalcError('Number too large');
  return value;
}

function power(base: Decimal, exponent: Decimal): Decimal {
  if (exponent.abs().greaterThan(MAX_EXPONENT)) throw new CalcError('Number too large');
  if (base.isZero() && exponent.isZero()) throw new CalcError('Not a real number');
  if (base.isZero() && exponent.isNegative()) throw new CalcError("Can't divide by zero");
  const result = base.pow(exponent);
  if (result.isNaN()) throw new CalcError('Not a real number');
  return finite(result);
}

export function evaluate(source: string): Decimal {
  const tokens = tokenize(source);
  let at = 0;

  const peek = () => tokens[at];
  const take = () => {
    const token = tokens[at++];
    if (!token) throw new CalcError('Incomplete expression');
    return token;
  };
  const isOp = (...ops: string[]) => peek()?.kind === 'op' && ops.includes(peek()!.text);

  function expression(): Decimal {
    let value = term();
    while (isOp('+', '-')) {
      const op = take().text;
      value = finite(op === '+' ? value.plus(term()) : value.minus(term()));
    }
    return value;
  }

  /** A value directly followed by "(", or ")" followed by a number. */
  function implicitProduct(): boolean {
    const next = peek();
    const previous = tokens[at - 1]?.kind;
    if (!next || (previous !== 'num' && previous !== ')')) return false;
    return next.kind === '(' || (next.kind === 'num' && previous === ')');
  }

  function term(): Decimal {
    let value = unary();
    for (;;) {
      if (isOp('*', '/')) {
        const op = take().text;
        const right = unary();
        if (op === '/' && right.isZero()) throw new CalcError("Can't divide by zero");
        value = finite(op === '*' ? value.times(right) : value.dividedBy(right));
      } else if (implicitProduct()) value = finite(value.times(unary()));
      else return value;
    }
  }

  function unary(): Decimal {
    if (isOp('+', '-')) {
      const op = take().text;
      const value = unary();
      return op === '-' ? value.negated() : value;
    }
    const base = primary();
    if (!isOp('^')) return base;
    take();
    return power(base, unary()); // right associative: 2^3^2 = 2^9
  }

  function primary(): Decimal {
    const token = take();
    if (token.kind === 'num') return finite(new Exact(token.text));
    if (token.kind === '(') {
      const value = expression();
      if (peek()?.kind !== ')') throw new CalcError("Missing ')'");
      take();
      return value;
    }
    throw new CalcError(`Unexpected '${token.text}'`);
  }

  if (!tokens.length) throw new CalcError('Empty expression');
  const value = expression();
  const rest = peek();
  if (rest) {
    throw new CalcError(rest.kind === ')' ? "Unmatched ')'" : `Unexpected '${rest.text}'`);
  }
  return value;
}

/** At most 12 significant digits; scientific notation for very large or small values. */
export function formatNumber(value: Decimal): string {
  if (value.isZero()) return '0'; // never "-0"
  const rounded = value.toSignificantDigits(MAX_DIGITS, Decimal.ROUND_HALF_EVEN);
  return rounded.e > -7 && rounded.e < MAX_DIGITS ? rounded.toFixed() : rounded.toExponential();
}

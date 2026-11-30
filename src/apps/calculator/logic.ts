/** What each key does to the expression, the result and the history. */
import { CalcError, evaluate, formatNumber } from './parser';

const DIGITS = '0123456789';
const OPERATORS: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷', '^': '^' };
const MAX_LENGTH = 64;
const HISTORY_SIZE = 8;

/** The model key for a typed character or keyboard key name. */
export function keyFor(typed: string): string | undefined {
  if (typed.length === 1 && `${DIGITS}.+-*/^()=`.includes(typed)) return typed;
  const named: Record<string, string> = {
    ',': '.',
    x: '*',
    X: '*',
    c: 'clear',
    C: 'clear',
    Enter: '=',
    Backspace: 'back',
    Delete: 'clear',
  };
  return Object.hasOwn(named, typed) ? named[typed] : undefined;
}

export interface Entry {
  expression: string;
  result: string;
}

/**
 * Keys are digits, ".", + - * / ^, "(", ")", "=", "back" and "clear". The expression is
 * kept with display symbols (× ÷ −), which the parser reads directly.
 */
export class Calculator {
  expression = '';
  error: string | null = null;
  justEvaluated = false;
  /** Newest first. */
  history: Entry[] = [];

  /** The live result, if the expression is complete and valid. */
  get preview(): string | null {
    if (!this.expression || this.justEvaluated) return null;
    try {
      return formatNumber(evaluate(this.expression));
    } catch (error) {
      if (error instanceof CalcError) return null;
      throw error;
    }
  }

  press(key: string): void {
    if (key === 'clear') {
      [this.expression, this.error, this.justEvaluated] = ['', null, false];
      return;
    }
    if (this.error !== null) {
      // Any key after an error starts over; backspace only dismisses it.
      this.error = null;
      if (key === 'back') return;
      this.expression = '';
    }
    if (key === 'back') {
      this.expression = this.justEvaluated ? '' : this.expression.slice(0, -1);
      this.justEvaluated = false;
    } else if (key === '=') this.#evaluate();
    else if (key === '.' || key === '(' || (key.length === 1 && DIGITS.includes(key))) {
      if (this.justEvaluated) this.expression = ''; // a number after "=" starts fresh
      this.#append(key === '.' && !/[\d.]$/.test(this.expression) ? '0.' : key);
    } else if (Object.hasOwn(OPERATORS, key)) this.#appendOperator(OPERATORS[key]!);
    else if (key === ')') this.#append(key);
  }

  #append(text: string): void {
    this.justEvaluated = false;
    const number = /[\d.]*$/.exec(this.expression)![0];
    if (text === '.' && number.includes('.')) return;
    if (this.expression.length + text.length <= MAX_LENGTH) this.expression += text;
  }

  #appendOperator(symbol: string): void {
    this.justEvaluated = false;
    const last = this.expression.slice(-1);
    const negative = symbol === '−' && last !== '−';
    // Replace the previous operator instead of stacking them ("5+×" → "5×").
    if (last && '+−×÷^'.includes(last) && !negative) {
      this.expression = this.expression.slice(0, -1);
    }
    this.#append(symbol);
  }

  #evaluate(): void {
    if (!this.expression || this.justEvaluated) return;
    // Forgive unclosed parentheses: "2*(3+4" → "2*(3+4)".
    const open = this.expression.split('(').length - this.expression.split(')').length;
    const expression = this.expression + ')'.repeat(Math.max(0, open));
    try {
      const result = formatNumber(evaluate(expression));
      this.history = [{ expression, result }, ...this.history].slice(0, HISTORY_SIZE);
      this.expression = result.replace(/-/g, '−');
      this.justEvaluated = true;
    } catch (error) {
      if (!(error instanceof CalcError)) throw error;
      this.error = error.message;
    }
  }
}

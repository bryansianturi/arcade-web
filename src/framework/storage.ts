/**
 * Versioned JSON documents in localStorage, each stored as `arcade-web:<name>`.
 * Blocked, full or corrupt storage never throws: saves then last for this visit only.
 */
export const PREFIX = 'arcade-web:';

export interface Doc<T> {
  /** Raise this when the stored shape changes, and teach `parse` the older ones. */
  version: number;
  fallback: () => T;
  /** Turns data saved by `version` or older into T; undefined if it is unusable. */
  parse: (data: unknown, version: number) => T | undefined;
}

export type Backend = Pick<Storage, 'getItem' | 'setItem'>;

/** `unavailable`: blocked or full. `newer`: a newer build saved the document. */
export type Problem = 'unavailable' | 'newer';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function envelope(text: string | null): { v: number; data: unknown } | undefined {
  if (text === null) return undefined;
  try {
    const value: unknown = JSON.parse(text);
    if (isRecord(value) && Number.isInteger(value.v) && 'data' in value) {
      return { v: value.v as number, data: value.data };
    }
  } catch {
    // Reported by the caller.
  }
  return undefined;
}

export class Store {
  #backend: Backend | null = null;
  /** Saves that could not be written; they win over what is stored. */
  #memory = new Map<string, string>();
  #reported = new Set<Problem>();
  #onProblem: (problem: Problem) => void;
  persistent = true;

  constructor(getBackend: () => Backend, onProblem: (problem: Problem) => void = () => {}) {
    this.#onProblem = onProblem;
    try {
      // Merely touching window.localStorage throws when site data is blocked.
      const backend = getBackend();
      backend.getItem(PREFIX);
      this.#backend = backend;
    } catch (error) {
      this.#unavailable(error);
    }
  }

  read<T>(name: string, doc: Doc<T>): T {
    const text = this.#memory.get(PREFIX + name) ?? this.#get(PREFIX + name);
    if (text === null) return doc.fallback();
    const saved = envelope(text);
    if (saved && saved.v <= doc.version) {
      try {
        const value = doc.parse(saved.data, saved.v);
        if (value !== undefined) return value;
      } catch (error) {
        console.warn(error);
      }
    }
    console.warn(`Ignoring the saved "${name}": unreadable or from a newer version`);
    return doc.fallback();
  }

  write<T>(name: string, doc: Doc<T>, data: T): void {
    const key = PREFIX + name;
    const text = JSON.stringify({ v: doc.version, data });
    // An old tab must not destroy what a newer build saved.
    if ((envelope(this.#get(key))?.v ?? 0) > doc.version) {
      this.#memory.set(key, text);
      this.#report('newer');
      return;
    }
    try {
      if (!this.#backend) throw new Error('No storage');
      this.#backend.setItem(key, text);
      this.#memory.delete(key);
      this.persistent = true;
    } catch (error) {
      this.#memory.set(key, text);
      this.#unavailable(error);
    }
  }

  #get(key: string): string | null {
    try {
      return this.#backend?.getItem(key) ?? null;
    } catch (error) {
      this.#unavailable(error);
      return null;
    }
  }

  #unavailable(error: unknown): void {
    this.persistent = false;
    if (!this.#reported.has('unavailable')) console.warn('Storage is unavailable:', error);
    this.#report('unavailable');
  }

  #report(problem: Problem): void {
    if (this.#reported.has(problem)) return;
    this.#reported.add(problem);
    this.#onProblem(problem);
  }
}

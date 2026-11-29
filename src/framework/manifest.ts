import { isRecord } from './storage';

export interface Achievement {
  id: string;
  name: string;
  description: string;
  /** Description stays secret until unlocked. */
  hidden?: boolean;
}

export interface ScoreRules {
  order: 'higher' | 'lower';
  format: 'points' | 'time' | 'ms';
  /** Per-variant bests, easiest first. */
  variants?: string[];
}

export interface Manifest {
  /** Matches the folder name. A save key: never rename it. */
  id: string;
  name: string;
  description: string;
  category: 'game' | 'tool';
  /** Only for the cartridge cover and the play area. */
  accent: `#${string}`;
  /** Listed on the shelf but not rebuilt for the web yet; has no App.svelte. */
  unfinished?: boolean;
  /** Takes typed text: printable keys then produce no actions. */
  textInput?: boolean;
  scores?: ScoreRules;
  achievements?: Achievement[];
}

export const defineManifest = (manifest: Manifest): Manifest => manifest;

const ID = /^[a-z0-9][a-z0-9_]*$/;

/** Every problem with a manifest; empty when it is valid. */
export function validateManifest(value: unknown, folder: string): string[] {
  if (!isRecord(value)) return ['the manifest must be an object'];
  const problems: string[] = [];
  const text = (source: Record<string, unknown>, key: string, where = '') => {
    const found = source[key];
    if (typeof found === 'string' && found.trim()) return found;
    problems.push(`'${where}${key}' must be a non-empty string`);
    return '';
  };

  const id = text(value, 'id');
  if (id && !ID.test(id)) {
    problems.push("'id' may only contain lowercase letters, digits and underscores");
  }
  if (id && id !== folder.replace(/^_/, '')) problems.push(`'${id}' does not match the folder`);
  text(value, 'name');
  text(value, 'description');
  if (value.category !== 'game' && value.category !== 'tool') {
    problems.push(`'category' must be "game" or "tool"`);
  }
  if (value.unfinished !== undefined && typeof value.unfinished !== 'boolean') {
    problems.push("'unfinished' must be true or false");
  }
  const accent = text(value, 'accent');
  if (accent && !/^#[0-9a-f]{6}$/i.test(accent)) problems.push("'accent' must be a hex color");

  const { scores, achievements = [] } = value;
  if (scores !== undefined) {
    const rules = isRecord(scores) ? scores : {};
    if (!['higher', 'lower'].includes(rules.order as string)) {
      problems.push(`'scores.order' must be "higher" or "lower"`);
    }
    if (!['points', 'time', 'ms'].includes(rules.format as string)) {
      problems.push(`'scores.format' must be "points", "time" or "ms"`);
    }
    const variants = rules.variants ?? [];
    if (!Array.isArray(variants) || !variants.every((v) => typeof v === 'string' && ID.test(v))) {
      problems.push("'scores.variants' must be a list of lowercase ids");
    } else if (new Set(variants).size !== variants.length) {
      problems.push("'scores.variants' contains duplicates");
    }
  }

  const list: unknown[] = Array.isArray(achievements) ? achievements : [];
  if (!Array.isArray(achievements)) problems.push("'achievements' must be a list");
  const seen = new Set<string>();
  list.forEach((entry, i) => {
    const where = `achievements[${i}].`;
    const item = isRecord(entry) ? entry : {};
    const key = text(item, 'id', where);
    if (key && !ID.test(key)) problems.push(`'${where}id' may only contain a-z, 0-9 and _`);
    if (seen.has(key)) problems.push(`duplicate achievement id '${key}'`);
    seen.add(key);
    text(item, 'name', where);
    text(item, 'description', where);
  });
  // The template is exempt, like in the Python version.
  if (
    value.category === 'game' &&
    !folder.startsWith('_') &&
    (list.length < 2 || list.length > 4)
  ) {
    problems.push('a game needs 2 to 4 achievements');
  }
  return problems;
}

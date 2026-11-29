/** Every folder in src/apps/ with a manifest is an app. Adding one touches nothing else. */
import { buildRegistry } from './registry';

export const registry = buildRegistry(
  import.meta.glob('../apps/*/manifest.ts', { eager: true, import: 'default' }),
  import.meta.glob('../apps/*/App.svelte', { import: 'default' }),
  import.meta.glob('../apps/*/Cover.svelte', { eager: true, import: 'default' }),
);

for (const problem of registry.problems) console.warn(`Skipped app: ${problem}`);

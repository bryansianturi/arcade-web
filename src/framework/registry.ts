import type { Component } from 'svelte';
import type { AppComponent } from './app';
import { validateManifest, type Manifest } from './manifest';

export interface AppEntry {
  manifest: Manifest;
  /** In an underscore folder: reachable by URL but not listed. */
  hidden: boolean;
  /** The cartridge label art. */
  cover: Component;
  /** Fetches the app's code, only when it is opened. Absent while unfinished. */
  load?: () => Promise<AppComponent>;
}

export interface Registry {
  /** Apps for the launcher, sorted by name. */
  listed: AppEntry[];
  find(id: string): AppEntry | undefined;
  /** Apps that were skipped, and why. A test keeps this empty. */
  problems: string[];
}

/** The maps are keyed by file path, as `import.meta.glob` returns them. */
export function buildRegistry(
  manifests: Record<string, unknown>,
  components: Record<string, () => Promise<unknown>>,
  covers: Record<string, unknown>,
): Registry {
  const apps = new Map<string, AppEntry>();
  const problems: string[] = [];
  for (const [path, value] of Object.entries(manifests)) {
    const folder = path.split('/').at(-2) ?? '';
    const found = validateManifest(value, folder);
    const beside = (file: string) => path.replace(/manifest\.ts$/, file);
    const load = components[beside('App.svelte')];
    const cover = covers[beside('Cover.svelte')];
    const manifest = value as Manifest;
    if (!load && !manifest?.unfinished) found.push('no App.svelte');
    if (!cover) found.push('no Cover.svelte');
    if (found.length === 0 && apps.has(manifest.id)) {
      found.push(`id '${manifest.id}' is used twice`);
    }
    if (found.length > 0) {
      problems.push(...found.map((problem) => `${folder}: ${problem}`));
      continue;
    }
    apps.set(manifest.id, {
      manifest,
      hidden: folder.startsWith('_'),
      cover: cover as AppEntry['cover'],
      load: manifest.unfinished ? undefined : (load as AppEntry['load']),
    });
  }
  return {
    listed: [...apps.values()]
      .filter((entry) => !entry.hidden)
      .sort((a, b) => a.manifest.name.localeCompare(b.manifest.name, 'en')),
    find: (id) => apps.get(id),
    problems,
  };
}

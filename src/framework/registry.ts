import type { AppComponent } from './app';
import { validateManifest, type Manifest } from './manifest';

export interface AppEntry {
  manifest: Manifest;
  /** In an underscore folder: reachable by URL but not listed. */
  hidden: boolean;
  /** Fetches the app's code, only when it is opened. */
  load: () => Promise<AppComponent>;
}

export interface Registry {
  /** Apps for the launcher, sorted by name. */
  listed: AppEntry[];
  find(id: string): AppEntry | undefined;
  /** Apps that were skipped, and why. A test keeps this empty. */
  problems: string[];
}

/** Both maps are keyed by file path, as `import.meta.glob` returns them. */
export function buildRegistry(
  manifests: Record<string, unknown>,
  components: Record<string, () => Promise<unknown>>,
): Registry {
  const apps = new Map<string, AppEntry>();
  const problems: string[] = [];
  for (const [path, value] of Object.entries(manifests)) {
    const folder = path.split('/').at(-2) ?? '';
    const found = validateManifest(value, folder);
    const load = components[path.replace(/manifest\.ts$/, 'App.svelte')];
    if (!load) found.push('no App.svelte');
    const manifest = value as Manifest;
    if (found.length === 0 && apps.has(manifest.id))
      found.push(`id '${manifest.id}' is used twice`);
    if (found.length > 0 || !load) {
      problems.push(...found.map((problem) => `${folder}: ${problem}`));
      continue;
    }
    apps.set(manifest.id, {
      manifest,
      hidden: folder.startsWith('_'),
      load: load as AppEntry['load'],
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

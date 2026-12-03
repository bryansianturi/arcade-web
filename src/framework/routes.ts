export type Route =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'controls' }
  | { name: 'scores' }
  | { name: 'achievements' }
  | { name: 'stats' }
  | { name: 'app'; id: string }
  | { name: 'not-found' };

export function parseRoute(hash: string): Route {
  if (hash === '' || hash === '#' || hash === '#/') return { name: 'home' };
  if (hash === '#/settings') return { name: 'settings' };
  if (hash === '#/controls') return { name: 'controls' };
  if (hash === '#/scores') return { name: 'scores' };
  if (hash === '#/achievements') return { name: 'achievements' };
  if (hash === '#/stats') return { name: 'stats' };
  const id = /^#\/app\/([a-z0-9_]+)$/.exec(hash)?.[1];
  return id ? { name: 'app', id } : { name: 'not-found' };
}

export const appHref = (id: string): string => `#/app/${id}`;

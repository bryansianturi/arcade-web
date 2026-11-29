/** Hash routing: works on GitHub Pages without server rules, and Back just works. */
import { parseRoute } from './routes';

// Optional so that tests can import this outside a browser.
let route = $state(parseRoute(globalThis.location?.hash ?? ''));

export const router = {
  get route() {
    return route;
  },
};

/** Each history entry remembers the address it was opened from (null: from outside). */
export function startRouter(): void {
  if (history.state === null) history.replaceState({ from: null }, '');
  window.addEventListener('hashchange', (event) => {
    if (history.state === null) {
      const at = event.oldURL.indexOf('#');
      history.replaceState({ from: at < 0 ? '#/' : event.oldURL.slice(at) }, '');
    }
    route = parseRoute(location.hash);
  });
}

/** Go back if the launcher is the previous page; otherwise replace, never leaving the site. */
export function goHome(): void {
  const from = (history.state as { from?: string | null } | null)?.from;
  if (typeof from === 'string' && parseRoute(from).name === 'home') history.back();
  else location.replace('#/');
}

/** Hash routing: works on GitHub Pages without server rules, and Back just works. */
import { parseRoute, type Route } from './routes';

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

/** Go back if `parent` is the previous page; otherwise replace, never leaving the site. */
function goUp(parent: Route['name'], href: string): void {
  const from = (history.state as { from?: string | null } | null)?.from;
  if (typeof from === 'string' && parseRoute(from).name === parent) history.back();
  else location.replace(href);
}

export const goHome = () => goUp('home', '#/');
export const goSettings = () => goUp('settings', '#/settings');

/** Switch between sibling screens without adding to the history, so Back leaves them all. */
export function replaceRoute(hash: string): void {
  history.replaceState(history.state, '', hash);
  route = parseRoute(hash);
}

/** Connects the keyboard, gamepads and on-screen buttons to the active screen. */
import { clickFocused, moveFocus } from './focus';
import { GamepadReader } from './gamepad';
import { usesKeyNatively, type Action, type ActionEvent } from './input';
import { goHome, router } from './router.svelte';
import { input } from './services.svelte';

export interface ActionHandler {
  /** True when the event was used. */
  handle(event: ActionEvent): boolean;
  textMode?(): boolean;
}

let active: ActionHandler | null = null;

export function setActionHandler(handler: ActionHandler): () => void {
  active = handler;
  return () => {
    if (active === handler) active = null;
  };
}

/** Plain screens: pause goes back, and a gamepad can walk through the controls. */
function onScreen({ action, pressed, repeat, source }: ActionEvent): boolean {
  if (!pressed || repeat) return false;
  if (action === 'pause') {
    if (router.route.name === 'home') return false;
    goHome();
    return true;
  }
  if (source === 'keyboard') return false; // the browser already handles it
  if (action === 'action') clickFocused();
  else moveFocus(document, action === 'up' || action === 'left' ? -1 : 1);
  return true;
}

function dispatch(events: ActionEvent[]): boolean {
  let used = false;
  for (const event of events) {
    used = (active ? active.handle(event) : onScreen(event)) || used;
  }
  return used;
}

export function touch(action: Action, pressed: boolean): void {
  const id = `touch:${action}`;
  dispatch(pressed ? input.press(action, id, 'touch') : input.release(id));
}

export function startControls(): void {
  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    const element = event.target instanceof HTMLElement ? event.target : null;
    if (
      element &&
      usesKeyNatively(
        {
          tag: element.tagName,
          type: (element as HTMLInputElement).type,
          editable: element.isContentEditable,
        },
        event.code,
      )
    ) {
      return;
    }
    // preventDefault keeps used keys from also scrolling the page or closing a dialog.
    if (dispatch(input.keyDown(event, active?.textMode?.() ?? false))) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    // macOS sends no keyup for keys released while Cmd is down: let go of everything.
    dispatch(event.key === 'Meta' ? input.releaseAll() : input.keyUp(event.code));
  });
  window.addEventListener('blur', () => void dispatch(input.releaseAll()));

  const gamepads = new GamepadReader(input);
  let polling = false;
  const poll = () => {
    const pads = navigator.getGamepads();
    polling = pads.some(Boolean);
    // Scheduled first, so an app that throws on an event doesn't end the polling.
    if (polling) requestAnimationFrame(poll);
    dispatch(gamepads.poll(pads));
  };
  window.addEventListener('gamepadconnected', () => {
    if (!polling) poll();
  });
}

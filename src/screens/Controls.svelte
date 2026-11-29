<!-- Rebind the shared actions: pick a slot, then press the key. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { setActionHandler } from '../framework/controls';
  import { DIRECTIONS, clickFocused, moveSpatial } from '../framework/focus';
  import { ACTIONS, SLOTS, keyLabel, type Action, type ActionEvent } from '../framework/input';
  import { goSettings } from '../framework/router.svelte';
  import { input, saveBindings } from '../framework/services.svelte';
  import Button from '../framework/ui/Button.svelte';
  import ScreenHeader from './ScreenHeader.svelte';

  const NAMES: Record<Action, string> = {
    up: 'Up',
    down: 'Down',
    left: 'Left',
    right: 'Right',
    action: 'Action / confirm',
    pause: 'Pause / back',
  };
  const SLOT_NAMES = ['Primary', 'Alternative'];

  let bindings = $state.raw(input.bindings);
  let capturing = $state<{ action: Action; slot: number }>();
  let message = $state('');
  let pads = $state<string[]>([]);
  let root: HTMLElement;
  /** The key just captured: its release must not click the focused button. */
  let swallow: string | undefined;

  function change(edit: () => void, done: string) {
    try {
      edit();
      message = done;
      saveBindings();
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    bindings = input.bindings;
  }

  function capture(action: Action, slot: number) {
    capturing = { action, slot };
    message = 'Press a key. Esc cancels, Backspace clears.';
  }

  function cancel() {
    capturing = undefined;
    message = '';
  }

  // Runs before the app-wide listener, so the captured key does nothing else.
  function keydown(event: KeyboardEvent) {
    if (!capturing) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    const { action, slot } = capturing;
    const { code } = event;
    swallow = code;
    capturing = undefined;
    if (code === 'Escape') cancel();
    else if (code === 'Backspace' || code === 'Delete') {
      change(() => input.clear(action, slot), `Cleared a key for ${NAMES[action]}`);
    } else {
      change(() => input.bind(action, slot, code), `${keyLabel(code)} → ${NAMES[action]}`);
    }
  }

  function keyup(event: KeyboardEvent) {
    if (event.code !== swallow) return;
    swallow = undefined;
    event.preventDefault();
    event.stopPropagation();
  }

  function handle({ action, pressed, repeat, source }: ActionEvent): boolean {
    if (!pressed) return false;
    if (action === 'pause') {
      if (repeat) return true;
      if (capturing) cancel();
      else goSettings();
    } else if (capturing) {
      return true;
    } else if (action === 'action') {
      if (source === 'keyboard') return false;
      clickFocused();
    } else {
      const [dx, dy] = DIRECTIONS[action];
      moveSpatial(root, dx, dy);
    }
    return true;
  }

  function findPads() {
    pads = navigator.getGamepads().flatMap((pad) => (pad ? [pad.id] : []));
  }

  onMount(() => {
    findPads();
    return setActionHandler({ handle });
  });
</script>

<svelte:window
  onkeydowncapture={keydown}
  onkeyupcapture={keyup}
  onpointerdowncapture={(event) => {
    // Clicking anywhere else gives up on the capture.
    if (capturing && !(event.target as Element).closest('[data-capturing]')) cancel();
  }}
  ongamepadconnected={findPads}
  ongamepaddisconnected={findPads}
/>

<div bind:this={root}>
  <ScreenHeader title="Controls" onback={goSettings} />

  <div class="panel">
    <table>
      <thead>
        <tr>
          <th scope="col">Action</th>
          {#each SLOT_NAMES as name (name)}<th scope="col">{name}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each ACTIONS as action (action)}
          <tr>
            <th scope="row">{NAMES[action]}</th>
            {#each { length: SLOTS }, slot (slot)}
              {@const code = bindings[action][slot]}
              {@const waiting = capturing?.action === action && capturing.slot === slot}
              <td>
                <Button
                  variant={waiting ? 'primary' : 'secondary'}
                  aria-label="{NAMES[action]}, {SLOT_NAMES[slot]!.toLowerCase()} key: {waiting
                    ? 'press a key'
                    : code
                      ? keyLabel(code)
                      : 'none'}"
                  data-capturing={waiting || undefined}
                  onclick={() => capture(action, slot)}
                >
                  {waiting ? 'Press a key…' : code ? keyLabel(code) : '—'}
                </Button>
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>

    <p class="message" role="status">{message}</p>

    <Button
      onclick={() => {
        capturing = undefined;
        change(() => input.reset(), 'Default controls restored');
      }}
    >
      Reset to defaults
    </Button>

    <p>
      Gamepad: {pads.length ? pads.join(', ') : 'none connected'}. D-pad or left stick moves, A
      confirms, B or Start pauses.
    </p>
    <p>Tab, Ctrl, Alt, the system key, F5, F11 and F12 are reserved.</p>
  </div>
</div>

<style>
  .panel {
    display: grid;
    justify-items: start;
    gap: var(--space-sm);
    max-width: 520px;
    margin-inline: auto;
  }

  table {
    width: 100%;
    table-layout: fixed;
    border-collapse: collapse;
  }

  th,
  td {
    padding: var(--space-xs) var(--space-xs) var(--space-xs) 0;
    text-align: left;
  }

  tbody tr {
    border-top: 1px solid var(--border);
  }

  thead th {
    color: var(--text-muted);
    font-size: var(--text-size-caption);
    font-weight: 600;
  }

  tbody th {
    font-size: var(--text-size-label);
    font-weight: 600;
  }

  td :global(.button) {
    width: 100%;
    padding-inline: var(--space-xs);
  }

  p {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-size-caption);
  }

  .message {
    min-height: 1.5em;
    color: var(--text);
    font-weight: 600;
  }
</style>

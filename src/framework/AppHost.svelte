<!-- Runs one app: pause menu, restart, auto-pause and crash isolation. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import type { AppComponent, AppContext } from './app';
  import AppInstance from './AppInstance.svelte';
  import { setActionHandler } from './controls';
  import { clickFocused, moveFocus } from './focus';
  import type { ActionEvent } from './input';
  import { createPlayTimer } from './stats';
  import type { AppEntry } from './registry';
  import { goHome } from './router.svelte';
  import NotReady from './NotReady.svelte';
  import {
    addPlayTime,
    bestReplay,
    bestScore,
    dailyFor,
    display,
    endPlay,
    input,
    keepReplay,
    recordPlay,
    store,
    submitScore,
    unlockAchievement,
  } from './services.svelte';
  import Button from './ui/Button.svelte';
  import Dialog from './ui/Dialog.svelte';

  let { entry }: { entry: AppEntry } = $props();

  let App = $state.raw<AppComponent>();
  let paused = $state(false);
  let crash = $state<string>();
  let instance = $state(0);
  let visible = $state(!document.hidden);
  /** A play session was started, so there is one to end. */
  let started = false;

  // Play time counts while the app runs: not paused, crashed or in a hidden tab.
  const timer = createPlayTimer(
    () => performance.now(),
    (seconds) => addPlayTime(entry.manifest.id, seconds),
  );
  $effect(() => timer.setActive(App !== undefined && !paused && crash === undefined && visible));

  // One context per mounted instance, so a restart starts with no old handlers.
  const mounted = $derived.by(() => {
    void instance;
    const handlers: { action?: (event: ActionEvent) => boolean; restart?: () => void } = {};
    const key = () => `apps/${entry.manifest.id}`;
    const context: AppContext = {
      get manifest() {
        return entry.manifest;
      },
      get paused() {
        return paused;
      },
      pause,
      exit: goHome,
      onAction: (handler) => (handlers.action = handler),
      onRestart: (handler) => (handlers.restart = handler),
      held: (action) => input.held(action),
      keyLabel: (action) => input.label(action),
      get dark() {
        return display.dark;
      },
      get motion() {
        return display.motion;
      },
      submitScore: (score, variant) => submitScore(entry.manifest, score, variant),
      bestScore: (variant) => bestScore(entry.manifest.id, variant),
      unlock: (id) => unlockAchievement(entry.manifest, id),
      bestReplay: (variant) => bestReplay(entry.manifest.id, variant),
      offerReplay: (replay) => keepReplay(entry.manifest, replay),
      get daily() {
        return dailyFor(entry.manifest.id);
      },
      load: (doc) => store.read(key(), doc),
      save: (doc, data) => store.write(key(), doc, data),
    };
    return { context, handlers };
  });

  const running = () => App !== undefined && crash === undefined;

  function fail(error: unknown) {
    if (crash !== undefined) return;
    console.error(`${entry.manifest.id} crashed:`, error);
    crash = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    paused = false;
    input.releaseAll();
  }

  function pause() {
    if (!running() || paused) return;
    paused = true;
    // The app must hear that held controls were let go.
    for (const event of input.releaseAll()) mounted.handlers.action?.(event);
  }

  function resume() {
    paused = false;
  }

  function restart() {
    paused = false;
    if (mounted.handlers.restart) mounted.handlers.restart();
    else instance += 1;
  }

  function handle(event: ActionEvent): boolean {
    const { action, pressed, repeat, source } = event;
    const dialog = paused || crash !== undefined ? document.querySelector('dialog[open]') : null;
    if (dialog) {
      if (!pressed) return false;
      if (action === 'pause') {
        if (!repeat) (crash === undefined ? resume : goHome)();
      } else if (action === 'action') {
        if (source !== 'keyboard' && !repeat) clickFocused();
      } else {
        moveFocus(dialog, action === 'up' || action === 'left' ? -1 : 1);
      }
      return true;
    }
    // An open help panel closes with Esc by itself; don't also pause.
    if (action === 'pause' && source === 'keyboard' && document.querySelector(':popover-open')) {
      return false;
    }
    if (running() && mounted.handlers.action?.(event)) return true;
    if (action === 'pause' && pressed && !repeat) {
      if (running()) pause();
      else goHome();
      return true;
    }
    return false;
  }

  function autoPause() {
    if (entry.manifest.category === 'game') pause();
  }

  // In a game, a clicked button or option must not keep the focus, or Space would go to it.
  // Keyboard presses (detail 0) keep it: those players are moving between controls.
  function freeSpaceKey(area: HTMLElement) {
    const release = (event: MouseEvent) => {
      if (event.detail === 0 || entry.manifest.category !== 'game') return;
      (event.target as Element).closest<HTMLElement>('button, input[type="radio"]')?.blur();
    };
    area.addEventListener('click', release);
    return () => area.removeEventListener('click', release);
  }

  onMount(() => {
    const release = setActionHandler({
      handle,
      textMode: () => !paused && !!entry.manifest.textInput,
    });
    entry.load?.().then((component) => {
      App = component;
      recordPlay(entry.manifest.id);
      started = true;
      if (document.hidden) autoPause();
    }, fail);
    const ticking = setInterval(timer.tick, 1000);
    const { id } = entry.manifest; // read now: the prop has moved on by cleanup time
    return () => {
      release();
      input.releaseAll();
      clearInterval(ticking);
      timer.setActive(false);
      if (started) endPlay(id);
    };
  });
</script>

<!-- Errors in the app's handlers and loops end up here; boundary catches the rest. -->
<svelte:window
  onblur={autoPause}
  onpagehide={() => {
    visible = false;
    timer.setActive(false);
  }}
  onpageshow={() => (visible = !document.hidden)}
  onerror={(event) => {
    if (event instanceof ErrorEvent && event.error) fail(event.error);
  }}
  onunhandledrejection={(event) => fail(event.reason)}
/>
<svelte:document
  onvisibilitychange={() => {
    visible = !document.hidden;
    if (document.hidden) autoPause();
  }}
/>

<header class="keys">
  <Button variant="ghost" onclick={goHome}>Back</Button>
  <h1>{entry.manifest.name}</h1>
  {#if entry.manifest.category === 'game' && !entry.manifest.unfinished}
    <Button onclick={pause} disabled={!running()}>Pause</Button>
  {/if}
</header>

{#if entry.manifest.unfinished}
  <NotReady {entry} />
{:else if crash === undefined}
  {#if App}
    <div {@attach freeSpaceKey}>
      <svelte:boundary onerror={fail}>
        {#key mounted}
          <AppInstance {App} context={mounted.context} />
        {/key}
        {#snippet failed()}{/snippet}
      </svelte:boundary>
    </div>
  {:else}
    <p role="status">Loading…</p>
  {/if}
{/if}

{#if paused}
  <Dialog title="Paused" onclose={resume}>
    <p>{entry.manifest.name}</p>
    <div class="menu">
      <Button variant="primary" onclick={resume}>Resume</Button>
      <Button onclick={restart}>Restart</Button>
      <Button onclick={goHome}>Back to menu</Button>
    </div>
  </Dialog>
{:else if crash !== undefined}
  <Dialog title="Something went wrong" onclose={goHome}>
    <p>{entry.manifest.name} hit an error and was closed.</p>
    <p class="detail">{crash}</p>
    <div class="menu">
      <Button variant="primary" onclick={goHome}>Back to menu</Button>
    </div>
  </Dialog>
{/if}

<style>
  header {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: var(--space-sm);
    margin-bottom: var(--space-md);
  }

  header :global(.button:first-child) {
    justify-self: start;
  }

  header :global(.button:last-child) {
    justify-self: end;
  }

  h1 {
    grid-column: 2;
    font-size: var(--text-size-title);
    text-align: center;
  }

  p {
    margin: 0 0 var(--space-md);
    color: var(--text-muted);
    text-align: center;
  }

  .detail {
    color: var(--danger-text);
    font-size: var(--text-size-caption);
    overflow-wrap: anywhere;
  }

  .menu {
    display: grid;
    gap: var(--space-sm);
  }
</style>

<script lang="ts" module>
  import type { Tab } from './launcher';

  // The shelf is rebuilt on return; this keeps the player's place.
  const memory = { tab: 'all' as Tab, query: '', opened: '', scroll: 0 };
</script>

<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { registry } from '../framework/apps';
  import { setActionHandler } from '../framework/controls';
  import { DIRECTIONS, clickFocused, moveSpatial } from '../framework/focus';
  import type { ActionEvent } from '../framework/input';
  import { favorites, input, readStats } from '../framework/services.svelte';
  import { formatAgo, recent } from '../framework/stats';
  import Button from '../framework/ui/Button.svelte';
  import Cartridge from '../framework/ui/Cartridge.svelte';
  import KeyHints from '../framework/ui/KeyHints.svelte';
  import Segmented from '../framework/ui/Segmented.svelte';
  import Console from './Console.svelte';
  import Wordmark from './Wordmark.svelte';
  import { TABS, arrange } from './launcher';

  const apps = registry.listed.map((entry) => entry.manifest);
  const stats = readStats();
  const now = new Date();
  const recentIds = recent(stats, 1, new Set(apps.map((app) => app.id)));

  let tab = $state(memory.tab);
  let query = $state(memory.query);
  /** The app under the pointer or focus, described in the bottom bar. */
  let active = $state<string>();
  let root: HTMLElement;
  let search: HTMLInputElement;
  let help: HTMLElement;

  const view = $derived(arrange(apps, favorites.ids, recentIds, tab, query));
  const found = $derived(view.shelf.length + (view.featured ? 1 : 0));
  const described = $derived(active ? registry.find(active)?.manifest : undefined);

  $effect(() => {
    memory.tab = tab;
    memory.query = query;
  });

  // Each app is on screen once, so its id finds it wherever it moved to.
  const cartridge = (id: string) => root.querySelector<HTMLElement>(`a[data-id="${id}"]`);

  async function toggleFavorite(id: string) {
    favorites.toggle(id);
    await tick();
    // Moving a cartridge drops its focus: stay on the same app.
    if (document.activeElement === document.body) cartridge(id)?.focus();
  }

  function handle({ action, pressed, repeat, source }: ActionEvent): boolean {
    if (!pressed) return false;
    // Esc closes the help by itself; leave it to the browser.
    if (help.matches(':popover-open')) {
      if (action !== 'pause' || source === 'keyboard') return false;
      help.hidePopover();
      return true;
    }
    if (action === 'pause') {
      if (!query) return false;
      query = '';
      return true;
    }
    const first = root.querySelector<HTMLElement>('a[data-id]');
    if (action === 'action') {
      if (repeat) return false;
      if (!root.contains(document.activeElement)) first?.focus();
      else if (source !== 'keyboard') clickFocused();
      else return false;
      return true;
    }
    const [dx, dy] = DIRECTIONS[action];
    moveSpatial(root, dx, dy, { selector: '[data-nav], .tabs input', start: first });
    return true;
  }

  function keydown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey) {
      if (event.key.toLowerCase() !== 'd' || !active) return;
      event.preventDefault(); // otherwise the browser bookmarks the page
      void toggleFavorite(active);
      return;
    }
    if (event.altKey || event.target === search) return;
    if (event.key === '?') {
      event.preventDefault();
      help.togglePopover();
    } else if (event.key === 'Backspace' ? query : event.key.length === 1 && event.key !== ' ') {
      // Start typing anywhere to search: the key lands in the newly focused field.
      search.focus();
      search.setSelectionRange(query.length, query.length);
    }
  }

  function remember(id: string) {
    memory.opened = id;
    memory.scroll = window.scrollY;
  }

  onMount(() => {
    const release = setActionHandler({ handle, textMode: () => true });
    if (memory.opened) {
      const id = memory.opened;
      memory.opened = '';
      // After the screen change has moved focus to the top.
      requestAnimationFrame(() => {
        window.scrollTo(0, memory.scroll);
        cartridge(id)?.focus({ preventScroll: true });
      });
    }
    return release;
  });
</script>

<svelte:window onkeydown={keydown} />

<div class="launcher keys" bind:this={root}>
  <header>
    <h1><Wordmark /></h1>
    <nav>
      <button
        type="button"
        class="help key"
        popovertarget="shelf-keys"
        aria-label="Keyboard controls"
      >
        ?
      </button>
      <Button href="#/settings" variant="ghost" data-nav>Settings</Button>
    </nav>
  </header>

  <div id="shelf-keys" class="help-panel" popover bind:this={help}>
    <KeyHints
      hints={[
        {
          keys: (['up', 'left', 'down', 'right'] as const).map((a) => input.label(a)),
          label: 'Select',
        },
        { keys: ['Enter'], label: 'Open' },
        { keys: ['Ctrl D'], label: 'Favorite' },
        { keys: ['A–Z'], label: 'Search' },
        { keys: [input.label('pause')], label: 'Clear search' },
      ]}
    />
  </div>

  <div class="toolbar">
    <div class="tabs">
      <Segmented legend="Category" hideLegend options={TABS} bind:value={tab} />
    </div>
    <input
      type="search"
      aria-label="Search apps"
      placeholder="Search apps"
      autocomplete="off"
      spellcheck="false"
      data-nav
      bind:this={search}
      bind:value={query}
    />
  </div>

  {#if view.featured}
    {@const app = view.featured}
    <Console
      entry={registry.find(app.id)!}
      played="Played {formatAgo(stats[app.id]!.lastPlayed, now)}"
      favorite={favorites.ids.includes(app.id)}
      onopen={() => remember(app.id)}
      onfavorite={() => toggleFavorite(app.id)}
      onactive={() => (active = undefined)}
    />
  {/if}

  <section aria-label="Apps">
    <ul>
      {#each view.shelf as app, i (app.id)}
        <!-- A small bookend closes the run of favorites. -->
        <li class:divided={i === view.pinned - 1 && i < view.shelf.length - 1}>
          <Cartridge
            entry={registry.find(app.id)!}
            favorite={favorites.ids.includes(app.id)}
            onopen={() => remember(app.id)}
            onfavorite={() => toggleFavorite(app.id)}
            onactive={(on) => (active = on ? app.id : undefined)}
          />
        </li>
      {/each}
    </ul>
  </section>

  <p class="visually-hidden" role="status">
    {query ? `${found} app${found === 1 ? '' : 's'} found` : ''}
  </p>
  {#if found === 0}
    <div class="empty">
      <h2>{query ? `No apps match "${query}"` : 'No apps in this category yet'}</h2>
      {#if query}
        <Button
          onclick={() => {
            query = '';
            search.focus();
          }}
        >
          Clear search
        </Button>
      {/if}
    </div>
  {/if}

  {#if described}
    <div class="bar" aria-hidden="true">
      <strong>{described.name}</strong>
      <span>{described.description}</span>
    </div>
  {/if}
</div>

<style>
  .launcher {
    padding-bottom: 80px; /* room for the description bar */
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
    margin-bottom: var(--space-lg);
  }

  .help {
    width: 44px;
    height: 44px;
    border-radius: var(--radius-md);
    color: var(--text);
    font: 600 var(--text-size-body) / 1 var(--font-ui);
    cursor: pointer;
  }

  nav {
    display: flex;
    gap: var(--space-sm);
  }

  @media (hover: none) and (pointer: coarse) {
    .help {
      display: none;
    }
  }

  .help-panel {
    max-width: min(420px, calc(100vw - 2 * var(--space-md)));
    padding: var(--space-lg);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--surface);
    color: var(--text);
    box-shadow: 0 8px 32px var(--shadow);
  }

  .help-panel::backdrop {
    background: var(--overlay);
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--space-md);
    margin-bottom: var(--space-lg);
  }

  input[type='search'] {
    flex: 0 1 320px;
    min-width: 0;
    min-height: 54px;
    padding: 0 var(--space-md);
    border: 1px solid var(--key-edge);
    border-radius: var(--radius-md);
    background: var(--surface);
    box-shadow: inset 0 3px 5px var(--shadow);
    color: var(--text);
    font: 400 var(--text-size-body) var(--font-ui);
  }

  input[type='search']::placeholder {
    color: var(--text-muted);
  }

  @media (max-width: 560px) {
    input[type='search'] {
      flex-basis: 100%;
    }

    .tabs,
    .tabs :global(.track),
    .tabs :global(label) {
      flex: 1;
      width: 100%;
    }
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
    gap: var(--space-lg) var(--space-md);
    margin: 0;
    /* Room at the ends of the shelf; sideways clipping trims the boards to it. */
    padding: var(--space-xs) var(--space-sm) var(--space-xs);
    overflow-x: clip;
    isolation: isolate;
    list-style: none;
  }

  /* Two cartridges across on a phone. */
  @media (max-width: 560px) {
    ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      column-gap: var(--space-sm);
    }

    ul {
      padding-inline: var(--space-xs);
    }
  }

  li {
    position: relative;
    min-width: 0;
    padding-bottom: 12px;
    scroll-margin: var(--space-xl) 0 96px;
  }

  li.divided::before {
    content: '';
    position: absolute;
    top: var(--space-lg);
    right: calc(-1 * var(--space-md) / 2 - 2px);
    bottom: 18px;
    width: 4px;
    border-radius: 2px;
    background: var(--accent-ink);
  }

  @media (max-width: 560px) {
    li.divided::before {
      right: calc(-1 * var(--space-sm) / 2 - 2px);
    }

    /* At the end of a two-across row the bookend would look like a stray line. */
    li.divided:nth-child(even)::before {
      display: none;
    }
  }

  /*
   * Each cartridge draws the board across the whole row, so every row of the wrapping
   * grid stands on one. The colors are opaque: the overlapping copies look like one.
   */
  li::after {
    content: '';
    position: absolute;
    z-index: -1;
    right: -100vw;
    bottom: 0;
    left: -100vw;
    height: 18px; /* 10px of top face, then 8px of front lip */
    border-top: 10px solid var(--shelf-top);
    background: var(--shelf-lip);
    box-shadow: 0 6px 0 var(--shelf-shade);
  }

  .empty {
    display: grid;
    justify-items: center;
    gap: var(--space-md);
    padding: var(--space-xxl) 0;
    text-align: center;
    overflow-wrap: anywhere;
  }

  .empty h2 {
    color: var(--text-muted);
    font-size: var(--text-size-title);
  }

  .bar {
    position: fixed;
    inset: auto 0 0;
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: var(--space-md);
    padding: var(--space-md) var(--space-lg);
    border-top: 1px solid var(--border);
    background: var(--surface);
    pointer-events: none;
  }

  .bar strong {
    font: 600 var(--text-size-title) / 1.2 var(--font-display);
    white-space: nowrap;
  }

  .bar span {
    color: var(--text-muted);
  }

  @media (hover: none) {
    .bar {
      display: none;
    }

    .launcher {
      padding-bottom: 0;
    }
  }
</style>

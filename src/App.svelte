<script lang="ts">
  import { tick } from 'svelte';
  import AppHost from './framework/AppHost.svelte';
  import { registry } from './framework/apps';
  import { router } from './framework/router.svelte';
  import { storageNotice } from './framework/services.svelte';
  import Button from './framework/ui/Button.svelte';
  import Toasts from './framework/ui/Toasts.svelte';
  import Achievements from './screens/Achievements.svelte';
  import Controls from './screens/Controls.svelte';
  import HighScores from './screens/HighScores.svelte';
  import Home from './screens/Home.svelte';
  import Settings from './screens/Settings.svelte';
  import Stats from './screens/Stats.svelte';

  const route = $derived(router.route);
  const entry = $derived(route.name === 'app' ? registry.find(route.id) : undefined);
  const names: Record<string, string> = {
    settings: 'Settings',
    controls: 'Controls',
    scores: 'High scores',
    achievements: 'Achievements',
    stats: 'Stats',
  };
  const title = $derived(
    [entry?.manifest.name ?? names[route.name], 'Arcade'].filter(Boolean).join(' - '),
  );

  const notices = {
    unavailable: 'Progress won’t be saved. This browser is blocking site storage, or it is full.',
    newer: 'A newer version of Arcade saved this data. Reload the page to keep saving.',
  };

  // Keyboard and screen reader users start at the top of each new screen.
  let main: HTMLElement;
  let first = true;
  $effect(() => {
    void route;
    if (first) first = false;
    else void tick().then(() => main.focus({ preventScroll: true }));
  });
</script>

<svelte:head><title>{title}</title></svelte:head>

<Toasts />

{#if storageNotice.problem}
  <div class="notice" role="status">
    <span>{notices[storageNotice.problem]}</span>
    <Button variant="ghost" onclick={storageNotice.dismiss}>Dismiss</Button>
  </div>
{/if}

<main bind:this={main} tabindex="-1">
  {#if route.name === 'home'}
    <Home />
  {:else if route.name === 'settings'}
    <Settings />
  {:else if route.name === 'controls'}
    <Controls />
  {:else if route.name === 'scores'}
    <HighScores />
  {:else if route.name === 'achievements'}
    <Achievements />
  {:else if route.name === 'stats'}
    <Stats />
  {:else if entry}
    {#key entry}
      <AppHost {entry} />
    {/key}
  {:else}
    <h1>Page not found</h1>
    <p><Button href="#/">Back to menu</Button></p>
  {/if}
</main>

<style>
  main {
    max-width: 1200px;
    margin-inline: auto;
    padding: var(--space-md);
  }

  main:focus {
    outline: none;
  }

  @media (min-width: 720px) {
    main {
      padding: var(--space-lg);
    }
  }

  .notice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
    padding: var(--space-sm) var(--space-md);
    border-bottom: 2px solid var(--warning);
    background: var(--surface);
  }
</style>

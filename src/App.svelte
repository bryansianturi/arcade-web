<script lang="ts">
  import { tick } from 'svelte';
  import AppHost from './framework/AppHost.svelte';
  import { registry } from './framework/apps';
  import { router } from './framework/router.svelte';
  import { storageNotice } from './framework/services.svelte';
  import Button from './framework/ui/Button.svelte';
  import Home from './screens/Home.svelte';
  import Settings from './screens/Settings.svelte';

  const route = $derived(router.route);
  const entry = $derived(route.name === 'app' ? registry.find(route.id) : undefined);
  const title = $derived(
    entry
      ? `${entry.manifest.name} - Arcade`
      : route.name === 'settings'
        ? 'Settings - Arcade'
        : 'Arcade',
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

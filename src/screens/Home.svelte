<!-- Placeholder until the cartridge launcher is built. -->
<script lang="ts">
  import { registry } from '../framework/apps';
  import { appHref } from '../framework/routes';
  import Button from '../framework/ui/Button.svelte';
</script>

<header>
  <h1>Arcade</h1>
  <Button href="#/settings" variant="ghost">Settings</Button>
</header>

{#if registry.listed.length === 0}
  <p>No apps yet</p>
{:else}
  <ul>
    {#each registry.listed as { manifest } (manifest.id)}
      <li><Button href={appHref(manifest.id)}>{manifest.name}</Button></li>
    {/each}
  </ul>
{/if}

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
    margin-bottom: var(--space-lg);
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: var(--space-md);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li :global(.button) {
    width: 100%;
  }

  p {
    color: var(--text-muted);
  }
</style>

<!-- Stands in for an app that is on the shelf but not rebuilt for the web yet. -->
<script lang="ts">
  import type { AppEntry } from './registry';
  import Button from './ui/Button.svelte';

  let { entry }: { entry: AppEntry } = $props();
  const Cover = $derived(entry.cover);
</script>

<div class="soon">
  <div class="label"><Cover /></div>
  <h2>Not ready yet</h2>
  <p>{entry.manifest.name} is still being rebuilt for the web.</p>
  <Button href="https://bryansianturi.github.io/arcade-app/" variant="primary">
    Play the original version
  </Button>
</div>

<style>
  .soon {
    display: grid;
    justify-items: center;
    gap: var(--space-md);
    max-width: 400px;
    margin-inline: auto;
    text-align: center;
  }

  .label {
    width: 100%;
    aspect-ratio: 200 / 120;
    overflow: hidden;
    border-radius: var(--radius-md);
  }

  p {
    margin: 0;
    color: var(--text-muted);
  }
</style>

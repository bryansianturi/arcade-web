<!-- An app in a list: its cartridge label and name. -->
<script lang="ts">
  import { registry } from '../framework/apps';
  import type { Manifest } from '../framework/manifest';
  import { appHref } from '../framework/routes';

  let { app }: { app: Manifest } = $props();
  const Cover = $derived(registry.find(app.id)!.cover);
</script>

<a href={appHref(app.id)}>
  <span class="label"><Cover /></span>
  <span class="name">{app.name}</span>
</a>

<style>
  a {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    min-height: 44px;
    color: var(--text);
    text-decoration: none;
  }

  a:hover .name {
    text-decoration: underline;
  }

  .label {
    flex: none;
    width: 72px;
    aspect-ratio: 200 / 120;
    overflow: hidden;
    border: 2px solid var(--label-paper);
    border-radius: var(--radius-sm);
  }

  .name {
    font: 600 var(--text-size-body) / 1.3 var(--font-display);
  }
</style>

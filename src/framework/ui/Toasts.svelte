<script lang="ts">
  import { toasts } from '../toasts.svelte';
</script>

<!-- Always present, so screen readers hear what appears in it. -->
<div class="toasts" aria-live="polite">
  {#each toasts as toast (toast.id)}
    <div class="toast">
      <strong>{toast.title}</strong>
      <span>{toast.message}</span>
    </div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed;
    z-index: 10;
    top: var(--space-md);
    right: var(--space-md);
    display: grid;
    gap: var(--space-sm);
    width: min(340px, calc(100vw - 2 * var(--space-md)));
    pointer-events: none; /* never in the way of a game */
  }

  .toast {
    display: grid;
    padding: var(--space-sm) var(--space-md);
    border: 1px solid var(--border);
    border-left: 4px solid var(--accent-ink);
    border-radius: var(--radius-md);
    background: var(--surface);
    box-shadow: 0 6px 20px var(--shadow);
    animation: arrive 200ms ease-out;
  }

  span {
    color: var(--text-muted);
    font-size: var(--text-size-caption);
  }

  @keyframes arrive {
    from {
      opacity: 0;
      translate: 24px 0;
    }
  }
</style>

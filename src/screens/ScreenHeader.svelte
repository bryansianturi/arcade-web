<!-- Back button and title, centred over the screen's content. -->
<script lang="ts">
  import Button from '../framework/ui/Button.svelte';

  let { title, onback }: { title: string; onback: () => void } = $props();
</script>

<header>
  <Button variant="ghost" onclick={onback}>Back</Button>
  <h1>{title}</h1>
</header>

<style>
  header {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    max-width: 520px;
    margin: 0 auto var(--space-lg);
  }

  /* The ghost button's text, not its padding, lines up with the content below. */
  header :global(.button) {
    margin-left: calc(-1 * var(--space-md));
  }

  h1 {
    font-size: var(--text-size-heading);
  }

  @media (max-width: 560px) {
    header :global(.button) {
      margin-left: calc(-1 * var(--space-sm));
    }
  }
</style>

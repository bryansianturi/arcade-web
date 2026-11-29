<script lang="ts">
  interface Props {
    hints: readonly { keys: readonly string[]; label: string }[];
  }

  let { hints }: Props = $props();
</script>

<ul aria-label="Keyboard controls">
  {#each hints as hint (hint.label)}
    <li>
      <!-- By position: two unbound actions both show a dash. -->
      {#each hint.keys as key, i (i)}<kbd>{key}</kbd>{/each}
      {hint.label}
    </li>
  {/each}
</ul>

<style>
  ul {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-sm) var(--space-md);
    margin: 0;
    padding: 0;
    list-style: none;
    color: var(--text-muted);
    font-size: var(--text-size-caption);
  }

  li {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
  }

  kbd {
    min-width: 24px;
    padding: 0 6px;
    border: 1px solid var(--text-muted);
    border-bottom-width: 3px;
    border-radius: 5px;
    color: var(--text);
    font: 500 var(--text-size-caption) / 18px var(--font-ui);
    text-align: center;
  }

  /* Touch-only devices have no keys to show. */
  @media (hover: none) and (pointer: coarse) {
    ul {
      display: none;
    }
  }
</style>

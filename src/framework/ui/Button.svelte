<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

  type Props = { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; children: Snippet } & (
    ({ href: string } & HTMLAnchorAttributes) | ({ href?: undefined } & HTMLButtonAttributes)
  );

  // An extra class is added to the button's own, not put in their place.
  let { variant = 'secondary', class: extra = '', children, ...rest }: Props = $props();
</script>

{#if rest.href !== undefined}
  <a class="button {variant} {extra}" {...rest}>{@render children()}</a>
{:else}
  <button class="button {variant} {extra}" type="button" {...rest}>{@render children()}</button>
{/if}

<style>
  .button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-sm);
    min-height: 44px;
    padding: var(--space-sm) var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-alt);
    color: var(--text);
    font: 600 var(--text-size-label) / 1.2 var(--font-ui);
    text-decoration: none;
    cursor: pointer;
    transition:
      background-color 120ms ease-out,
      transform 80ms ease-out;
  }

  .button:hover {
    background: var(--surface-hover);
  }

  .button:active {
    transform: scale(0.98);
  }

  .button:disabled {
    color: var(--text-muted);
    cursor: default;
  }

  .primary,
  .primary:hover {
    border-color: transparent;
    background: var(--primary);
    color: var(--text-on-accent);
  }

  .danger,
  .danger:hover {
    border-color: transparent;
    background: var(--danger);
    color: var(--text-on-danger);
  }

  .primary:hover,
  .danger:hover {
    filter: brightness(1.08);
  }

  .ghost {
    border-color: transparent;
    background: transparent;
  }
</style>

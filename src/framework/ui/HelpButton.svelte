<!-- A "?" that shows the keyboard controls. Hidden where there is no keyboard. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import KeyHints from './KeyHints.svelte';

  let { hints }: ComponentProps<typeof KeyHints> = $props();
  const id = $props.id();
  let panel: HTMLElement;

  export function toggle(): void {
    panel.togglePopover();
  }
</script>

<button type="button" class="help key" popovertarget={id} aria-label="Keyboard controls">?</button>
<div {id} class="panel" popover bind:this={panel}>
  <KeyHints {hints} />
</div>

<style>
  .help {
    width: 44px;
    height: 44px;
    border-radius: var(--radius-md);
    color: var(--text);
    font: 600 var(--text-size-body) / 1 var(--font-ui);
    cursor: pointer;
  }

  @media (hover: none) and (pointer: coarse) {
    .help {
      display: none;
    }
  }

  .panel {
    max-width: min(420px, calc(100vw - 2 * var(--space-md)));
    padding: var(--space-lg);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--surface);
    color: var(--text);
    box-shadow: 0 8px 32px var(--shadow);
  }

  .panel::backdrop {
    background: var(--overlay);
  }
</style>

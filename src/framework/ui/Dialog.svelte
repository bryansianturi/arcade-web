<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    /** The browser closed the dialog (Esc, Android back). */
    onclose: () => void;
    children: Snippet;
  }

  let { title, onclose, children }: Props = $props();
  const id = $props.id();
  let open = true;

  function modal(dialog: HTMLDialogElement) {
    dialog.showModal();
    return () => {
      open = false; // closing on removal restores focus and must not call onclose
      dialog.close();
    };
  }
</script>

<dialog {@attach modal} aria-labelledby="{id}-title" onclose={() => open && onclose()}>
  <span class="grip" aria-hidden="true"></span>
  <h2 id="{id}-title">{title}</h2>
  {@render children()}
</dialog>

<style>
  dialog {
    width: min(360px, calc(100vw - 2 * var(--space-md)));
    padding: var(--space-xl) var(--space-lg) var(--space-lg);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--surface);
    color: var(--text);
    text-align: center;
    box-shadow: 0 8px 32px var(--shadow);
  }

  dialog::backdrop {
    background: var(--overlay);
  }

  /* The cartridge grip: three ridges along the top edge. */
  .grip {
    position: absolute;
    top: 8px;
    left: calc(50% - 22px);
    width: 44px;
    height: 2px;
    background: var(--grip);
    box-shadow:
      0 4px var(--grip),
      0 8px var(--grip);
  }

  h2 {
    margin-bottom: var(--space-sm);
    font-size: var(--text-size-heading);
  }
</style>

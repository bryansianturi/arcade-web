<!-- Shown while a replay plays: its score, how far along it is, and a way out. -->
<script lang="ts">
  import Button from './Button.svelte';

  interface Props {
    score: number;
    /** 0 to 1. */
    progress: number;
    /** The key that stops it. */
    stopKey: string;
    onstop: () => void;
  }

  let { score, progress, stopKey, onstop }: Props = $props();
</script>

<div class="banner">
  <span>Best run: <strong>{score}</strong></span>
  <Button onclick={onstop}>Stop <kbd>{stopKey}</kbd></Button>
  <progress max="1" value={progress} aria-label="Replay progress"></progress>
</div>

<style>
  .banner {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: var(--space-xs) var(--space-md);
    width: max-content;
    max-width: 100%;
    margin: var(--space-sm) auto 0;
    padding: var(--space-sm) var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface);
    color: var(--text);
    box-shadow: 0 6px 20px var(--shadow);
  }

  progress {
    grid-column: 1 / -1;
    width: 100%;
    height: 4px;
    accent-color: var(--primary);
  }

  kbd {
    color: var(--text-muted);
    font: 500 var(--text-size-caption) var(--font-ui);
  }

  @media (hover: none) and (pointer: coarse) {
    kbd {
      display: none;
    }
  }
</style>

<script lang="ts">
  import { touch } from '../controls';
  import type { Action } from '../input';

  interface Props {
    /** Also show a button for the "action" action, with this label. */
    actionLabel?: string;
  }

  let { actionLabel }: Props = $props();

  const arrows = [
    { action: 'up', label: 'Move up', turn: 0 },
    { action: 'left', label: 'Move left', turn: -90 },
    { action: 'right', label: 'Move right', turn: 90 },
    { action: 'down', label: 'Move down', turn: 180 },
  ] as const;

  // Held while the finger is down, like a key.
  function hold(action: Action) {
    return (button: HTMLButtonElement) => {
      const press = (event: PointerEvent) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        touch(action, true);
      };
      const release = () => touch(action, false);
      // A screen reader activates with a click and no pointer: send a tap.
      const tap = (event: MouseEvent) => {
        if (event.detail !== 0) return;
        touch(action, true);
        release();
      };
      button.addEventListener('pointerdown', press);
      button.addEventListener('lostpointercapture', release);
      button.addEventListener('click', tap);
      return () => {
        release();
        button.removeEventListener('pointerdown', press);
        button.removeEventListener('lostpointercapture', release);
        button.removeEventListener('click', tap);
      };
    };
  }
</script>

<div class="pad" role="group" aria-label="Touch controls">
  <div class="arrows">
    {#each arrows as arrow (arrow.action)}
      <button
        type="button"
        class={arrow.action}
        tabindex="-1"
        aria-label={arrow.label}
        {@attach hold(arrow.action)}
        oncontextmenu={(event) => event.preventDefault()}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M8 3 14 12H2Z" fill="currentColor" transform="rotate({arrow.turn} 8 8)" />
        </svg>
      </button>
    {/each}
  </div>
  {#if actionLabel}
    <button
      type="button"
      class="act"
      tabindex="-1"
      {@attach hold('action')}
      oncontextmenu={(event) => event.preventDefault()}
    >
      {actionLabel}
    </button>
  {/if}
</div>

<style>
  .pad {
    display: none;
    align-items: center;
    justify-content: center;
    gap: var(--space-xxl);
    touch-action: none;
    user-select: none;
    -webkit-touch-callout: none;
  }

  /* Shown wherever a finger can be used, including touch laptops. */
  @media (any-pointer: coarse) {
    .pad {
      display: flex;
    }
  }

  .arrows {
    display: grid;
    grid-template-areas: '. up .' 'left down right';
    grid-template-columns: repeat(3, 56px);
    grid-auto-rows: 56px;
    gap: var(--space-xs);
  }

  button {
    display: grid;
    place-items: center;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-alt);
    color: var(--text);
    font: 600 var(--text-size-label) / 1 var(--font-ui);
    touch-action: none;
  }

  button:active {
    background: var(--surface-hover);
  }

  .up {
    grid-area: up;
  }

  .left {
    grid-area: left;
  }

  .down {
    grid-area: down;
  }

  .right {
    grid-area: right;
  }

  .act {
    min-width: 80px;
    height: 80px;
    border-radius: var(--radius-pill);
  }
</style>

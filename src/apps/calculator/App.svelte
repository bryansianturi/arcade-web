<!-- One device: a paper tape of past results, the display and the keys. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { useApp } from '../../framework/app';
  import { DIRECTIONS, clickFocused, moveSpatial } from '../../framework/focus';
  import Button from '../../framework/ui/Button.svelte';
  import HelpButton from '../../framework/ui/HelpButton.svelte';
  import { Calculator, keyFor } from './logic';

  const app = useApp();
  const calculator = new Calculator();

  /** Rows of [shown, model key, spoken name]. */
  const KEYS = [
    ['C', 'clear', 'Clear'],
    ['(', '(', 'Open parenthesis'],
    [')', ')', 'Close parenthesis'],
    ['÷', '/', 'Divide'],
    ['7', '7'],
    ['8', '8'],
    ['9', '9'],
    ['×', '*', 'Multiply'],
    ['4', '4'],
    ['5', '5'],
    ['6', '6'],
    ['−', '-', 'Subtract'],
    ['1', '1'],
    ['2', '2'],
    ['3', '3'],
    ['+', '+', 'Add'],
    ['0', '0'],
    ['.', '.', 'Decimal point'],
    ['⌫', 'back', 'Backspace'],
    ['=', '=', 'Equals'],
  ] as const;

  const snapshot = () => ({
    expression: calculator.expression,
    preview: calculator.preview,
    error: calculator.error,
    justEvaluated: calculator.justEvaluated,
    // Oldest first: a tape prints downwards.
    tape: [...calculator.history].reverse(),
  });

  let view = $state.raw(snapshot());
  /** The key lit after typing it. */
  let flash = $state('');
  let flashing: ReturnType<typeof setTimeout>;
  let pad: HTMLElement;
  let tape: HTMLElement;

  const line = $derived(
    view.error ??
      (view.preview !== null
        ? `= ${view.preview}`
        : view.justEvaluated && view.tape.length
          ? `${view.tape.at(-1)!.expression} =`
          : ''),
  );

  async function press(key: string) {
    const before = view.tape.at(-1);
    calculator.press(key);
    view = snapshot();
    if (view.tape.at(-1) === before) return;
    await tick();
    tape.scrollTop = tape.scrollHeight;
  }

  function typed(event: KeyboardEvent) {
    if (app.paused || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = keyFor(event.key);
    if (!key) return;
    // Enter presses the button a player moved to; with none focused it means "=".
    if (event.key === 'Enter' && (event.target as Element).matches('button, a')) return;
    event.preventDefault();
    void press(key);
    flash = key;
    clearTimeout(flashing);
    flashing = setTimeout(() => (flash = ''), 120);
  }

  app.onAction(({ action, pressed, source }) => {
    if (action === 'pause') return false;
    if (!pressed) return true;
    if (action === 'action') {
      if (source !== 'keyboard') clickFocused();
    } else {
      const [dx, dy] = DIRECTIONS[action];
      moveSpatial(pad, dx, dy);
    }
    return true;
  });

  $effect(() => () => clearTimeout(flashing));
</script>

<svelte:window onkeydown={typed} />

<div class="calculator keys">
  <!-- Reachable by keyboard, so a long tape can be scrolled. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <ol class="tape" bind:this={tape} aria-label="History" tabindex={view.tape.length ? 0 : -1}>
    {#each view.tape as entry, i (view.tape.length - i)}
      <li>
        <span>{entry.expression} =</span>
        <strong>{entry.result}</strong>
      </li>
    {/each}
  </ol>

  <div class="display">
    <div class="expression" class:long={view.expression.length > 13}>
      <span>{view.expression || '0'}</span>
    </div>
    <p class:error={view.error} aria-live="polite">{line}</p>
  </div>

  <div class="pad" bind:this={pad}>
    {#each KEYS as [label, key, name] (key)}
      <Button
        variant={key === '=' ? 'primary' : key === 'clear' ? 'danger' : 'secondary'}
        class={flash === key ? 'lit' : ''}
        aria-label={name}
        onclick={(event: MouseEvent) => {
          // A clicked key gives up the focus, so the next Enter means "=".
          if (event.detail > 0) (event.currentTarget as HTMLElement).blur();
          void press(key);
        }}
      >
        {label}
      </Button>
    {/each}
  </div>

  <div class="help">
    <HelpButton
      hints={[
        { keys: ['0–9'], label: 'Type' },
        { keys: ['^'], label: 'Power' },
        { keys: ['Enter'], label: 'Evaluate' },
        { keys: ['Del'], label: 'Clear' },
        { keys: [app.keyLabel('pause')], label: 'Menu' },
      ]}
    />
  </div>
</div>

<style>
  /* The device: one moulded body. */
  .calculator {
    position: relative;
    display: grid;
    grid-template-areas: 'tape' 'display' 'pad';
    gap: var(--space-md);
    width: min(100%, 380px);
    margin-inline: auto;
    padding: var(--space-md);
    border: 1px solid var(--key-edge);
    border-radius: var(--radius-lg);
    background: var(--grain), var(--cartridge);
    box-shadow: 0 8px 0 var(--key-side);
  }

  /* Paper feeding out of a slot, with a torn top edge. */
  .tape {
    grid-area: tape;
    display: flex;
    flex-direction: column;
    height: clamp(56px, 100dvh - 600px, 200px);
    margin: 0 var(--space-lg);
    padding: var(--space-md) var(--space-md) var(--space-xs);
    overflow-y: auto;
    background: var(--fibre) var(--label-paper);
    background-blend-mode: soft-light;
    color: var(--text-on-accent);
    font-variant-numeric: tabular-nums;
    list-style: none;
    clip-path: polygon(
      0 8px,
      6% 0,
      12% 8px,
      19% 0,
      25% 8px,
      31% 0,
      38% 8px,
      44% 0,
      50% 8px,
      56% 0,
      62% 8px,
      69% 0,
      75% 8px,
      81% 0,
      88% 8px,
      94% 0,
      100% 8px,
      100% 100%,
      0 100%
    );
    box-shadow: inset 0 -6px 6px -4px var(--shadow);
  }

  .tape:focus-visible {
    outline-offset: -4px;
  }

  /* Entries sit at the bottom, where the printing happens. */
  .tape li:first-child {
    margin-top: auto;
  }

  .tape li {
    display: grid;
    justify-items: end;
    padding-top: var(--space-xs);
    overflow-wrap: anywhere;
    text-align: right;
  }

  .tape span {
    font-size: var(--text-size-caption);
  }

  .tape strong {
    font: 600 var(--text-size-title) / 1.2 var(--font-display);
  }

  .display {
    grid-area: display;
    min-width: 0;
    padding: var(--space-sm) var(--space-md);
    border-radius: var(--radius-md);
    background: var(--slot);
    box-shadow: inset 0 3px 6px var(--shadow);
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  /* A long expression keeps its end in view. */
  .expression {
    display: flex;
    justify-content: flex-end;
    overflow: hidden;
    white-space: nowrap;
    font: 600 var(--text-size-display) / 1.3 var(--font-display);
  }

  .expression.long {
    font-size: var(--text-size-heading);
    line-height: 1.9;
  }

  p {
    min-height: 1.5em;
    margin: 0;
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }

  p.error {
    color: var(--danger-text);
  }

  .pad {
    grid-area: pad;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-sm) var(--space-sm);
    padding-bottom: var(--space-xs);
  }

  .pad :global(.button) {
    min-height: 54px;
    padding: 0;
    font-size: var(--text-size-title);
  }

  .pad :global(.button.lit) {
    box-shadow: 0 1px 0 var(--key-side);
    translate: 0 3px;
  }

  /* Beside the device, where there is room beside it. */
  .help {
    display: none;
    position: absolute;
    top: 0;
    left: calc(100% + var(--space-md));
  }

  @media (min-width: 900px) {
    .help {
      display: block;
    }
  }

  /* A phone on its side: tape and display beside the keys. */
  @media (orientation: landscape) and (max-height: 560px) {
    .calculator {
      grid-template-areas: 'tape pad' 'display pad';
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      grid-template-rows: 1fr auto;
      width: min(100%, 680px);
      padding: var(--space-sm);
    }

    .tape {
      height: auto;
      min-height: 0;
      contain: size;
    }

    .pad {
      gap: var(--space-xs);
    }

    .pad :global(.button) {
      min-height: 44px;
    }
  }
</style>

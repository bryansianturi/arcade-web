<script lang="ts">
  import { useApp } from '../../framework/app';
  import { clickFocused, moveFocus } from '../../framework/focus';
  import { STEP } from '../../framework/loop';
  import { localDate } from '../../framework/scores';
  import { isRecord, type Doc } from '../../framework/storage';
  import { swipe } from '../../framework/swipe';
  import Button from '../../framework/ui/Button.svelte';
  import GameCanvas from '../../framework/ui/GameCanvas.svelte';
  import KeyHints from '../../framework/ui/KeyHints.svelte';
  import ReplayBanner from '../../framework/ui/ReplayBanner.svelte';
  import Segmented from '../../framework/ui/Segmented.svelte';
  import TouchPad from '../../framework/ui/TouchPad.svelte';
  import { useLoop } from '../../framework/use-loop.svelte';
  import { drawGarden, fieldSize } from './draw';
  import { COLS, DIRECTIONS, ROWS, SnakeSession } from './session';

  const app = useApp();
  const SHAKE_SECONDS = 0.35;
  const size = fieldSize(COLS, ROWS);
  const edges = [
    { value: 'walls', label: 'Walls' },
    { value: 'wrap', label: 'Wrap-around' },
  ] as const;

  const saveDoc: Doc<{ wrap: boolean }> = {
    version: 1,
    fallback: () => ({ wrap: false }),
    parse: (data) =>
      isRecord(data) && typeof data.wrap === 'boolean' ? { wrap: data.wrap } : undefined,
  };

  const session = new SnakeSession(
    {
      newSeed: () => Math.floor(Math.random() * 2 ** 32),
      today: () => localDate(new Date()),
      submitScore: (score, variant) => app.submitScore(score, variant),
      unlock: (id) => app.unlock(id),
      bestReplay: (variant) => app.bestReplay(variant),
      offerReplay: (replay) => app.offerReplay(replay),
    },
    app.load(saveDoc).wrap,
  );

  /** What the page shows; the session itself is plain data, drawn every frame. */
  function snapshot() {
    return {
      mode: session.mode,
      variant: session.variant,
      score: session.game.score,
      won: session.game.won,
      newBest: session.newBest,
      best: app.bestScore(session.variant),
      replayScore: app.bestReplay(session.variant)?.score,
    };
  }

  const view = $state(snapshot());
  let progress = $state(0);
  let canvas: GameCanvas;
  let field: HTMLElement;
  let clock = 0;
  let shake = 0;

  function sync() {
    if (session.mode === 'over' && view.mode !== 'over') shake = SHAKE_SECONDS;
    Object.assign(view, snapshot());
  }

  /** Run a command on the session, then update the page. */
  function act(command: () => void) {
    command();
    progress = 0;
    sync();
  }

  function setEdges(value: 'walls' | 'wrap') {
    act(() => session.setWrap(value === 'wrap'));
    app.save(saveDoc, { wrap: session.wrap });
  }

  app.onAction(({ action, pressed, repeat, source }) => {
    if (action === 'pause') return false;
    if (!pressed) return true;
    const direction = action === 'action' ? undefined : DIRECTIONS[action];
    switch (session.mode) {
      case 'ready':
        // Keys and gamepads pick the mode with left and right; a swipe always starts.
        if ((action === 'left' || action === 'right') && source !== 'touch') {
          setEdges(action === 'left' ? 'walls' : 'wrap');
        } else if (!repeat) act(() => session.start(direction));
        break;
      case 'playing':
        if (direction) session.turn(direction);
        break;
      case 'paused':
        if (action === 'action' && !repeat) act(() => session.resume());
        break;
      case 'replay':
        if (action === 'action' && !repeat) act(() => session.toReady());
        break;
      case 'over':
        if (direction) moveFocus(field, action === 'up' || action === 'left' ? -1 : 1);
        else if (source !== 'keyboard') clickFocused();
        else moveFocus(field, 1);
    }
    return true;
  });

  $effect(() => {
    if (!app.paused) return;
    session.pause();
    sync();
  });

  function shortcut(event: KeyboardEvent) {
    if (app.paused || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (event.code === 'KeyP' && session.mode === 'playing') app.pause();
    if (event.code === 'KeyR' && session.mode === 'ready') act(() => void session.watch());
  }

  useLoop(app, {
    update() {
      clock += STEP;
      shake = Math.max(0, shake - STEP);
      const { mode, game } = session;
      const score = game.score;
      session.step();
      if (session.mode !== mode || session.game.score !== score) sync();
    },
    render() {
      if (session.player) progress = Math.round(session.player.progress * 200) / 200;
      canvas.redraw();
    },
  });

  function draw(context: CanvasRenderingContext2D) {
    const moving = session.mode === 'playing' || session.mode === 'replay';
    const shaking = app.motion && shake > 0 ? (shake / SHAKE_SECONDS) * 8 : 0;
    context.clearRect(-10, -10, size.width + 20, size.height + 20);
    context.save();
    context.translate(Math.sin(clock * 90) * shaking, Math.cos(clock * 70) * shaking);
    drawGarden(context, {
      game: session.game,
      dark: app.dark,
      blend: moving ? Math.min(1, session.game.progress) : 1,
      clock: app.motion ? clock : 0,
    });
    context.restore();
  }

  // A new theme must repaint a still board too (the loop is stopped while paused).
  $effect(() => {
    void app.dark;
    canvas.redraw();
  });

  const focusFirst = (panel: HTMLElement) => panel.querySelector('button')?.focus();
</script>

<svelte:window onkeydown={shortcut} />

<div class="snake">
  <div class="hud">
    <span>{view.variant === 'walls' ? 'Walls' : 'Wrap-around'}</span>
    <strong aria-label="Score {view.score}">{view.score}</strong>
    <span>{view.best === undefined ? '' : `Best ${view.best}`}</span>
  </div>

  <div class="field" bind:this={field} {@attach swipe}>
    <GameCanvas
      bind:this={canvas}
      width={size.width}
      height={size.height}
      label="Snake board"
      description="Steer with the arrow keys, by swiping, or with the touch pad"
      {draw}
    />

    {#if view.mode === 'ready'}
      <!-- Low on the board, so the snake stays in sight where there is room. -->
      <div class="over start">
        <div class="card keys">
          <Segmented
            legend="Edges"
            hideLegend
            options={edges}
            value={view.variant}
            onchange={setEdges}
          />
          <div class="buttons">
            <Button variant="primary" onclick={() => act(() => session.start())}>Start</Button>
            {#if view.replayScore !== undefined}
              <Button onclick={() => act(() => void session.watch())}>Watch best run</Button>
            {/if}
          </div>
          <KeyHints
            hints={[
              { keys: [app.keyLabel('action')], label: 'Start' },
              { keys: [app.keyLabel('left'), app.keyLabel('right')], label: 'Mode' },
              ...(view.replayScore === undefined ? [] : [{ keys: ['R'], label: 'Watch best' }]),
              { keys: ['P', app.keyLabel('pause')], label: 'Pause' },
            ]}
          />
        </div>
      </div>
    {:else if view.mode === 'paused'}
      <div class="over">
        <div class="card keys">
          <h2>Paused</h2>
          <Button variant="primary" onclick={() => act(() => session.resume())}>Continue</Button>
          <KeyHints hints={[{ keys: [app.keyLabel('action')], label: 'Continue' }]} />
        </div>
      </div>
    {:else if view.mode === 'over'}
      <div class="over">
        <div class="card result keys" {@attach focusFirst}>
          <h2>{view.won ? 'Board cleared' : 'Game over'}</h2>
          <p class:best={view.newBest}>
            {view.newBest ? `New high score: ${view.score}` : `Score ${view.score}`}
          </p>
          <div class="buttons">
            <Button variant="primary" onclick={() => act(() => session.start())}>Play again</Button>
            <Button onclick={() => act(() => session.toReady())}>Change mode</Button>
            {#if view.replayScore !== undefined}
              <Button onclick={() => act(() => void session.watch())}>Watch best run</Button>
            {/if}
          </div>
        </div>
      </div>
    {:else if view.mode === 'replay'}
      <div class="top">
        <ReplayBanner
          score={view.replayScore ?? 0}
          {progress}
          stopKey={app.keyLabel('action')}
          onstop={() => act(() => session.toReady())}
        />
      </div>
    {/if}
  </div>

  <p class="visually-hidden" role="status">
    {view.mode === 'over' ? `Game over. Score ${view.score}.` : ''}
  </p>

  <div class="pad"><TouchPad /></div>

  <p class="turn">Turn your phone sideways for a bigger board.</p>
</div>

<style>
  .snake {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-sm);
    --chrome-height: 13rem;
  }

  /* Mode, score and best sit over the board, as wide as it is. */
  .hud {
    width: min(100%, max(280px, calc((100dvh - var(--chrome-height)) * 908 / 608)));
    margin-inline: auto;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: baseline;
    gap: var(--space-md);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }

  .hud span:last-child {
    text-align: right;
  }

  strong {
    color: var(--accent-text);
    font: 600 var(--text-size-display) / 1 var(--font-display);
  }

  /* Tall enough for the panels even where the board is small. */
  .field {
    position: relative;
    display: grid;
    align-content: center;
    min-height: 240px;
    touch-action: none;
  }

  .over {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding: var(--space-sm);
  }

  .over.start {
    align-items: end;
  }

  .top {
    position: absolute;
    inset: 0 0 auto;
    padding-inline: var(--space-sm);
  }

  /* A cartridge-topped panel resting on the lawn. */
  .card {
    position: relative;
    display: grid;
    justify-items: center;
    gap: var(--space-sm);
    max-width: 100%;
    padding: var(--space-lg) var(--space-md) var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: color-mix(in srgb, var(--surface) 94%, transparent);
    text-align: center;
    box-shadow: 0 8px 32px var(--shadow);
  }

  .card::before {
    content: '';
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
    margin-top: var(--space-xs);
    font-size: var(--text-size-heading);
  }

  p {
    margin: 0;
    color: var(--text-muted);
  }

  .result .best {
    color: var(--success-text);
    font-weight: 600;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-sm);
  }

  .turn {
    display: none;
    font-size: var(--text-size-caption);
    text-align: center;
  }

  @media (max-width: 560px) {
    h2 {
      font-size: var(--text-size-title);
    }
  }

  @media (orientation: portrait) and (pointer: coarse) and (max-width: 560px) {
    .turn {
      display: block;
    }
  }

  /* A phone on its side: the pad moves beside the board. */
  @media (orientation: landscape) and (max-height: 560px) and (any-pointer: coarse) {
    .snake {
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      --chrome-height: 9rem;
    }

    .hud {
      grid-column: 1 / -1;
      width: 100%;
    }

    strong {
      font-size: var(--text-size-title);
    }

    .pad {
      grid-column: 2;
    }
  }
</style>

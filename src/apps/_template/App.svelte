<script lang="ts">
  import { useApp } from '../../framework/app';
  import { createRng } from '../../framework/rng';
  import { isRecord, type Doc } from '../../framework/storage';
  import Button from '../../framework/ui/Button.svelte';
  import GameCanvas from '../../framework/ui/GameCanvas.svelte';
  import KeyHints from '../../framework/ui/KeyHints.svelte';
  import Slider from '../../framework/ui/Slider.svelte';
  import TouchPad from '../../framework/ui/TouchPad.svelte';
  import { useLoop } from '../../framework/use-loop.svelte';
  import { FIELD, SIZE, newGame, step } from './logic';

  const app = useApp();

  interface Save {
    best: number;
    speed: number;
  }

  // Saved data is untrusted: check every field.
  const saveDoc: Doc<Save> = {
    version: 1,
    fallback: () => ({ best: 0, speed: 160 }),
    parse: (data) =>
      isRecord(data) && typeof data.best === 'number' && typeof data.speed === 'number'
        ? { best: data.best, speed: Math.max(80, Math.min(320, data.speed)) }
        : undefined,
  };

  const save = $state(app.load(saveDoc));
  const persist = () => app.save(saveDoc, { ...save });

  const rng = createRng(Date.now());
  let game = newGame(rng); // plain object: the canvas is redrawn each frame
  let score = $state(0);
  let started = $state(false);
  let canvas: GameCanvas;

  function restart() {
    game = newGame(rng);
    score = 0;
    started = false;
    canvas.redraw();
  }

  app.onRestart(restart);
  app.onAction(({ action, pressed }) => {
    if (action === 'pause') return false; // let the pause menu open
    if (pressed) started = true;
    return true;
  });

  useLoop(app, {
    update(dt) {
      if (!started) return;
      const direction = {
        x: Number(app.held('right')) - Number(app.held('left')),
        y: Number(app.held('down')) - Number(app.held('up')),
      };
      const boost = app.held('action') ? 2 : 1;
      step(game, direction, dt, save.speed * boost, rng);
      if (game.score === score) return;
      score = game.score;
      if (score > save.best) {
        save.best = score;
        persist();
      }
    },
    render: () => canvas.redraw(),
  });

  // The play area uses the app's own colors; everything around it stays neutral.
  function draw(context: CanvasRenderingContext2D) {
    context.fillStyle = '#10222f';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = '#ffd166';
    context.fillRect(game.target.x, game.target.y, SIZE, SIZE);
    context.fillStyle = app.manifest.accent;
    context.fillRect(game.x, game.y, SIZE, SIZE);
  }
</script>

<div class="game">
  <p class="score" aria-live="polite">
    <span>Score <strong>{score}</strong></span>
    <span>Best <strong>{save.best}</strong></span>
  </p>

  <div class="field">
    <GameCanvas
      bind:this={canvas}
      width={FIELD.width}
      height={FIELD.height}
      label="Play area"
      description="Steer the blue square onto the yellow one"
      {draw}
    />
    {#if !started}
      <div class="start">
        <p>Catch the yellow squares</p>
        <Button variant="primary" onclick={() => (started = true)}>Start</Button>
        <KeyHints
          hints={[
            {
              keys: (['up', 'left', 'down', 'right'] as const).map((a) => app.keyLabel(a)),
              label: 'Move',
            },
            { keys: [app.keyLabel('action')], label: 'Boost' },
            { keys: [app.keyLabel('pause')], label: 'Pause' },
          ]}
        />
      </div>
    {/if}
  </div>

  <TouchPad actionLabel="Boost" />

  <div class="options">
    <Slider label="Speed" min={80} max={320} step={20} bind:value={save.speed} oninput={persist} />
    <Button onclick={restart}>New game</Button>
  </div>
</div>

<style>
  .game {
    display: grid;
    gap: var(--space-md);
    --chrome-height: 18rem;
  }

  .score {
    display: flex;
    justify-content: center;
    gap: var(--space-xl);
    margin: 0;
    color: var(--text-muted);
  }

  strong {
    color: var(--text);
    font: 600 var(--text-size-heading) / 1 var(--font-display);
    font-variant-numeric: tabular-nums;
  }

  .field {
    position: relative;
  }

  /* The start screen is part of the play area, not a dialog. */
  .start {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: var(--space-sm);
    padding: var(--space-sm);
    color: #ededed;
    text-align: center;
    --text: #ededed;
    --text-muted: #b9c7d1;
  }

  .start p {
    margin: 0;
    font-weight: 600;
  }

  .options {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    justify-content: center;
    gap: var(--space-md);
  }

  .options :global(.slider) {
    width: min(100%, 240px);
  }
</style>

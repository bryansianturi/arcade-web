<script lang="ts">
  import { tick } from 'svelte';
  import { useApp } from '../../framework/app';
  import { toField } from '../../framework/canvas';
  import { DIRECTIONS, clickFocused, moveFocus } from '../../framework/focus';
  import { isRecord, type Doc } from '../../framework/storage';
  import Button from '../../framework/ui/Button.svelte';
  import GameCanvas from '../../framework/ui/GameCanvas.svelte';
  import HelpButton from '../../framework/ui/HelpButton.svelte';
  import Segmented from '../../framework/ui/Segmented.svelte';
  import { FIELD, drawBoard, squareAt } from './draw';
  import { LEVELS } from './engine';
  import { PROMOTIONS, colorOf, squareName } from './logic';
  import Piece from './Piece.svelte';
  import { NAMES, PIECE_COLORS, type Kind } from './pieces';
  import { ChessSession, status, type Saved, type ThinkRequest } from './session';

  const app = useApp();
  /** The computer never answers instantly: it feels better. */
  const MIN_THINK_MS = 450;
  const MODES = [
    { value: 'two', label: '2 players' },
    { value: 'cpu', label: 'vs Computer' },
  ] as const;
  const LEVEL_OPTIONS = LEVELS.map((value) => ({
    value,
    label: value[0]!.toUpperCase() + value.slice(1),
  }));
  const SIDES = [
    { value: 'w', label: 'Play White' },
    { value: 'b', label: 'Play Black' },
  ] as const;

  const saveDoc: Doc<Saved> = {
    version: 1,
    fallback: () => ({ moves: [], vsCpu: true, level: 'medium', human: 'w' }),
    parse(data) {
      if (!isRecord(data)) return undefined;
      const base = this.fallback();
      return {
        moves: Array.isArray(data.moves) ? data.moves.filter((m) => typeof m === 'string') : [],
        vsCpu: typeof data.vsCpu === 'boolean' ? data.vsCpu : base.vsCpu,
        level: LEVELS.find((level) => level === data.level) ?? base.level,
        human: data.human === 'b' ? 'b' : 'w',
      };
    },
  };

  /** An answer waiting for the pause menu to close. */
  let waiting: (() => void) | undefined;

  function deliver() {
    if (app.paused || !waiting) return;
    const answer = waiting;
    waiting = undefined;
    answer();
    sync();
  }

  function think(request: ThinkRequest, reply: (move: string | null) => void) {
    const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    const started = Date.now();
    let delay: ReturnType<typeof setTimeout>;
    worker.onmessage = ({ data }: MessageEvent<string | null>) => {
      delay = setTimeout(
        () => {
          waiting = () => reply(data);
          deliver();
        },
        Math.max(0, MIN_THINK_MS - (Date.now() - started)),
      );
    };
    // Thrown on the page, so the framework's crash dialog shows it.
    worker.onerror = (event) => {
      throw new Error(`The chess engine failed: ${event.message}`);
    };
    worker.postMessage(request);
    return () => {
      worker.terminate(); // the way to stop a search
      clearTimeout(delay);
      waiting = undefined;
    };
  }

  const session = new ChessSession(
    {
      think,
      unlock: (id) => app.unlock(id),
      save: (data) => app.save(saveDoc, data),
    },
    app.load(saveDoc),
  );

  /** The square under the keyboard cursor, once the keyboard is used. */
  let cursor = 12; // e2
  let keyboard = false;
  let drag: { from: number; x: number; y: number } | undefined;
  /** Whether the pressed square was already selected, so a second click lets go. */
  let again = false;

  function describe(sq: number): string {
    const piece = session.position.board[sq]!;
    if (piece === '.') return `${squareName(sq)}, empty`;
    const color = colorOf(piece) === 'w' ? 'white' : 'black';
    return `${squareName(sq)}, ${color} ${NAMES[piece.toLowerCase() as Kind]}`;
  }

  function snapshot() {
    const pairs = [];
    for (let i = 0; i < session.sans.length; i += 2) pairs.push(session.sans.slice(i, i + 2));
    const sq = cursor;
    const target = session.targets.some((m) => m.end === sq);
    return {
      ...status(session),
      ...session.settings,
      turn: session.position.turn,
      pairs,
      count: session.sans.length,
      promotion: session.promotion.map((m) => m.promotion),
      won: session.result?.winner === session.settings.human && session.settings.vsCpu,
      spoken: keyboard
        ? `${describe(sq)}${sq === session.selected ? ', selected' : target ? ', can move here' : ''}`
        : '',
      announced: session.sans.length
        ? `${session.sans.length % 2 ? 'White' : 'Black'}: ${session.sans.at(-1)}`
        : '',
    };
  }

  let view = $state.raw(snapshot());
  let canvas: GameCanvas;
  let area: HTMLElement;
  let history: HTMLElement;
  let picker: HTMLElement | undefined = $state();

  function sync() {
    const before = view.count;
    view = snapshot();
    canvas?.redraw();
    if (view.count === before) return;
    void tick().then(() => (history.scrollTop = history.scrollHeight));
  }

  function act(command: () => void) {
    command();
    sync();
  }

  function pointerField(event: PointerEvent) {
    const shown = area.querySelector('canvas')!.getBoundingClientRect();
    return toField(event.clientX, event.clientY, shown, FIELD);
  }

  function down(event: PointerEvent) {
    if (event.button !== 0 || session.promotion.length) return;
    // Or the click would then take the focus from the promotion picker it opens.
    event.preventDefault();
    keyboard = false;
    const point = pointerField(event);
    const sq = squareAt(point.x, point.y, session.flipped);
    if (sq === undefined) return act(() => session.deselect());
    again = session.selected === sq;
    act(() => {
      session.click(sq);
      if (session.selected === sq) {
        drag = { from: sq, ...point };
        area.setPointerCapture(event.pointerId);
      }
    });
  }

  function move(event: PointerEvent) {
    if (!drag) return;
    drag = { from: drag.from, ...pointerField(event) };
    canvas.redraw();
  }

  function up(event: PointerEvent) {
    if (!drag) return;
    const { from } = drag;
    drag = undefined;
    const point = pointerField(event);
    const sq = squareAt(point.x, point.y, session.flipped);
    act(() => {
      if (sq !== undefined && sq !== from) session.click(sq);
      else if (again) session.deselect();
    });
  }

  app.onAction(({ action, pressed, repeat, source }) => {
    if (action === 'pause') {
      if (!session.promotion.length) return false;
      if (pressed && !repeat) act(() => session.deselect()); // closes the picker
      return true;
    }
    if (!pressed) return true;
    if (session.promotion.length && picker) {
      if (action !== 'action') moveFocus(picker, action === 'up' || action === 'left' ? -1 : 1);
      else if (source !== 'keyboard') clickFocused();
      return true;
    }
    if (!keyboard)
      keyboard = true; // the first press only shows the cursor
    else if (action !== 'action') {
      const sign = session.flipped ? -1 : 1;
      const [dx, dy] = DIRECTIONS[action];
      const clamp = (v: number) => Math.max(0, Math.min(7, v));
      const file = clamp((cursor % 8) + dx * sign);
      cursor = clamp(Math.floor(cursor / 8) - dy * sign) * 8 + file;
    } else if (!repeat) session.click(cursor);
    sync();
    return true;
  });

  app.onRestart(() => act(() => session.newGame()));

  function shortcut(event: KeyboardEvent) {
    if (app.paused || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const letter = event.key.toLowerCase();
    if (session.promotion.length) {
      if (PROMOTIONS.includes(letter) && letter.length === 1) act(() => session.promote(letter));
    } else if (letter === 'u') act(() => session.undo());
    else if (letter === 'f') act(() => session.flip());
  }

  $effect(() => {
    if (!app.paused) deliver();
  });
  $effect(() => () => session.destroy());
  // A resumed game opens at its latest move.
  $effect(() => void (history.scrollTop = history.scrollHeight));

  const focusFirst = (panel: HTMLElement) => panel.querySelector('button')?.focus();

  function draw(context: CanvasRenderingContext2D) {
    drawBoard(context, {
      position: session.position,
      flipped: session.flipped,
      selected: session.selected,
      targets: session.targets,
      cursor: keyboard ? cursor : undefined,
      drag,
    });
  }
</script>

<svelte:window onkeydown={shortcut} />

<div class="chess keys">
  <div class="status">
    <span class="turn" class:black={view.turn === 'b'} aria-hidden="true"></span>
    <div role="status">
      <h2 class:won={view.won}>{view.title}</h2>
      <p>{view.detail}</p>
    </div>
    <HelpButton
      hints={[
        {
          keys: (['up', 'left', 'down', 'right'] as const).map((a) => app.keyLabel(a)),
          label: 'Choose a square',
        },
        { keys: [app.keyLabel('action')], label: 'Pick up and move' },
        { keys: ['U'], label: 'Undo' },
        { keys: ['F'], label: 'Flip' },
        { keys: [app.keyLabel('pause')], label: 'Menu' },
      ]}
    />
  </div>

  <div class="board">
    <!-- The board is drawn; keys move a cursor over it and each square is read out. -->
    <div
      class="area"
      role="presentation"
      bind:this={area}
      onpointerdown={down}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={() => act(() => (drag = undefined))}
    >
      <GameCanvas
        bind:this={canvas}
        width={FIELD.width}
        height={FIELD.height}
        label="Chess board"
        description="Click or drag a piece, or use the arrow keys and Space"
        {draw}
      />
    </div>
    {#if view.promotion.length}
      <div class="promotion">
        <div class="card" bind:this={picker} {@attach focusFirst}>
          <h3>Promote to</h3>
          <div class="choices">
            {#each view.promotion as piece (piece)}
              <Button
                aria-label={NAMES[piece as Kind]}
                onclick={() => act(() => session.promote(piece))}
              >
                <svg viewBox="-50 -52 100 100" width="48" height="48" aria-hidden="true">
                  <Piece kind={piece as Kind} {...PIECE_COLORS[view.turn]} />
                </svg>
              </Button>
            {/each}
          </div>
          <Button variant="ghost" onclick={() => act(() => session.deselect())}>Cancel</Button>
        </div>
      </div>
    {/if}
    <p class="visually-hidden" aria-live="polite">{view.spoken}</p>
    <p class="visually-hidden" aria-live="polite">{view.announced}</p>
  </div>

  <div class="actions">
    <Button onclick={() => act(() => session.undo())} disabled={view.count === 0}>Undo</Button>
    <Button onclick={() => act(() => session.flip())}>Flip</Button>
    <Button variant="primary" onclick={() => act(() => session.newGame())}>New game</Button>
  </div>

  <ol class="history" bind:this={history} aria-label="Moves">
    {#each view.pairs as pair, i (i)}
      <li>
        <span class="number">{i + 1}.</span>
        {#each pair as san, j (j)}
          <span class:latest={i * 2 + j === view.count - 1}>{san}</span>
        {/each}
      </li>
    {/each}
  </ol>

  <div class="options">
    <Segmented
      legend="Opponent"
      hideLegend
      options={MODES}
      value={view.vsCpu ? 'cpu' : 'two'}
      onchange={(mode) => act(() => session.setMode(mode === 'cpu'))}
    />
    {#if view.vsCpu}
      <Segmented
        legend="Level"
        hideLegend
        options={LEVEL_OPTIONS}
        value={view.level}
        onchange={(level) => act(() => session.setLevel(level))}
      />
      <Segmented
        legend="Side"
        hideLegend
        options={SIDES}
        value={view.human}
        onchange={(side) => act(() => session.setSide(side))}
      />
    {/if}
  </div>
</div>

<style>
  .chess {
    --chrome-height: 7rem;
    --board: min(100%, calc((100dvh - var(--chrome-height)) * 1));
    display: grid;
    grid-template-areas: 'board status' 'board actions' 'board history' 'board options';
    grid-template-columns: minmax(0, 1fr) 340px;
    grid-template-rows: auto auto minmax(80px, 1fr) auto;
    column-gap: var(--space-xl);
    row-gap: var(--space-md);
  }

  .status {
    grid-area: status;
    display: flex;
    align-items: center;
    gap: var(--space-sm);
  }

  .status div {
    flex: 1;
  }

  /* A disc in the color of the side to move. */
  .turn {
    flex: none;
    width: 20px;
    height: 20px;
    border: 2px solid #543a28;
    border-radius: 50%;
    background: #fdf7eb;
  }

  .turn.black {
    border-color: #e0c8a8;
    background: #32241d;
  }

  h2 {
    font-size: var(--text-size-heading);
  }

  h2.won {
    color: var(--success-text);
  }

  p {
    margin: 0;
    color: var(--text-muted);
  }

  .board {
    grid-area: board;
    position: relative;
    align-self: start;
    width: var(--board);
    justify-self: center;
  }

  .area {
    touch-action: none;
    user-select: none;
  }

  .promotion {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    border-radius: var(--radius-md);
    background: var(--overlay);
  }

  .card {
    display: grid;
    justify-items: center;
    gap: var(--space-sm);
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--surface);
  }

  h3 {
    font-size: var(--text-size-title);
  }

  .choices {
    display: grid;
    grid-template-columns: repeat(4, 64px);
    gap: var(--space-sm);
  }

  .choices :global(.button) {
    height: 64px;
    padding: 0;
  }

  .actions {
    grid-area: actions;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--space-sm);
    padding-bottom: var(--space-xs);
  }

  .actions :global(.button) {
    padding-inline: var(--space-xs);
    white-space: nowrap;
  }

  .history {
    grid-area: history;
    min-height: 80px;
    margin: 0;
    padding: var(--space-sm) var(--space-md);
    overflow-y: auto;
    border-radius: var(--radius-md);
    background: var(--slot);
    box-shadow: inset 0 2px 4px var(--shadow);
    font-variant-numeric: tabular-nums;
    list-style: none;
    contain: size; /* scroll rather than stretch the layout */
  }

  .history li {
    display: grid;
    grid-template-columns: 3ch 1fr 1fr;
    gap: var(--space-sm);
  }

  .number {
    color: var(--text-muted);
  }

  .latest {
    justify-self: start;
    padding-inline: var(--space-xs);
    border-radius: var(--radius-sm);
    background: var(--surface-hover);
    font-weight: 600;
  }

  .options {
    grid-area: options;
    display: grid;
    justify-items: start;
    gap: var(--space-md);
    padding-bottom: var(--space-xs);
  }

  /* Upright and narrow: status, board, then everything else. */
  @media (max-width: 800px) and (orientation: portrait), (max-width: 560px) {
    .chess {
      --chrome-height: 12rem;
      grid-template-areas: 'status' 'board' 'actions' 'history' 'options';
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: none;
    }

    .history {
      height: 110px;
    }

    .options {
      justify-items: center;
    }

    h2 {
      font-size: var(--text-size-title);
    }

    .choices {
      grid-template-columns: repeat(4, 56px);
    }

    .choices :global(.button) {
      height: 56px;
    }
  }

  /* A phone on its side: a smaller panel beside a board as tall as the screen. */
  @media (orientation: landscape) and (max-height: 560px) {
    .chess {
      --chrome-height: 6rem;
      grid-template-columns: minmax(0, auto) minmax(0, 1fr);
      column-gap: var(--space-md);
    }

    .board {
      width: calc(100dvh - var(--chrome-height));
    }

    h2 {
      font-size: var(--text-size-title);
    }

    .history {
      height: 90px;
    }
  }
</style>

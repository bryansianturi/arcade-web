/** A game of chess on the page: selection, promotion, the computer, saving. No DOM. */
import type { Level } from './engine';
import {
  PROMOTIONS,
  Position,
  colorOf,
  moveFromUci,
  sameMove,
  uci,
  type Color,
  type Move,
  type Outcome,
} from './logic';

export interface Settings {
  vsCpu: boolean;
  level: Level;
  /** The player's side against the computer. */
  human: Color;
}

export interface Saved extends Settings {
  /** The unfinished game; empty once it has ended. */
  moves: string[];
}

export interface ThinkRequest {
  moves: string[];
  level: Level;
}

export interface SessionHost {
  /** Search for a move and reply later. Returns a function that stops the search. */
  think(request: ThinkRequest, reply: (move: string | null) => void): () => void;
  save(data: Saved): void;
  unlock(id: string): void;
}

export class ChessSession {
  position = Position.fromFen();
  sans: string[] = [];
  selected: number | null = null;
  targets: Move[] = [];
  /** The choices while the promotion picker is open. */
  promotion: Move[] = [];
  result: Outcome | null = null;
  thinking = false;
  flipped: boolean;
  settings: Settings;
  /** Changes whenever a running search stops mattering. */
  #generation = 0;
  #cancel: (() => void) | undefined;

  constructor(
    private readonly host: SessionHost,
    saved: Saved,
  ) {
    const { moves, ...settings } = saved;
    this.settings = settings;
    this.flipped = settings.human === 'b';
    try {
      for (const text of moves) this.#apply(moveFromUci(text), false);
    } catch (error) {
      console.warn('The saved game is unreadable:', error);
      this.#reset();
      this.#save();
    }
    this.#maybeThink();
  }

  get humanToMove(): boolean {
    const { vsCpu, human } = this.settings;
    return this.result === null && (!vsCpu || this.position.turn === human);
  }

  #reset(): void {
    this.#stop();
    this.position = Position.fromFen();
    this.sans = [];
    this.result = null;
    this.deselect();
  }

  newGame(): void {
    this.#reset();
    this.#save();
    this.#maybeThink();
  }

  setMode(vsCpu: boolean): void {
    this.#stop();
    this.settings.vsCpu = vsCpu;
    this.#save();
    this.#maybeThink();
  }

  setLevel(level: Level): void {
    this.settings.level = level;
    this.#save();
  }

  setSide(human: Color): void {
    this.settings.human = human;
    this.flipped = human === 'b';
    this.newGame();
  }

  flip(): void {
    this.flipped = !this.flipped;
  }

  /** Against the computer, take back its reply as well as your move. */
  undo(): void {
    const played = this.position.history.length;
    if (!played) return;
    this.#stop();
    const { vsCpu, human } = this.settings;
    const plies = vsCpu && this.position.turn === human && played >= 2 ? 2 : 1;
    for (let i = 0; i < plies; i++) {
      this.position.pop();
      this.sans.pop();
    }
    this.result = null;
    this.deselect();
    this.#save();
    this.#maybeThink();
  }

  deselect(): void {
    this.selected = null;
    this.targets = [];
    this.promotion = [];
  }

  /** Select a piece, or move the selected piece to `sq`. */
  click(sq: number): void {
    if (this.promotion.length || !this.humanToMove) return;
    const options = this.targets.filter((m) => m.end === sq);
    if (options.length === 1) this.#play(options[0]!);
    else if (options.length > 1) {
      const rank = (m: Move) => PROMOTIONS.indexOf(m.promotion);
      this.promotion = options.sort((a, b) => rank(a) - rank(b));
    } else {
      const piece = this.position.board[sq]!;
      if (piece !== '.' && colorOf(piece) === this.position.turn) {
        this.selected = sq;
        this.targets = this.position.legalFrom(sq);
      } else this.deselect();
    }
  }

  promote(piece: string): void {
    const move = this.promotion.find((m) => m.promotion === piece);
    if (move) this.#play(move);
  }

  destroy(): void {
    this.#stop();
  }

  #play(move: Move): void {
    this.#apply(move, true);
    this.#save();
    this.#maybeThink();
  }

  #apply(move: Move, announce: boolean): void {
    if (!this.position.legalMoves().some((m) => sameMove(m, move))) {
      throw new Error(`Illegal move ${uci(move)}`);
    }
    const { vsCpu, human, level } = this.settings;
    const mine = !vsCpu || this.position.turn === human;
    this.sans.push(this.position.san(move));
    this.position.push(move);
    this.deselect();
    this.result = this.position.outcome();
    // Replaying a saved game announces nothing.
    if (!announce) return;
    if (move.promotion && mine) this.host.unlock('promote');
    if (this.result && vsCpu && this.result.winner === human) {
      this.host.unlock('win');
      if (level === 'hard') this.host.unlock('win_hard');
    }
  }

  #save(): void {
    const moves = this.result ? [] : this.position.history.map(uci);
    this.host.save({ ...this.settings, moves });
  }

  #stop(): void {
    this.#generation += 1;
    this.thinking = false;
    this.#cancel?.();
    this.#cancel = undefined;
  }

  #maybeThink(): void {
    const { vsCpu, human, level } = this.settings;
    if (!vsCpu || this.result || this.position.turn === human || this.thinking) return;
    this.thinking = true;
    const generation = this.#generation;
    const request = { moves: this.position.history.map(uci), level };
    this.#cancel = this.host.think(request, (text) => {
      if (generation !== this.#generation) return;
      this.#stop();
      if (text) this.#play(moveFromUci(text));
    });
  }
}

const name = (color: Color) => (color === 'w' ? 'White' : 'Black');
const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);

export function status(session: ChessSession): { title: string; detail: string } {
  const { result, position, settings } = session;
  if (result) {
    const reason = capital(result.reason);
    if (!result.winner) return { title: 'Draw', detail: reason };
    const winner = `${name(result.winner)} wins`;
    if (!settings.vsCpu) return { title: winner, detail: reason };
    const title = result.winner === settings.human ? 'You win' : 'Computer wins';
    return { title, detail: `${reason}, ${winner}` };
  }
  const side = name(position.turn);
  if (session.thinking) return { title: 'Thinking…', detail: `${side} (computer) to move` };
  const check = position.inCheck() ? ', in check' : '';
  return settings.vsCpu
    ? { title: 'Your move', detail: `${side} to move${check}` }
    : { title: `${side} to move`, detail: `Move ${position.fullmove}${check}` };
}

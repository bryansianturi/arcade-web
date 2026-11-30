// The behaviour of apps/chess/app.py: its one app test plus the rules around the moves.
import { expect, test } from 'vitest';
import { square, uci } from './logic';
import { ChessSession, status, type Saved, type SessionHost, type ThinkRequest } from './session';

function host() {
  const log = {
    asked: [] as ThinkRequest[],
    cancelled: 0,
    saved: [] as Saved[],
    unlocked: [] as string[],
    reply: (() => {}) as (move: string | null) => void,
  };
  const api: SessionHost = {
    think: (request, reply) => {
      log.asked.push(request);
      log.reply = reply;
      return () => void (log.cancelled += 1);
    },
    save: (data) => void log.saved.push(data),
    unlock: (id) => void log.unlocked.push(id),
  };
  return { api, log };
}

const saved = (change: Partial<Saved> = {}): Saved => ({
  moves: [],
  vsCpu: false,
  level: 'medium',
  human: 'w',
  ...change,
});

function start(change: Partial<Saved> = {}) {
  const { api, log } = host();
  return { session: new ChessSession(api, saved(change)), log };
}

const tap = (session: ChessSession, ...squares: string[]) => {
  for (const name of squares) session.click(square(name));
};

test('select a piece and move it', () => {
  const { session } = start();
  tap(session, 'e2');
  expect(session.targets.map((m) => m.end).sort()).toEqual([square('e3'), square('e4')]);
  tap(session, 'e4');
  expect([session.position.board[square('e4')], session.sans]).toEqual(['P', ['e4']]);
});

test('the computer answers, and the game is saved after each move', () => {
  const { session, log } = start({ vsCpu: true, level: 'hard' });
  tap(session, 'e2', 'e4');
  expect([session.thinking, session.humanToMove]).toEqual([true, false]);
  expect(log.asked).toEqual([{ moves: ['e2e4'], level: 'hard' }]);
  tap(session, 'd2'); // not your turn
  expect(session.selected).toBeNull();
  log.reply('e7e5');
  expect([session.thinking, session.sans]).toEqual([false, ['e4', 'e5']]);
  expect(log.saved.at(-1)?.moves).toEqual(['e2e4', 'e7e5']);
});

test('playing Black, the computer moves first', () => {
  const { session, log } = start({ vsCpu: true, human: 'b' });
  expect([session.thinking, session.flipped, log.asked.length]).toEqual([true, true, 1]);
});

test('undo takes back the reply too, and a late answer is ignored', () => {
  const { session, log } = start({ vsCpu: true });
  tap(session, 'e2', 'e4');
  log.reply('e7e5');
  session.undo();
  expect([session.sans, session.humanToMove]).toEqual([[], true]);

  tap(session, 'd2', 'd4');
  const late = log.reply;
  session.undo(); // while it is thinking
  expect([session.thinking, session.sans]).toEqual([false, []]);
  late('e7e5');
  expect(session.sans).toEqual([]);
  expect(log.cancelled).toBeGreaterThan(0);
});

test('a saved game resumes, and a broken one starts afresh', () => {
  const { session } = start({ moves: ['e2e4', 'e7e5'] });
  expect([session.sans, session.position.turn]).toEqual([['e4', 'e5'], 'w']);
  for (const moves of [['e2e5'], ['nonsense'], ['e2e4', 'e2e4']]) {
    const broken = start({ moves });
    expect(broken.session.sans).toEqual([]);
    expect(broken.log.saved.at(-1)?.moves).toEqual([]);
  }
});

test('checkmate ends the game, which is then not resumed', () => {
  const { session, log } = start();
  tap(session, 'f2', 'f3', 'e7', 'e5', 'g2', 'g4', 'd8', 'h4');
  expect(session.result).toEqual({ reason: 'checkmate', winner: 'b' });
  expect(status(session)).toEqual({ title: 'Black wins', detail: 'Checkmate' });
  expect(log.saved.at(-1)?.moves).toEqual([]);
  expect(log.unlocked).toEqual([]); // two players: nobody beat the computer
});

test.each([
  ['medium', ['win']],
  ['hard', ['win', 'win_hard']],
] as const)('beating the computer on %s unlocks %o', (level, unlocked) => {
  const { session, log } = start({ vsCpu: true, level, human: 'b' });
  log.reply('f2f3');
  tap(session, 'e7', 'e5');
  log.reply('g2g4');
  tap(session, 'd8', 'h4');
  expect(status(session).title).toBe('You win');
  expect(log.unlocked).toEqual(unlocked);
});

const PROMOTE = ['a2a4', 'b7b5', 'a4b5', 'a7a6', 'b5a6', 'c8b7', 'a6b7', 'd7d6'];

test('promotion asks which piece, queen first', () => {
  const { session, log } = start({ moves: PROMOTE });
  tap(session, 'b7', 'a8');
  expect(session.promotion.map((m) => m.promotion)).toEqual(['q', 'r', 'b', 'n']);
  tap(session, 'e2'); // the board waits for the choice
  expect(session.promotion).toHaveLength(4);
  session.promote('n');
  expect([session.position.board[square('a8')], session.promotion]).toEqual(['N', []]);
  expect(log.unlocked).toEqual(['promote']);
});

test('promotion can be cancelled', () => {
  const { session } = start({ moves: PROMOTE });
  tap(session, 'b7', 'a8');
  session.deselect();
  expect([session.promotion, session.selected, session.sans.length]).toEqual([[], null, 8]);
});

test('settings are saved; choosing a side starts a new game', () => {
  const { session, log } = start({ moves: ['e2e4'] });
  session.setLevel('easy');
  expect([session.sans.length, log.saved.at(-1)?.level]).toEqual([1, 'easy']);
  session.setMode(true); // Black is to move: the computer takes over
  expect(session.thinking).toBe(true);
  session.setMode(false);
  expect([session.thinking, session.humanToMove]).toEqual([false, true]);
  session.setSide('b');
  expect([session.sans, session.flipped, session.settings.human]).toEqual([[], true, 'b']);
});

test('the status line says whose turn it is, and when in check', () => {
  expect(status(start().session)).toEqual({ title: 'White to move', detail: 'Move 1' });
  const cpu = start({ vsCpu: true }).session;
  expect(status(cpu)).toEqual({ title: 'Your move', detail: 'White to move' });
  tap(cpu, 'e2', 'e4');
  expect(status(cpu)).toEqual({ title: 'Thinking…', detail: 'Black (computer) to move' });
  const check = start({ moves: ['e2e4', 'f7f6', 'd1h5'] }).session;
  expect(status(check).detail).toBe('Move 2, in check');
});

test('leaving stops the search', () => {
  const { session, log } = start({ vsCpu: true, human: 'b' });
  session.destroy();
  log.reply('e2e4');
  expect([log.cancelled, session.position.history.map(uci)]).toEqual([1, []]);
});

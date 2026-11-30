/** Runs the search off the page. The whole game is sent, for the repetition rule. */
import { chooseMove } from './engine';
import { Position, moveFromUci, uci } from './logic';
import type { ThinkRequest } from './session';

self.onmessage = ({ data }: MessageEvent<ThinkRequest>) => {
  const position = Position.fromFen();
  for (const move of data.moves) position.push(moveFromUci(move));
  const move = chooseMove(position, data.level, Math.random, () => performance.now() / 1000);
  self.postMessage(move ? uci(move) : null);
};

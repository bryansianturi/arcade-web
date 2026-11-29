import type { AppContext } from './app';
import { createLoop, type LoopOptions } from './loop';

/** A fixed-step loop that stops while the app is paused and when it closes. */
export function useLoop(app: AppContext, options: LoopOptions): void {
  const loop = createLoop(options);
  $effect(() => {
    if (!app.paused) loop.start();
    return () => loop.stop();
  });
}

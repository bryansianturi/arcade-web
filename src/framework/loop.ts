/** Seconds per simulation step. */
export const STEP = 1 / 120;
export const MAX_STEPS_PER_FRAME = 24;
/** Longer frames (a hitch, a debugger) are cut to this, so physics doesn't jump. */
const MAX_FRAME = 0.1;

/** Turns variable frame times into a whole number of fixed steps. */
export class FixedStep {
  #accumulator = 0;

  constructor(readonly step: number = STEP) {}

  steps(dt: number): number {
    this.#accumulator += dt;
    const count = Math.floor(this.#accumulator / this.step);
    this.#accumulator -= count * this.step;
    return Math.min(count, MAX_STEPS_PER_FRAME);
  }

  /** How far (0 to 1) the frame is into the next step, for interpolation. */
  get alpha(): number {
    return this.#accumulator / this.step;
  }
}

export interface Scheduler {
  request(callback: (ms: number) => void): number;
  cancel(id: number): void;
}

const animationFrames: Scheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (id) => cancelAnimationFrame(id),
};

export interface LoopOptions {
  update: (step: number) => void;
  render: (alpha: number) => void;
  step?: number;
  scheduler?: Scheduler;
}

export interface Loop {
  start(): void;
  stop(): void;
  readonly running: boolean;
}

export function createLoop({
  update,
  render,
  step = STEP,
  scheduler = animationFrames,
}: LoopOptions): Loop {
  let running = false;
  let frame = 0;
  let last: number | null = null;
  let stepper = new FixedStep(step);

  function tick(ms: number): void {
    const dt = last === null ? 0 : Math.min((ms - last) / 1000, MAX_FRAME);
    last = ms;
    for (let n = stepper.steps(dt); n > 0 && running; n--) update(step);
    if (!running) return;
    render(stepper.alpha);
    // Requested last: if update or render throws, the loop ends and the error surfaces.
    if (running) frame = scheduler.request(tick);
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = null; // time spent stopped is not simulated
      stepper = new FixedStep(step);
      frame = scheduler.request(tick);
    },
    stop() {
      running = false;
      scheduler.cancel(frame);
    },
    get running() {
      return running;
    },
  };
}

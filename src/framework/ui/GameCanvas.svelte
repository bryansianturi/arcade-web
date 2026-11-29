<script lang="ts">
  import { createSurface } from '../canvas';

  interface Props {
    /** The play area in logical units; drawing code uses these. */
    width: number;
    height: number;
    label: string;
    description: string;
    draw: (context: CanvasRenderingContext2D) => void;
  }

  let { width, height, label, description, draw }: Props = $props();
  let repaint = () => {};

  export function redraw(): void {
    repaint();
  }

  function surface(canvas: HTMLCanvasElement) {
    const made = createSurface(canvas, { width, height }, (context) => draw(context));
    repaint = made.redraw;
    return made.destroy;
  }
</script>

<!-- The wrapper carries the name and description; the canvas has nothing to tell them. -->
<div role="img" aria-label="{label}. {description}">
  <canvas {@attach surface} style:--ratio={width / height}></canvas>
</div>

<style>
  /* As wide as fits, without being taller than the screen leaves room for. */
  canvas {
    display: block;
    width: min(100%, calc((100dvh - var(--chrome-height, 14rem)) * var(--ratio)));
    min-width: min(100%, 280px);
    aspect-ratio: var(--ratio);
    margin-inline: auto;
    border-radius: var(--radius-md);
    touch-action: none;
  }
</style>

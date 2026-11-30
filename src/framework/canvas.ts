/** Sharp canvases: drawing code uses logical units, the backing store uses screen pixels. */
export interface Size {
  width: number;
  height: number;
}

export function backingSize(cssWidth: number, field: Size, pixelRatio: number) {
  const width = Math.max(1, Math.round(cssWidth * pixelRatio));
  const height = Math.max(1, Math.round((width * field.height) / field.width));
  return { width, height, scale: width / field.width };
}

/** Where a pointer is, in field units, given the canvas's box on the page. */
export function toField(
  clientX: number,
  clientY: number,
  shown: { left: number; top: number; width: number; height: number },
  field: Size,
) {
  return {
    x: ((clientX - shown.left) / shown.width) * field.width,
    y: ((clientY - shown.top) / shown.height) * field.height,
  };
}

/** Keeps `canvas` sharp at its displayed size and repaints whenever that changes. */
export function createSurface(
  canvas: HTMLCanvasElement,
  field: Size,
  paint: (context: CanvasRenderingContext2D) => void,
) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is not available');
  let sized = false;
  const redraw = () => {
    if (sized) paint(context);
  };
  const resize = () => {
    const size = backingSize(canvas.clientWidth, field, window.devicePixelRatio);
    // Assigning width or height clears the canvas, so only do it on a real change.
    if (canvas.width !== size.width) canvas.width = size.width;
    if (canvas.height !== size.height) canvas.height = size.height;
    context.setTransform(size.scale, 0, 0, size.scale, 0, 0);
    sized = true;
    redraw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener('resize', resize); // zoom or a move to another screen
  return {
    redraw,
    destroy() {
      observer.disconnect();
      window.removeEventListener('resize', resize);
    },
  };
}

const STAGE_WARMUP_BY_CANVAS = new WeakMap<HTMLCanvasElement, () => Promise<void>>();

export function registerStageWarmup(canvas: HTMLCanvasElement | undefined | null, fn: () => Promise<void>): () => void {
  if (!canvas || typeof canvas !== "object") return () => {};
  STAGE_WARMUP_BY_CANVAS.set(canvas, fn);
  return () => {
    if (STAGE_WARMUP_BY_CANVAS.get(canvas) === fn) {
      STAGE_WARMUP_BY_CANVAS.delete(canvas);
    }
  };
}

/** Retrieve async GPU shader warmup registered for a stage canvas, if available. */
export function getStageWarmup(canvas?: HTMLCanvasElement | null): (() => Promise<void>) | undefined {
  return canvas ? STAGE_WARMUP_BY_CANVAS.get(canvas) : undefined;
}

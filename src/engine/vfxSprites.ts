/**
 * Pixel-art VFX spritesheet engine for RUNEFORGE: Akademi Kode.
 *
 * Asset credit: PVFX Foundry 1.4 (`strict/grid` tier) — CC0 1.0 Universal.
 * Only the 15 curated spritesheets used by the game are bundled in
 * `/assets/vfx/*.png` (~69 KB total).
 */

export type VfxId =
  | 'wall-torch'
  | 'fireflies'
  | 'water-sparkle'
  | 'portal-idle'
  | 'crystal-glow'
  | 'footstep-puff'
  | 'click-ripple'
  | 'waypoint-gold'
  | 'star-burst'
  | 'slime-splat'
  | 'hit-spark'
  | 'lock-unlock'
  | 'arcane-cast'
  | 'quest-complete'
  | 'level-up';

export interface VfxSpec {
  id: VfxId;
  src: string;
  frameWidth: number;
  frameHeight: number;
  pivotX: number;
  pivotY: number;
  frameCount: number;
  frameMs: number;
  loop: boolean;
  columns: 8;
}

export const VFX_REGISTRY: Record<VfxId, VfxSpec> = {
  'wall-torch': {
    id: 'wall-torch',
    src: '/assets/vfx/wall-torch.png',
    frameWidth: 24,
    frameHeight: 40,
    pivotX: 12,
    pivotY: 32,
    frameCount: 12,
    frameMs: 75,
    loop: true,
    columns: 8,
  },
  fireflies: {
    id: 'fireflies',
    src: '/assets/vfx/fireflies.png',
    frameWidth: 96,
    frameHeight: 64,
    pivotX: 48,
    pivotY: 32,
    frameCount: 40,
    frameMs: 80,
    loop: true,
    columns: 8,
  },
  'water-sparkle': {
    id: 'water-sparkle',
    src: '/assets/vfx/water-sparkle.png',
    frameWidth: 96,
    frameHeight: 48,
    pivotX: 48,
    pivotY: 24,
    frameCount: 24,
    frameMs: 80,
    loop: true,
    columns: 8,
  },
  'portal-idle': {
    id: 'portal-idle',
    src: '/assets/vfx/portal-idle.png',
    frameWidth: 64,
    frameHeight: 80,
    pivotX: 32,
    pivotY: 76,
    frameCount: 24,
    frameMs: 80,
    loop: true,
    columns: 8,
  },
  'crystal-glow': {
    id: 'crystal-glow',
    src: '/assets/vfx/crystal-glow.png',
    frameWidth: 32,
    frameHeight: 40,
    pivotX: 16,
    pivotY: 36,
    frameCount: 24,
    frameMs: 80,
    loop: true,
    columns: 8,
  },
  'footstep-puff': {
    id: 'footstep-puff',
    src: '/assets/vfx/footstep-puff.png',
    frameWidth: 38,
    frameHeight: 28,
    pivotX: 28,
    pivotY: 23,
    frameCount: 9,
    frameMs: 60,
    loop: false,
    columns: 8,
  },
  'click-ripple': {
    id: 'click-ripple',
    src: '/assets/vfx/click-ripple.png',
    frameWidth: 37,
    frameHeight: 37,
    pivotX: 18,
    pivotY: 18,
    frameCount: 8,
    frameMs: 60,
    loop: false,
    columns: 8,
  },
  'waypoint-gold': {
    id: 'waypoint-gold',
    src: '/assets/vfx/waypoint-gold.png',
    frameWidth: 48,
    frameHeight: 80,
    pivotX: 24,
    pivotY: 68,
    frameCount: 16,
    frameMs: 75,
    loop: true,
    columns: 8,
  },
  'star-burst': {
    id: 'star-burst',
    src: '/assets/vfx/star-burst.png',
    frameWidth: 40,
    frameHeight: 40,
    pivotX: 20,
    pivotY: 26,
    frameCount: 13,
    frameMs: 60,
    loop: false,
    columns: 8,
  },
  'slime-splat': {
    id: 'slime-splat',
    src: '/assets/vfx/slime-splat.png',
    frameWidth: 64,
    frameHeight: 44,
    pivotX: 32,
    pivotY: 36,
    frameCount: 16,
    frameMs: 70,
    loop: false,
    columns: 8,
  },
  'hit-spark': {
    id: 'hit-spark',
    src: '/assets/vfx/hit-spark.png',
    frameWidth: 64,
    frameHeight: 64,
    pivotX: 32,
    pivotY: 32,
    frameCount: 8,
    frameMs: 80,
    loop: false,
    columns: 8,
  },
  'lock-unlock': {
    id: 'lock-unlock',
    src: '/assets/vfx/lock-unlock.png',
    frameWidth: 48,
    frameHeight: 48,
    pivotX: 24,
    pivotY: 24,
    frameCount: 14,
    frameMs: 60,
    loop: false,
    columns: 8,
  },
  'arcane-cast': {
    id: 'arcane-cast',
    src: '/assets/vfx/arcane-cast.png',
    frameWidth: 64,
    frameHeight: 64,
    pivotX: 32,
    pivotY: 34,
    frameCount: 13,
    frameMs: 70,
    loop: false,
    columns: 8,
  },
  'quest-complete': {
    id: 'quest-complete',
    src: '/assets/vfx/quest-complete.png',
    frameWidth: 80,
    frameHeight: 80,
    pivotX: 40,
    pivotY: 42,
    frameCount: 15,
    frameMs: 70,
    loop: false,
    columns: 8,
  },
  'level-up': {
    id: 'level-up',
    src: '/assets/vfx/level-up.png',
    frameWidth: 64,
    frameHeight: 96,
    pivotX: 32,
    pivotY: 88,
    frameCount: 20,
    frameMs: 70,
    loop: false,
    columns: 8,
  },
};

export interface ActiveVfxInstance {
  id: VfxId;
  x: number;
  y: number;
  startedAtMs: number;
  scale: number;
  flipX?: boolean;
  alpha?: number;
}

/** Pure helper returning the active frame index, or `null` if a one-shot has finished / not started. */
export function getVfxFrameIndex(spec: VfxSpec, elapsedMs: number): number | null {
  if (spec.frameCount <= 0 || spec.frameMs <= 0) return null;
  if (spec.loop) {
    if (elapsedMs < 0) return 0;
    return Math.floor(elapsedMs / spec.frameMs) % spec.frameCount;
  }
  if (elapsedMs < 0) return null;
  const idx = Math.floor(elapsedMs / spec.frameMs);
  return idx >= spec.frameCount ? null : idx;
}

/** Pure helper computing the row-major 8-column source rectangle inside a grid spritesheet. */
export function getVfxSourceRect(
  spec: VfxSpec,
  frameIndex: number
): { sx: number; sy: number; sw: number; sh: number } {
  const safeIdx = Math.max(0, Math.min(spec.frameCount - 1, Math.floor(frameIndex)));
  return {
    sx: (safeIdx % spec.columns) * spec.frameWidth,
    sy: Math.floor(safeIdx / spec.columns) * spec.frameHeight,
    sw: spec.frameWidth,
    sh: spec.frameHeight,
  };
}

/** Pure helper aligning a frame's pivot coordinate onto screen `(anchorX, anchorY)`. */
export function getVfxDrawRect(
  spec: VfxSpec,
  anchorX: number,
  anchorY: number,
  scale: number
): { dx: number; dy: number; dw: number; dh: number } {
  return {
    dx: Math.floor(anchorX - spec.pivotX * scale),
    dy: Math.floor(anchorY - spec.pivotY * scale),
    dw: Math.ceil(spec.frameWidth * scale),
    dh: Math.ceil(spec.frameHeight * scale),
  };
}

/* ===========================
   Browser Image Cache & Renderer
   =========================== */

const imageCache = new Map<VfxId, HTMLImageElement>();
const loadedFlags = new Set<VfxId>();

export function ensureVfxLoaded(id: VfxId): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return null;
  }
  const existing = imageCache.get(id);
  if (existing) {
    return loadedFlags.has(id) ? existing : null;
  }
  const spec = VFX_REGISTRY[id];
  const img = new Image();
  img.onload = () => {
    loadedFlags.add(id);
  };
  img.src = spec.src;
  imageCache.set(id, img);
  return null;
}

export function preloadAllVfx(): void {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  (Object.keys(VFX_REGISTRY) as VfxId[]).forEach((id) => {
    ensureVfxLoaded(id);
  });
}

export function drawVfxFrame(
  ctx: CanvasRenderingContext2D,
  id: VfxId,
  anchorX: number,
  anchorY: number,
  scale: number,
  elapsedMs: number,
  opts?: { flipX?: boolean; alpha?: number }
): boolean {
  const spec = VFX_REGISTRY[id];
  const img = ensureVfxLoaded(id);
  if (!img) return false;

  const frameIdx = getVfxFrameIndex(spec, elapsedMs);
  if (frameIdx === null) return false;

  const src = getVfxSourceRect(spec, frameIdx);
  const dst = getVfxDrawRect(spec, anchorX, anchorY, scale);

  ctx.imageSmoothingEnabled = false;
  const needSave = Boolean(opts?.flipX || (opts?.alpha !== undefined && opts.alpha !== 1));
  if (needSave) {
    ctx.save();
    if (opts?.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    if (opts?.flipX) {
      ctx.translate(anchorX, anchorY);
      ctx.scale(-1, 1);
      ctx.drawImage(
        img,
        src.sx,
        src.sy,
        src.sw,
        src.sh,
        Math.floor(-spec.pivotX * scale),
        Math.floor(-spec.pivotY * scale),
        dst.dw,
        dst.dh
      );
      ctx.restore();
      return true;
    }
  }

  ctx.drawImage(img, src.sx, src.sy, src.sw, src.sh, dst.dx, dst.dy, dst.dw, dst.dh);

  if (needSave) ctx.restore();
  return true;
}

/** Draws all live VFX instances and removes expired one-shots in place. */
export function drawAndPruneVfx(
  ctx: CanvasRenderingContext2D,
  list: ActiveVfxInstance[],
  nowMs: number,
  toScreen: (wx: number, wy: number) => { x: number; y: number },
  scaleMul = 1
): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const inst = list[i];
    const spec = VFX_REGISTRY[inst.id];
    const elapsed = nowMs - inst.startedAtMs;
    if (!spec.loop && elapsed >= spec.frameCount * spec.frameMs) {
      list.splice(i, 1);
      continue;
    }
    const pos = toScreen(inst.x, inst.y);
    drawVfxFrame(ctx, inst.id, pos.x, pos.y, inst.scale * scaleMul, elapsed, {
      flipX: inst.flipX,
      alpha: inst.alpha,
    });
  }
}

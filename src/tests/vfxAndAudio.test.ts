import { describe, expect, it } from 'vitest';
import { audio } from '../engine/audio';
import {
  getVfxDrawRect,
  getVfxFrameIndex,
  getVfxSourceRect,
  VFX_REGISTRY,
  VfxId,
} from '../engine/vfxSprites';

const EXPECTED_VFX_IDS: VfxId[] = [
  'wall-torch',
  'fireflies',
  'water-sparkle',
  'portal-idle',
  'crystal-glow',
  'footstep-puff',
  'click-ripple',
  'waypoint-gold',
  'star-burst',
  'slime-splat',
  'hit-spark',
  'lock-unlock',
  'arcane-cast',
  'quest-complete',
  'level-up',
];

describe('VFX Sprite Registry & Audio SFX Engine', () => {
  it('registers all 15 curated VFX sheets with valid dimensions, pivots, and asset paths', () => {
    expect(Object.keys(VFX_REGISTRY).sort()).toEqual([...EXPECTED_VFX_IDS].sort());
    for (const id of EXPECTED_VFX_IDS) {
      const spec = VFX_REGISTRY[id];
      expect(spec.id).toBe(id);
      expect(spec.src).toBe(`/assets/vfx/${id}.png`);
      expect(spec.columns).toBe(8);
      expect(spec.frameWidth).toBeGreaterThan(0);
      expect(spec.frameHeight).toBeGreaterThan(0);
      expect(spec.frameCount).toBeGreaterThan(0);
      expect(spec.frameMs).toBeGreaterThan(0);
      expect(spec.pivotX).toBeGreaterThanOrEqual(0);
      expect(spec.pivotX).toBeLessThanOrEqual(spec.frameWidth);
      expect(spec.pivotY).toBeGreaterThanOrEqual(0);
      expect(spec.pivotY).toBeLessThanOrEqual(spec.frameHeight);
    }
  });

  it('loops looping VFX seamlessly and expires one-shots after total duration', () => {
    const torch = VFX_REGISTRY['wall-torch'];
    expect(torch.loop).toBe(true);
    expect(getVfxFrameIndex(torch, -10)).toBe(0);
    expect(getVfxFrameIndex(torch, 0)).toBe(0);
    expect(getVfxFrameIndex(torch, torch.frameMs * 5)).toBe(5);
    expect(getVfxFrameIndex(torch, torch.frameMs * torch.frameCount)).toBe(0);
    expect(getVfxFrameIndex(torch, torch.frameMs * (torch.frameCount + 3))).toBe(3);

    const portal = VFX_REGISTRY['portal-idle'];
    expect(getVfxFrameIndex(portal, portal.frameMs * 25)).toBe(1);

    const oneShots: VfxId[] = [
      'footstep-puff',
      'click-ripple',
      'star-burst',
      'slime-splat',
      'hit-spark',
      'lock-unlock',
      'arcane-cast',
      'quest-complete',
      'level-up',
    ];
    for (const id of oneShots) {
      const spec = VFX_REGISTRY[id];
      expect(spec.loop).toBe(false);
      expect(getVfxFrameIndex(spec, -1)).toBeNull();
      expect(getVfxFrameIndex(spec, 0)).toBe(0);
      expect(getVfxFrameIndex(spec, spec.frameMs * (spec.frameCount - 1))).toBe(
        spec.frameCount - 1
      );
      expect(getVfxFrameIndex(spec, spec.frameMs * spec.frameCount)).toBeNull();
    }
  });

  it('maps row-major 8-column source rects and pivot-aligned draw rects accurately', () => {
    const spec = VFX_REGISTRY['wall-torch'];
    expect(getVfxSourceRect(spec, 0)).toEqual({ sx: 0, sy: 0, sw: 24, sh: 40 });
    expect(getVfxSourceRect(spec, 7)).toEqual({ sx: 168, sy: 0, sw: 24, sh: 40 });
    expect(getVfxSourceRect(spec, 8)).toEqual({ sx: 0, sy: 40, sw: 24, sh: 40 });
    expect(getVfxSourceRect(spec, 11)).toEqual({ sx: 72, sy: 40, sw: 24, sh: 40 });

    // Pivot [12, 32] anchored at (100, 200) with scale 2 -> dx=76, dy=136, dw=48, dh=80
    expect(getVfxDrawRect(spec, 100, 200, 2)).toEqual({
      dx: 76,
      dy: 136,
      dw: 48,
      dh: 80,
    });
  });

  it('runs every RPG SFX method safely in headless Node and toggles mute cleanly', () => {
    const initial = audio.isMuted();
    audio.setMuted(false);
    expect(audio.isMuted()).toBe(false);

    expect(() => {
      audio.playClick();
      audio.playStep('grass');
      audio.playStep('dirt');
      audio.playStep('stone');
      audio.playTurn();
      audio.playCollect();
      audio.playAttack();
      audio.playSwitch();
      audio.playBump();
      audio.playBuy();
      audio.playVictory();
      audio.playLevelUp();
      audio.playAchievement();
      audio.playOpenPanel();
      audio.playClosePanel();
      audio.playDialogueBlip('aldric');
      audio.playDialogueBlip('pip');
      audio.playDialogueBlip('lira');
      audio.playDialogueBlip('bram');
      audio.playDialogueBlip();
      audio.playPortalEnter();
      audio.playCastStart();
      audio.playEquip();
      audio.playHint();
      audio.playError();
      audio.playMoveOrder();
    }).not.toThrow();

    audio.setMuted(true);
    expect(audio.isMuted()).toBe(true);
    audio.playClick();
    audio.setMuted(initial);
  });

  it('defaults SFX enabled at 70% volume and clamps/persists changes safely', () => {
    const prevEnabled = audio.isSfxEnabled();
    const prevVol = audio.getSfxVolume();

    expect(prevEnabled).toBe(true);
    expect(prevVol).toBeCloseTo(0.7, 2);

    audio.setSfxVolume(-0.5);
    expect(audio.getSfxVolume()).toBe(0);
    audio.setSfxVolume(1.8);
    expect(audio.getSfxVolume()).toBe(1);
    audio.setSfxVolume(0.55);
    expect(audio.getSfxVolume()).toBeCloseTo(0.55, 2);

    audio.setSfxEnabled(false);
    expect(audio.isSfxEnabled()).toBe(false);
    expect(() => audio.playClick()).not.toThrow();

    audio.setSfxEnabled(prevEnabled);
    audio.setSfxVolume(prevVol);
  });
});

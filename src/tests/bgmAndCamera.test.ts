import { describe, expect, it } from 'vitest';
import { bgm, BGM_TRACKS, resolveBgmTrack } from '../engine/bgmManager';
import {
  applyCameraPan,
  clampCamera,
  computeWorldTileSize,
  getFollowCameraTarget,
  isDragGesture,
  stepCameraFollow,
} from '../engine/camera';

describe('Contextual BGM Manager', () => {
  it('registers all 5 TomMusic tracks with valid MP3 paths and balanced gain', () => {
    const ids = ['journey', 'exploration', 'magic-forest', 'battle', 'safe-space'] as const;
    for (const id of ids) {
      expect(BGM_TRACKS[id].id).toBe(id);
      expect(BGM_TRACKS[id].src).toBe(`/assets/music/${id}.mp3`);
      expect(BGM_TRACKS[id].baseGain).toBeGreaterThan(0);
      expect(BGM_TRACKS[id].baseGain).toBeLessThanOrEqual(1);
    }
  });

  it('selects the right track for every screen, zone, and modal context', () => {
    expect(resolveBgmTrack({ screen: 'title', activeModal: null })).toBe('journey');
    expect(resolveBgmTrack({ screen: 'creator', activeModal: null })).toBe('journey');
    expect(
      resolveBgmTrack({ screen: 'prologue', prologueSceneId: 'aethel_golden', activeModal: null })
    ).toBe('journey');
    expect(
      resolveBgmTrack({ screen: 'prologue', prologueSceneId: 'glitch_outbreak', activeModal: null })
    ).toBe('magic-forest');
    expect(
      resolveBgmTrack({ screen: 'world', epilogueOpen: true, activeModal: null, zoneName: 'Hutan Rune & Reruntuhan' })
    ).toBe('journey');

    // Overworld zones
    expect(
      resolveBgmTrack({ screen: 'world', activeModal: null, zoneName: 'Alun-Alun Desa Akademi' })
    ).toBe('exploration');
    expect(
      resolveBgmTrack({ screen: 'world', activeModal: null, zoneName: 'Taman Pelatihan Familiar' })
    ).toBe('exploration');
    expect(
      resolveBgmTrack({ screen: 'world', activeModal: null, zoneName: 'Halaman Akademi Rune' })
    ).toBe('safe-space');
    expect(
      resolveBgmTrack({ screen: 'world', activeModal: null, zoneName: 'Toko Curios Pip' })
    ).toBe('safe-space');
    expect(
      resolveBgmTrack({ screen: 'world', activeModal: null, zoneName: 'Hutan Rune & Reruntuhan' })
    ).toBe('magic-forest');

    // Modals override zone mood appropriately
    expect(
      resolveBgmTrack({ screen: 'world', activeModal: 'shop', zoneName: 'Alun-Alun Desa Akademi' })
    ).toBe('safe-space');
    expect(
      resolveBgmTrack({ screen: 'world', activeModal: null, grimoireOpen: true, zoneName: 'Hutan Rune & Reruntuhan' })
    ).toBe('safe-space');
    expect(
      resolveBgmTrack({
        screen: 'world',
        activeModal: 'arena',
        arenaQuestHasEnemies: false,
        arenaQuestIsSandbox: false,
      })
    ).toBe('exploration');
    expect(
      resolveBgmTrack({
        screen: 'world',
        activeModal: 'arena',
        arenaQuestHasEnemies: true,
        arenaQuestIsSandbox: false,
      })
    ).toBe('battle');
    expect(
      resolveBgmTrack({
        screen: 'world',
        activeModal: 'arena',
        arenaQuestHasEnemies: true,
        arenaQuestIsSandbox: true,
      })
    ).toBe('exploration');
  });

  it('handles headless Node calls and state toggles safely', () => {
    const prevMuted = bgm.isMasterMuted();
    const prevEnabled = bgm.isBgmEnabled();
    const prevVol = bgm.getVolume();

    expect(bgm.getVolume()).toBeCloseTo(0.38, 2);

    expect(() => {
      bgm.playTrack('journey');
      expect(bgm.getCurrentTrack()).toBe('journey');
      bgm.playTrack('battle');
      expect(bgm.getCurrentTrack()).toBe('battle');
      bgm.setVolume(1.5);
      expect(bgm.getVolume()).toBe(1);
      bgm.setVolume(-0.2);
      expect(bgm.getVolume()).toBe(0);
      bgm.setVolume(0.42);
      expect(bgm.getVolume()).toBeCloseTo(0.42, 4);
      bgm.setBgmEnabled(false);
      expect(bgm.isBgmEnabled()).toBe(false);
      bgm.setMasterMuted(true);
      expect(bgm.isMasterMuted()).toBe(true);
      bgm.duck(500, 0.3);
    }).not.toThrow();

    bgm.setMasterMuted(prevMuted);
    bgm.setBgmEnabled(prevEnabled);
    bgm.setVolume(prevVol);
  });
});

describe('Overworld Camera & Drag Helpers', () => {
  const bounds = { mapW: 36 * 44, mapH: 28 * 44, viewW: 1000, viewH: 700 };

  it('clamps camera strictly inside map bounds and handles viewports larger than map', () => {
    expect(clampCamera(-50, -20, bounds)).toEqual({ x: 0, y: 0 });
    expect(clampCamera(5000, 5000, bounds)).toEqual({
      x: bounds.mapW - bounds.viewW,
      y: bounds.mapH - bounds.viewH,
    });
    expect(clampCamera(120, 80, { mapW: 800, mapH: 500, viewW: 1200, viewH: 900 })).toEqual({
      x: 0,
      y: 0,
    });
  });

  it('centers camera on player and pans naturally on grab-and-drag', () => {
    const center = getFollowCameraTarget(18, 13, 44, bounds);
    expect(center.x).toBeCloseTo(18.5 * 44 - 500, 2);
    expect(center.y).toBeCloseTo(13.5 * 44 - 350, 2);

    // Dragging mouse/finger right (+80) shifts camera left (-80)
    const panned = applyCameraPan(300, 200, 80, -40, bounds);
    expect(panned).toEqual({ x: 220, y: 240 });

    // Clamped pan past top-left corner
    expect(applyCameraPan(20, 20, 100, 100, bounds)).toEqual({ x: 0, y: 0 });
  });

  it('converges smoothly via stepCameraFollow and snaps within 0.75px', () => {
    const next = stepCameraFollow(0, 0, 100, 0, 0.1, 10);
    expect(next.x).toBeGreaterThan(50);
    expect(next.x).toBeLessThan(100);
    expect(stepCameraFollow(99.5, 100.3, 100, 100, 0.016, 10)).toEqual({ x: 100, y: 100 });
  });

  it('distinguishes mobile taps from drag gestures using the 10px threshold', () => {
    expect(isDragGesture(100, 100, 105, 104, 10)).toBe(false);
    expect(isDragGesture(100, 100, 110, 100, 10)).toBe(true);
    expect(isDragGesture(100, 100, 108, 108, 10)).toBe(true);
  });

  it('scales world tile size responsively to fill every viewport without black bars', () => {
    const viewports: [number, number][] = [
      [390, 844],   // mobile portrait
      [1015, 984],  // split-pane
      [1366, 768],  // laptop
      [1920, 1080], // Full HD Chrome
      [2560, 1440], // QHD
      [3440, 1440], // ultrawide
      [1080, 2400], // tall portrait
    ];
    for (const [vw, vh] of viewports) {
      const ts = computeWorldTileSize(vw, vh, 36, 28, 44, 30);
      expect(ts).toBeGreaterThanOrEqual(44);
      expect(ts * 36).toBeGreaterThanOrEqual(vw);
      expect(ts * 28).toBeGreaterThanOrEqual(vh);
    }
    // 1920x1080 gives crisp 64px tiles (4x pixel scale) with horizontal & vertical pan room
    expect(computeWorldTileSize(1920, 1080, 36, 28, 44, 30)).toBe(64);
  });
});

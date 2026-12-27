/**
 * Pure Canvas 2D renderer for the Overworld scene and minimap.
 * Always preserves crisp pixel art via `imageSmoothingEnabled = false`.
 */

import { getQuestById, isQuestUnlocked } from '../data/quests';
import { WORLD_HEIGHT, WORLD_NPCS, WORLD_TILES, WORLD_WIDTH } from '../data/worldMap';
import { Coord, Direction, NpcDef, SaveData } from '../types/game';
import { drawFamiliarSprite, drawHeroSprite, drawNpcSprite, drawWorldTile } from './pixelSprites';
import { ActiveVfxInstance, drawAndPruneVfx, drawVfxFrame } from './vfxSprites';

export interface OverworldRenderParams {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  tileSize: number;
  vfxScale: number;
  camX: number;
  camY: number;
  now: number;
  t: number;
  save: SaveData;
  heroPos: { x: number; y: number; dir: Direction; walkPhase: number };
  familiarPos: { x: number; y: number };
  path: Coord[];
  hasPendingNpc: boolean;
  closestNpc: NpcDef | null;
  closestSign: string | null;
  controlsLocked: boolean;
  waypointTarget: { x: number; y: number } | null;
  activeVfx: ActiveVfxInstance[];
  isFreeCam: boolean;
}

const WATER_SPARKLES = [
  { x: 10.5, y: 19.8, phase: 0 },
  { x: 24.5, y: 19.8, phase: 620 },
  { x: 18.0, y: 15.6, phase: 1180 },
];

const LOCATION_LABELS = [
  { x: 18, y: 3.45, text: 'AKADEMI RUNE' },
  { x: 6, y: 8.8, text: 'TOKO PIP' },
  { x: 29, y: 8.8, text: 'TAMAN LOGIKA' },
  { x: 18, y: 20.3, text: 'HUTAN RUNE' },
];

const FIREFLY_SPOTS = [
  { x: 6.5, y: 22.5, phase: 0 },
  { x: 14.5, y: 24.5, phase: 530 },
  { x: 23.5, y: 24.5, phase: 1120 },
  { x: 29.5, y: 22.5, phase: 1710 },
  { x: 5.5, y: 4.5, phase: 890 },
  { x: 30.5, y: 4.5, phase: 2240 },
];

export function renderOverworldScene(p: OverworldRenderParams): void {
  const {
    ctx,
    w,
    h,
    tileSize,
    vfxScale,
    camX,
    camY,
    now,
    t,
    save,
    heroPos,
    familiarPos,
    path,
    hasPendingNpc,
    closestNpc,
    closestSign,
    controlsLocked,
    waypointTarget,
    activeVfx,
  } = p;

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0e1019';
  ctx.fillRect(0, 0, w, h);

  const startX = Math.max(0, Math.floor(camX / tileSize));
  const endX = Math.min(WORLD_WIDTH - 1, Math.ceil((camX + w) / tileSize));
  const startY = Math.max(0, Math.floor(camY / tileSize));
  const endY = Math.min(WORLD_HEIGHT - 1, Math.ceil((camY + h) / tileSize));

  for (let y = startY; y <= endY; y++) {
    for (let x = startX; x <= endX; x++) {
      drawWorldTile(
        ctx,
        WORLD_TILES[y][x],
        x * tileSize - camX,
        y * tileSize - camY,
        tileSize,
        x,
        y,
        t,
        WORLD_TILES
      );
    }
  }

  // Click-to-move destination marker & faint breadcrumb path
  if (path.length > 0 && !controlsLocked) {
    ctx.save();
    for (let i = 0; i < path.length; i++) {
      const step = path[i];
      const sx = (step.x + 0.5) * tileSize - camX;
      const sy = (step.y + 0.65) * tileSize - camY;
      const isLast = i === path.length - 1;
      ctx.fillStyle = isLast
        ? hasPendingNpc
          ? 'rgba(212, 178, 106, 0.78)'
          : 'rgba(140, 180, 201, 0.78)'
        : 'rgba(212, 178, 106, 0.34)';
      ctx.beginPath();
      ctx.arc(sx, sy, isLast ? 5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Subtle ambient water sparkles over ponds and twin fountains
  for (const ws of WATER_SPARKLES) {
    const sx = ws.x * tileSize - camX;
    const sy = ws.y * tileSize - camY;
    if (sx >= -96 && sx <= w + 96 && sy >= -96 && sy <= h + 96) {
      drawVfxFrame(ctx, 'water-sparkle', sx, sy, 0.65 * vfxScale, now + ws.phase, { alpha: 0.78 });
    }
  }

  // Location banners on roofs / gates
  ctx.font = 'bold 10px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  for (const lb of LOCATION_LABELS) {
    const lx = lb.x * tileSize - camX;
    const ly = lb.y * tileSize - camY;
    ctx.fillStyle = 'rgba(13,15,21,0.82)';
    ctx.fillRect(lx - 56, ly - 10, 112, 18);
    ctx.strokeStyle = 'rgba(179,142,70,0.72)';
    ctx.lineWidth = 1;
    ctx.strokeRect(lx - 56, ly - 10, 112, 18);
    ctx.fillStyle = '#d4b26a';
    ctx.fillText(lb.text, lx, ly + 3);
  }

  // Depth-sorted entities (NPCs, Familiar, Hero)
  const entities: { y: number; draw: () => void }[] = [];
  const nearbyNpcId = closestNpc ? closestNpc.id : null;

  for (const npc of WORLD_NPCS) {
    entities.push({
      y: npc.y,
      draw: () => {
        const nx = npc.x * tileSize - camX;
        const ny = npc.y * tileSize - camY;
        drawNpcSprite(ctx, nx, ny, tileSize, npc, t);

        const hasAvailable = npc.questIds.some((qid) => {
          const q = getQuestById(qid);
          return !q.isSandbox && isQuestUnlocked(q, save.questProgress) && !save.questProgress[qid]?.completed;
        });
        const bob = Math.sin(t * 4 + npc.x) * 3;
        if (hasAvailable || npc.isShop) {
          ctx.fillStyle = npc.isShop ? '#8cb4c9' : '#d4b26a';
          ctx.beginPath();
          ctx.arc(nx + tileSize / 2, ny - 14 + bob, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#141725';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#141725';
          ctx.font = 'bold 11px "Cinzel", Georgia, serif';
          ctx.fillText(npc.isShop ? '★' : '!', nx + tileSize / 2, ny - 10 + bob);
        }

        if (nearbyNpcId === npc.id && !controlsLocked) {
          const prompt = `[E] ${npc.name}`;
          ctx.font = 'bold 10.5px "Cinzel", Georgia, serif';
          const tw = ctx.measureText(prompt).width + 18;
          ctx.fillStyle = 'rgba(15,17,24,0.94)';
          ctx.fillRect(nx + tileSize / 2 - tw / 2, ny - 46, tw, 22);
          ctx.strokeStyle = '#b38e46';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(nx + tileSize / 2 - tw / 2, ny - 46, tw, 22);
          ctx.fillStyle = '#ece4d3';
          ctx.fillText(prompt, nx + tileSize / 2, ny - 31);
        }
      },
    });
  }

  entities.push({
    y: familiarPos.y,
    draw: () => {
      drawFamiliarSprite(
        ctx,
        familiarPos.x * tileSize - camX,
        familiarPos.y * tileSize - camY,
        tileSize * 0.9,
        save.familiarId,
        save.familiarSkinId,
        heroPos.dir,
        t
      );
    },
  });

  entities.push({
    y: heroPos.y,
    draw: () => {
      drawHeroSprite(
        ctx,
        heroPos.x * tileSize - camX,
        heroPos.y * tileSize - camY,
        tileSize,
        save.appearance,
        heroPos.dir,
        heroPos.walkPhase
      );
    },
  });

  entities.sort((a, b) => a.y - b.y);
  entities.forEach((ent) => ent.draw());

  // Ambient fireflies drifting through Hutan Rune & meadow edges
  for (const ff of FIREFLY_SPOTS) {
    const sx = ff.x * tileSize - camX;
    const sy = ff.y * tileSize - camY;
    if (sx >= -96 && sx <= w + 96 && sy >= -96 && sy <= h + 96) {
      drawVfxFrame(ctx, 'fireflies', sx, sy, 0.85 * vfxScale, now + ff.phase, { alpha: 0.85 });
    }
  }

  // Active one-shot VFX (click ripples, footstep puffs, level-up burst)
  drawAndPruneVfx(
    ctx,
    activeVfx,
    now,
    (wx, wy) => ({
      x: wx * tileSize - camX,
      y: wy * tileSize - camY,
    }),
    vfxScale
  );

  // Pulsing golden waypoint beacon & directional arrow during tutorial
  if (waypointTarget && !controlsLocked) {
    const wpx = (waypointTarget.x + 0.5) * tileSize - camX;
    const wpy = (waypointTarget.y + 0.7) * tileSize - camY;
    const pulse = Math.sin(t * 5) * 0.5 + 0.5;
    ctx.save();
    const beaconDrawn = drawVfxFrame(ctx, 'waypoint-gold', wpx, wpy + 8 * vfxScale, 0.95 * vfxScale, now);
    if (!beaconDrawn) {
      ctx.strokeStyle = `rgba(245, 207, 116, ${0.5 + pulse * 0.45})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(wpx, wpy, 22 + pulse * 6, 10 + pulse * 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const hx = (heroPos.x + 0.5) * tileSize - camX;
    const hy = (heroPos.y + 0.5) * tileSize - camY;
    const dx = wpx - hx;
    const dy = wpy - hy;
    const dist = Math.hypot(dx, dy);
    if (dist > 64) {
      const angle = Math.atan2(dy, dx);
      const ax = hx + Math.cos(angle) * (36 + pulse * 5);
      const ay = hy + Math.sin(angle) * (36 + pulse * 5);
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.fillStyle = '#d4b26a';
      ctx.strokeStyle = '#141725';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-6, -7);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Sign proximity prompt
  if (closestSign && !controlsLocked) {
    ctx.font = 'bold 10.5px "Cinzel", Georgia, serif';
    const prompt = '[E] Baca Papan Petunjuk';
    const tw = ctx.measureText(prompt).width + 20;
    ctx.fillStyle = 'rgba(15,17,24,0.94)';
    ctx.fillRect(w / 2 - tw / 2, h - 118, tw, 26);
    ctx.strokeStyle = '#b38e46';
    ctx.strokeRect(w / 2 - tw / 2, h - 118, tw, 26);
    ctx.fillStyle = '#d4b26a';
    ctx.fillText(prompt, w / 2, h - 101);
  }
}

export function renderOverworldMinimap(p: {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  tileSize: number;
  camX: number;
  camY: number;
  heroPos: { x: number; y: number };
  isFreeCam: boolean;
}): void {
  const { ctx, w, h, tileSize, camX, camY, heroPos, isFreeCam } = p;
  const mmScale = 3;
  const mmW = WORLD_WIDTH * mmScale;
  const mmH = WORLD_HEIGHT * mmScale;
  const mmX = w - mmW - 16;
  const mmY = h - mmH - 74;

  ctx.fillStyle = 'rgba(14,16,25,0.88)';
  ctx.fillRect(mmX - 4, mmY - 4, mmW + 8, mmH + 8);
  ctx.strokeStyle = '#d4a64a';
  ctx.lineWidth = 2;
  ctx.strokeRect(mmX - 4, mmY - 4, mmW + 8, mmH + 8);

  for (let y = 0; y < WORLD_HEIGHT; y++) {
    for (let x = 0; x < WORLD_WIDTH; x++) {
      const tile = WORLD_TILES[y][x];
      ctx.fillStyle =
        tile === 'water' ? '#27546e'
        : tile === 'tree' ? '#264225'
        : tile === 'path' ? '#9c7b55'
        : tile === 'cobble' ? '#5a606e'
        : tile === 'bridge' ? '#7d5634'
        : tile === 'roof_blue' ? '#2a3b63'
        : tile === 'roof_red' ? '#73322e'
        : tile === 'roof_green' ? '#2b5241'
        : tile === 'wall' || tile === 'ruin' ? '#414654'
        : '#4f6d38';
      ctx.fillRect(mmX + x * mmScale, mmY + y * mmScale, mmScale, mmScale);
    }
  }

  for (const npc of WORLD_NPCS) {
    ctx.fillStyle = npc.isShop ? '#8cb4c9' : '#d4b26a';
    ctx.fillRect(mmX + npc.x * mmScale - 1, mmY + npc.y * mmScale - 1, 4, 4);
  }
  ctx.fillStyle = '#ece4d3';
  ctx.fillRect(
    mmX + heroPos.x * mmScale - 1,
    mmY + heroPos.y * mmScale - 1,
    5,
    5
  );

  // Live camera viewport indicator inside minimap
  ctx.save();
  ctx.beginPath();
  ctx.rect(mmX, mmY, mmW, mmH);
  ctx.clip();
  const vpX = mmX + (camX / tileSize) * mmScale;
  const vpY = mmY + (camY / tileSize) * mmScale;
  const vpW = (w / tileSize) * mmScale;
  const vpH = (h / tileSize) * mmScale;
  ctx.strokeStyle = isFreeCam ? '#f0cf7b' : 'rgba(236, 228, 211, 0.5)';
  ctx.lineWidth = isFreeCam ? 1.6 : 1;
  ctx.strokeRect(vpX, vpY, vpW, vpH);
  ctx.restore();
}

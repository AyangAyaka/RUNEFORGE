import React, { useEffect, useRef } from 'react';
import { Gem } from 'lucide-react';
import {
  drawArenaTile,
  drawCrystal,
  drawFamiliarSprite,
  drawSlime,
  drawSwitch,
} from '../../engine/pixelSprites';
import { ActiveVfxInstance, drawAndPruneVfx } from '../../engine/vfxSprites';
import { ArenaState, FamiliarId, QuestGrid, TraceStep } from '../../types/game';
import { GuiIcon } from '../RpgUi';

interface ArenaViewportProps {
  grid: QuestGrid;
  displayedState: ArenaState;
  familiarId: FamiliarId;
  familiarSkinId: string;
  showGridCoords: boolean;
  currentStep: TraceStep | null;
  arenaVfxRef: React.MutableRefObject<ActiveVfxInstance[]>;
  spotlightStyle?: React.CSSProperties;
}

export const ArenaViewport: React.FC<ArenaViewportProps> = ({
  grid,
  displayedState,
  familiarId,
  familiarSkinId,
  showGridCoords,
  currentStep,
  arenaVfxRef,
  spotlightStyle,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const draw = (ms: number) => {
      const t = ms / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#0c0e14';
      ctx.fillRect(0, 0, w, h);

      const tileSize = Math.floor(Math.min((w - 28) / grid.width, (h - 28) / grid.height));
      const ox = Math.floor((w - tileSize * grid.width) / 2);
      const oy = Math.floor((h - tileSize * grid.height) / 2);

      for (let y = 0; y < grid.height; y++) {
        for (let x = 0; x < grid.width; x++) {
          const gateOpen = displayedState.openedGates.includes(`${x},${y}`);
          drawArenaTile(
            ctx,
            grid.tiles[y][x],
            ox + x * tileSize,
            oy + y * tileSize,
            tileSize,
            x,
            y,
            t,
            gateOpen,
            displayedState.portalUnlocked,
            grid.tiles
          );
          if (showGridCoords) {
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.font = '9px monospace';
            ctx.fillText(`${x},${y}`, ox + x * tileSize + 3, oy + y * tileSize + 10);
          }
        }
      }

      for (const sw of displayedState.switches) {
        drawSwitch(ctx, ox + sw.x * tileSize, oy + sw.y * tileSize, tileSize, sw.activated, t);
      }

      for (const cr of displayedState.crystals) {
        if (!cr.collected) {
          drawCrystal(ctx, ox + cr.x * tileSize, oy + cr.y * tileSize, tileSize, t);
        }
      }

      for (const en of displayedState.enemies) {
        if (en.alive) {
          drawSlime(ctx, ox + en.x * tileSize, oy + en.y * tileSize, tileSize, en.kind, t);
        }
      }

      drawFamiliarSprite(
        ctx,
        ox + displayedState.familiar.x * tileSize,
        oy + displayedState.familiar.y * tileSize,
        tileSize,
        familiarId,
        familiarSkinId,
        displayedState.familiar.dir,
        t,
        true
      );

      drawAndPruneVfx(
        ctx,
        arenaVfxRef.current,
        ms,
        (wx, wy) => ({ x: ox + wx * tileSize, y: oy + wy * tileSize }),
        tileSize / 44
      );

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [grid, displayedState, familiarId, familiarSkinId, showGridCoords, arenaVfxRef]);

  return (
    <>
      <div
        style={{
          background: '#0c0e14',
          border: '2px solid #52576b',
          borderRadius: 3,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          ...spotlightStyle,
        }}
      >
        <canvas
          ref={canvasRef}
          width={520}
          height={330}
          className="pixelated"
          style={{ width: '100%', height: 'auto', maxHeight: 310, display: 'block' }}
        />
      </div>

      {/* Live Objective Counters */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12, flexShrink: 0 }}>
        {displayedState.totalCrystals > 0 && (
          <span className="rpg-badge" style={{ color: '#8cb4c9', borderColor: '#4d7285' }}>
            <Gem size={12} /> Kristal: {displayedState.collectedCount}/{displayedState.totalCrystals}
          </span>
        )}
        {displayedState.totalEnemies > 0 && (
          <span className="rpg-badge" style={{ color: '#d49494', borderColor: '#783030' }}>
            <GuiIcon name="sword" size={14} /> Slime: {displayedState.defeatedCount}/{displayedState.totalEnemies}
          </span>
        )}
        {displayedState.totalSwitches > 0 && (
          <span className="rpg-badge" style={{ color: '#97c2a0', borderColor: '#3e6b4c' }}>
            <GuiIcon name="key" size={14} /> Saklar: {displayedState.activatedCount}/{displayedState.totalSwitches}
          </span>
        )}
        <span className="rpg-badge" style={{ color: displayedState.portalUnlocked ? '#7eb38a' : '#857e72' }}>
          Portal: {displayedState.portalUnlocked ? 'Terbuka' : 'Terkunci'}
        </span>
        {currentStep && (
          <span style={{ marginLeft: 'auto', fontSize: 12.5, color: '#d4b26a', fontWeight: 700 }}>
            Baris {currentStep.line}: {currentStep.actionLabel}
          </span>
        )}
      </div>
    </>
  );
};

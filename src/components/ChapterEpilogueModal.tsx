import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Crown, Sparkles } from 'lucide-react';
import { getFamiliarDef } from '../data/customization';
import { MAIN_QUESTS } from '../data/quests';
import { getChapter1Epilogue } from '../data/story';
import { WORLD_NPCS } from '../data/worldMap';
import { audio } from '../engine/audio';
import {
  drawCrystal,
  drawFamiliarSprite,
  drawHeroSprite,
  drawNpcSprite,
  drawWorldTile,
} from '../engine/pixelSprites';
import { getTotalStars } from '../engine/progression';
import { SaveData, WorldTileType } from '../types/game';
import { GuiIcon, RpgDivider } from './RpgUi';

interface ChapterEpilogueModalProps {
  save: SaveData;
  onClose: () => void;
}

export const ChapterEpilogueModal: React.FC<ChapterEpilogueModalProps> = ({
  save,
  onClose,
}) => {
  const familiarDef = getFamiliarDef(save.familiarId);
  const lines = useMemo(
    () => getChapter1Epilogue(save.playerName, familiarDef.name),
    [save.playerName, familiarDef.name]
  );
  const [idx, setIdx] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const totalStars = getTotalStars(save);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const aldric = WORLD_NPCS.find((n) => n.id === 'aldric')!;
    let raf = 0;

    const draw = (ms: number) => {
      const t = ms / 1000;
      const w = c.width;
      const h = c.height;
      ctx.imageSmoothingEnabled = false;

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#132752');
      sky.addColorStop(1, '#2a6f8f');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Radiant rays from restored core
      const glow = ctx.createRadialGradient(w / 2, 74, 12, w / 2, 74, 150);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
      glow.addColorStop(0.5, 'rgba(76, 201, 240, 0.25)');
      glow.addColorStop(1, 'rgba(19, 39, 82, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      const cols = Math.ceil(w / 32);
      const groundGrid: WorldTileType[][] = [
        Array.from({ length: cols }, () => 'cobble'),
        Array.from({ length: cols }, () => 'grass'),
      ];
      for (let col = 0; col < cols; col++) {
        drawWorldTile(ctx, groundGrid[0][col], col * 32, 134, 32, col, 0, t, groundGrid);
        drawWorldTile(ctx, groundGrid[1][col], col * 32, 166, 32, col, 1, t, groundGrid);
      }

      drawCrystal(ctx, w / 2 - 28, 38 + Math.sin(t * 3) * 5, 56, t);
      drawHeroSprite(ctx, w / 2 - 110, 102, 62, save.appearance, 'E', t * 2);
      drawFamiliarSprite(ctx, w / 2 - 165, 114, 48, save.familiarId, save.familiarSkinId, 'E', t);
      drawNpcSprite(ctx, w / 2 + 52, 102, 62, aldric, t);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [save.appearance, save.familiarId, save.familiarSkinId]);

  const isLast = idx >= lines.length - 1;

  return (
    <div className="modal-backdrop" style={{ zIndex: 65 }}>
      <div className="rpg-panel anim-pop" style={{ width: 'min(660px, 95vw)', overflow: 'hidden' }}>
        <canvas ref={canvasRef} width={600} height={190} className="pixelated" style={{ width: '100%', display: 'block' }} />
        <div style={{ padding: 22 }}>
          <div className="font-display" style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#d4b26a', fontWeight: 700, fontSize: 11.5 }}>
            <Crown size={16} /> CHAPTER 1 SELESAI • INTI AKADEMI PULIH 100%!
          </div>
          <h2 className="font-display" style={{ fontSize: 22, color: '#f0cf7b', marginTop: 4 }}>
            PAHLAWAN AKADEMI RUNE
          </h2>
          <RpgDivider width={240} style={{ marginTop: 6, marginBottom: 8 }} />
          <p style={{ fontSize: 14, lineHeight: 1.65, color: '#f3ede0', minHeight: 68 }}>
            {lines[idx]}
          </p>

          {/* Summary Badges */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
            <span className="rpg-badge" style={{ fontSize: 12, padding: '4px 10px' }}>
              <GuiIcon name="star" size={14} /> {totalStars}/{MAIN_QUESTS.length * 3} Bintang
            </span>
            <span className="rpg-badge" style={{ fontSize: 11.5, padding: '4px 10px', color: '#8cb4c9' }}>
              <Sparkles size={13} /> Level {save.level}
            </span>
            <span className="rpg-badge" style={{ fontSize: 11.5, padding: '4px 10px', color: '#7eb38a' }}>
              <GuiIcon name="chest" size={14} /> {save.unlockedAchievements.length} Prestasi
            </span>
          </div>

          {isLast && (
            <div
              className="rpg-panel-subtle slot-glow-epic"
              style={{
                marginTop: 14,
                padding: '10px 14px',
                fontSize: 13.5,
                color: '#d8cce0',
              }}
            >
              <strong>🚀 Teaser Chapter 2 — Kota Alkemis Data:</strong> List, Dictionary, Fungsi Berparameter, & Eksperimen Otomasi Menanti! (Segera Hadir)
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
            <span style={{ fontSize: 11.5, color: '#94a3b8' }}>Epilog {idx + 1} / {lines.length}</span>
            <button
              className={`rpg-btn ${isLast ? 'rpg-btn-emerald' : 'rpg-btn-gold'}`}
              onClick={() => {
                audio.playClick();
                if (isLast) onClose();
                else setIdx((i) => i + 1);
              }}
            >
              <span>{isLast ? 'Kembali ke Desa (Mode Bebas)' : 'Lanjut'}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

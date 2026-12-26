import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, FastForward, Sparkles } from 'lucide-react';
import { getFamiliarDef } from '../data/customization';
import { getPrologueScenes } from '../data/story';
import { WORLD_NPCS } from '../data/worldMap';
import { audio } from '../engine/audio';
import {
  drawCrystal,
  drawFamiliarSprite,
  drawHeroSprite,
  drawNpcSprite,
  drawSlime,
  drawWorldTile,
} from '../engine/pixelSprites';
import { preloadAllVfx } from '../engine/vfxSprites';
import { SaveData, WorldTileType } from '../types/game';

interface PrologueCutsceneProps {
  save: SaveData;
  isReplay?: boolean;
  onSceneChange?: (sceneId: string) => void;
  onComplete: () => void;
}

export const PrologueCutscene: React.FC<PrologueCutsceneProps> = ({
  save,
  isReplay = false,
  onSceneChange,
  onComplete,
}) => {
  const familiarDef = getFamiliarDef(save.familiarId);
  const scenes = useMemo(
    () => getPrologueScenes(save.playerName, familiarDef.name, familiarDef.species),
    [save.playerName, familiarDef.name, familiarDef.species]
  );

  const [sceneIdx, setSceneIdx] = useState(0);
  const [shownChars, setShownChars] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const scene = scenes[sceneIdx];
  const isDoneTyping = shownChars >= scene.text.length;
  const isLast = sceneIdx >= scenes.length - 1;

  useEffect(() => {
    onSceneChange?.(scene.id);
  }, [scene.id, onSceneChange]);

  // Typewriter
  useEffect(() => {
    setShownChars(0);
    const id = setInterval(() => {
      setShownChars((c) => {
        if (c >= scene.text.length) {
          clearInterval(id);
          return c;
        }
        return c + 2;
      });
    }, 18);
    return () => clearInterval(id);
  }, [scene.text]);

  const handleNext = () => {
    if (!isDoneTyping) {
      audio.playClick();
      setShownChars(scene.text.length);
      return;
    }
    if (isLast) {
      audio.playClick();
      onComplete();
    } else {
      audio.playDialogueBlip();
      setSceneIdx((i) => i + 1);
    }
  };

  const handlePrev = () => {
    audio.playClick();
    if (sceneIdx > 0) setSceneIdx((i) => i - 1);
  };

  // Keyboard Space/Enter/Arrow support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' && sceneIdx > 0) {
        setSceneIdx((i) => i - 1);
      } else if (e.key === 'Escape') {
        onComplete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneIdx, isDoneTyping, isLast]);

  // Animated Pixel-Art Cutscene Canvas
  useEffect(() => {
    preloadAllVfx();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const aldric = WORLD_NPCS.find((n) => n.id === 'aldric')!;
    let raf = 0;

    const draw = (ms: number) => {
      const t = ms / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.imageSmoothingEnabled = false;

      // Sky gradient per scene mood
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      if (scene.id === 'aethel_golden') {
        sky.addColorStop(0, '#102142');
        sky.addColorStop(0.65, '#1d4473');
        sky.addColorStop(1, '#2b6777');
      } else if (scene.id === 'glitch_outbreak') {
        sky.addColorStop(0, '#170c1f');
        sky.addColorStop(0.6, '#381330');
        sky.addColorStop(1, '#4f1b2b');
      } else if (scene.id === 'village_spark') {
        sky.addColorStop(0, '#121a30');
        sky.addColorStop(0.65, '#1e3554');
        sky.addColorStop(1, '#274c5e');
      } else {
        sky.addColorStop(0, '#121d3b');
        sky.addColorStop(0.65, '#243c6b');
        sky.addColorStop(1, '#3b5280');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Twinkling pixel stars
      for (let i = 0; i < 34; i++) {
        const sx = (i * 97 + 19) % w;
        const sy = (i * 53 + 11) % 130;
        const twinkle = Math.sin(t * 2.5 + i * 1.3) > 0.2;
        ctx.fillStyle =
          scene.id === 'glitch_outbreak'
            ? twinkle ? '#f472b6' : '#6b21a8'
            : twinkle ? '#fef08a' : '#93c5fd';
        ctx.fillRect(sx, sy, twinkle ? 3 : 2, twinkle ? 3 : 2);
      }

      // Ground strip of crisp pixel tiles
      const ts = 36;
      const groundY = 200;
      const cols = Math.ceil(w / ts);
      const groundGrid: WorldTileType[][] = Array.from({ length: 3 }, (_, r) =>
        Array.from({ length: cols }, (_, c) =>
          scene.id === 'academy_call'
            ? r === 0 ? 'cobble' : 'grass'
            : scene.id === 'glitch_outbreak'
            ? (c + r) % 4 === 0 ? 'ruin' : 'grass2'
            : r === 1 ? 'path' : c % 5 === 0 ? 'flower' : 'grass'
        )
      );
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < cols; c++) {
          drawWorldTile(
            ctx,
            groundGrid[r][c],
            c * ts,
            groundY + r * ts,
            ts,
            c,
            r,
            t,
            groundGrid
          );
        }
      }

      if (scene.id === 'aethel_golden') {
        // Distant glowing Academy castle silhouette
        ctx.fillStyle = '#1b2c52';
        ctx.fillRect(240, 88, 200, 112);
        ctx.fillRect(210, 118, 40, 82);
        ctx.fillRect(430, 118, 40, 82);
        ctx.fillRect(306, 56, 68, 144);
        // Pointed roofs
        ctx.fillStyle = '#5fa8c4';
        ctx.fillRect(302, 48, 76, 12);
        ctx.fillRect(318, 36, 44, 12);
        ctx.fillRect(332, 24, 16, 12);
        ctx.fillStyle = '#d4a64a';
        ctx.fillRect(337, 16, 6, 8);
        // Windows
        for (let wx = 260; wx <= 405; wx += 28) {
          ctx.fillStyle = '#fde047';
          ctx.fillRect(wx, 128, 10, 18);
          ctx.fillRect(wx, 160, 10, 18);
        }
        // Floating Academy Core crystal
        const coreY = 82 + Math.sin(t * 3) * 6;
        ctx.fillStyle = 'rgba(76, 201, 240, 0.25)';
        ctx.beginPath();
        ctx.arc(340, coreY + 24, 34, 0, Math.PI * 2);
        ctx.fill();
        drawCrystal(ctx, 316, coreY, 48, t);

        // Two peaceful crystals & a joyful familiar orbiting plaza
        drawCrystal(ctx, 130, 152, 42, t);
        drawCrystal(ctx, 502, 152, 42, t + 1);
        drawFamiliarSprite(ctx, 195 + Math.sin(t * 1.4) * 18, 174, 44, save.familiarId, 'skin_default', 'E', t);
        drawFamiliarSprite(ctx, 435 - Math.cos(t * 1.2) * 18, 174, 44, 'moss_sprite', 'skin_default', 'W', t);
      } else if (scene.id === 'glitch_outbreak') {
        // Corrupted Academy Core silhouette
        ctx.fillStyle = '#2b162d';
        ctx.fillRect(240, 88, 200, 112);
        ctx.fillRect(306, 56, 68, 144);
        ctx.fillStyle = '#9d174d';
        ctx.fillRect(302, 48, 76, 12);
        ctx.fillRect(318, 36, 44, 12);
        // Flickering glitch rectangles across screen
        for (let i = 0; i < 16; i++) {
          const jitter = Math.sin(t * 18 + i * 3.7);
          if (jitter > 0.25) {
            const gx = ((i * 89 + Math.floor(t * 120)) % (w - 40)) + 10;
            const gy = (i * 41 + 25) % (h - 60);
            ctx.fillStyle = i % 2 === 0 ? 'rgba(239,68,68,0.65)' : 'rgba(168,85,247,0.75)';
            ctx.fillRect(gx, gy, 18 + (i % 4) * 12, 5 + (i % 3) * 3);
          }
        }
        // Cracked red core
        ctx.fillStyle = 'rgba(239,68,68,0.28)';
        ctx.beginPath();
        ctx.arc(340, 108, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a84747';
        ctx.fillRect(334, 84, 12, 40);
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(338, 88, 4, 24);

        // Hostile Slimes marching
        drawSlime(ctx, 130 + Math.sin(t * 3) * 14, 184, 48, 'rune_slime', t);
        drawSlime(ctx, 210 + Math.cos(t * 2.5) * 12, 192, 40, 'slime', t + 0.5);
        drawSlime(ctx, 430 - Math.sin(t * 2.8) * 14, 186, 48, 'rune_slime', t + 1);
        drawSlime(ctx, 520 - Math.cos(t * 2.2) * 12, 194, 40, 'slime', t + 1.5);
      } else if (scene.id === 'village_spark') {
        // Home village cottage silhouette
        ctx.fillStyle = '#4a3525';
        ctx.fillRect(72, 128, 130, 72);
        ctx.fillStyle = '#9c3232';
        ctx.fillRect(60, 108, 154, 24);
        ctx.fillRect(82, 92, 110, 18);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(98, 150, 22, 22);
        ctx.fillStyle = '#5c3418';
        ctx.fillRect(150, 156, 26, 44);

        // Golden rune ring powering up the Familiar!
        const pulse = Math.sin(t * 4) * 0.5 + 0.5;
        ctx.strokeStyle = `rgba(245,207,116,${0.45 + pulse * 0.45})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(390, 228, 56 + pulse * 8, 18 + pulse * 3, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Spark particles rising from Familiar
        for (let i = 0; i < 8; i++) {
          const p = (t * 0.9 + i * 0.22) % 1;
          const px = 390 + Math.sin(t * 3 + i * 2) * 32;
          const py = 212 - p * 82;
          ctx.fillStyle = i % 2 === 0 ? '#8cb4c9' : '#d4b26a';
          ctx.fillRect(Math.floor(px), Math.floor(py), 4, 4);
        }

        // Customized Hero + Familiar!
        drawHeroSprite(ctx, 272, 148, 78, save.appearance, 'E', t * 1.6);
        drawFamiliarSprite(ctx, 360, 162, 62, save.familiarId, 'skin_default', 'W', t);

        // Tiny glowing code-rune symbols floating
        ctx.font = 'bold 13px "JetBrains Mono", monospace';
        ctx.fillStyle = '#fde047';
        ctx.fillText('if', 330, 112 + Math.sin(t * 3) * 5);
        ctx.fillStyle = '#8cb4c9';
        ctx.fillText('for()', 422, 102 + Math.cos(t * 2.5) * 5);
        ctx.fillStyle = '#7eb38a';
        ctx.fillText('maju()', 348, 78 + Math.sin(t * 2 + 1) * 4);
      } else {
        // Academy Gate & Archmage Aldric welcoming MC + Familiar
        ctx.fillStyle = '#25355e';
        ctx.fillRect(220, 74, 240, 126);
        ctx.fillStyle = '#3b5ba0';
        ctx.fillRect(204, 58, 272, 18);
        ctx.fillStyle = '#d4a64a';
        ctx.fillRect(280, 118, 120, 82);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(292, 130, 96, 70);
        // Radiant portal inside gate
        ctx.fillStyle = 'rgba(76,201,240,0.45)';
        ctx.fillRect(300, 138, 80, 62);
        ctx.fillStyle = '#d4b26a';
        ctx.font = 'bold 11px "Cinzel", serif';
        ctx.textAlign = 'center';
        ctx.fillText('AKADEMI RUNE', 340, 102);
        ctx.textAlign = 'left';

        // Trees flanking gate
        drawWorldTile(ctx, 'tree', 64, 146, 56, 1, 1, t, null);
        drawWorldTile(ctx, 'tree', 560, 146, 56, 2, 1, t, null);
        drawWorldTile(ctx, 'torch', 176, 168, 40, 1, 2, t, null);
        drawWorldTile(ctx, 'torch', 464, 168, 40, 2, 2, t, null);

        // Hero + Familiar arriving, Aldric waving
        drawHeroSprite(ctx, 212, 152, 74, save.appearance, 'E', t * 2);
        drawFamiliarSprite(ctx, 156, 168, 56, save.familiarId, 'skin_default', 'E', t);
        drawNpcSprite(ctx, 396, 150, 76, aldric, t);
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [scene.id, save.appearance, save.familiarId]);

  return (
    <div
      className="rpg-backdrop-stone"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '18px 20px',
        gap: 14,
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          width: 'min(820px, 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="rpg-badge">
            <Sparkles size={12} /> {scene.chapterLabel}
          </span>
          <div style={{ display: 'flex', gap: 5 }}>
            {scenes.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Adegan ${idx + 1}`}
                onClick={() => setSceneIdx(idx)}
                style={{
                  width: idx === sceneIdx ? 26 : 10,
                  height: 8,
                  borderRadius: 99,
                  border: 'none',
                  cursor: 'pointer',
                  background:
                    idx === sceneIdx
                      ? '#d4b26a'
                      : idx < sceneIdx
                      ? '#8cb4c9'
                      : 'rgba(255,255,255,0.2)',
                  transition: 'all 0.2s ease',
                }}
              />
            ))}
          </div>
        </div>
        <button className="rpg-btn rpg-btn-sm" onClick={onComplete}>
          <FastForward size={14} />
          <span>{isReplay ? 'Tutup Prolog' : 'Lewati Prolog'}</span>
        </button>
      </div>

      {/* Cutscene Frame */}
      <div
        className="rpg-panel anim-pop"
        style={{
          width: 'min(820px, 100%)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ position: 'relative', background: '#0c1020' }}>
          <canvas
            ref={canvasRef}
            width={680}
            height={290}
            className="pixelated"
            style={{ width: '100%', height: 'auto', maxHeight: '46vh', display: 'block', objectFit: 'cover' }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 12,
              left: 16,
              padding: '4px 12px',
              borderRadius: 6,
              background: 'rgba(10, 12, 22, 0.82)',
              border: '1.5px solid rgba(245, 207, 116, 0.7)',
            }}
          >
            <span className="font-display" style={{ fontSize: 13, color: '#d4b26a' }}>
              {scene.title}
            </span>
          </div>
        </div>

        {/* RPG Narration Box */}
        <div style={{ padding: '18px 22px', background: 'linear-gradient(180deg, #161820 0%, #0f1117 100%)' }}>
          <div className="font-display" style={{ fontSize: 11.5, fontWeight: 700, color: '#8cb4c9', marginBottom: 6 }}>
            {scene.speaker}
          </div>
          <p
            onClick={handleNext}
            style={{
              minHeight: 74,
              fontSize: 16,
              lineHeight: 1.65,
              color: '#ece4d3',
              cursor: 'pointer',
            }}
          >
            {scene.text.slice(0, shownChars)}
            {!isDoneTyping && <span style={{ color: '#d4b26a' }}>▌</span>}
          </p>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: 12,
              paddingTop: 12,
              borderTop: '1px solid rgba(179,142,70,0.28)',
            }}
          >
            <span style={{ fontSize: 12.5, color: '#9c9689' }}>
              Klik teks atau tekan <strong className="font-display" style={{ color: '#d4b26a', fontSize: 10.5 }}>Spasi / Enter</strong> untuk lanjut
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="rpg-btn rpg-btn-sm"
                disabled={sceneIdx === 0}
                onClick={handlePrev}
              >
                <ArrowLeft size={14} /> Sebelumnya
              </button>
              <button
                className={`rpg-btn rpg-btn-sm ${isLast ? 'rpg-btn-emerald' : 'rpg-btn-gold'}`}
                onClick={handleNext}
              >
                <span>
                  {!isDoneTyping
                    ? 'Tampilkan'
                    : isLast
                    ? isReplay
                      ? 'Selesai Menonton'
                      : 'Masuk ke Desa Akademi!'
                    : 'Lanjut'}
                </span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

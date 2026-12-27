import React, { useEffect, useRef, useState } from 'react';
import {
  FolderOpen,
  Play,
  Plus,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Sparkles,
} from 'lucide-react';
import { WORLD_HEIGHT, WORLD_NPCS, WORLD_TILES, WORLD_WIDTH } from '../data/worldMap';
import { computeWorldTileSize } from '../engine/camera';
import { drawFamiliarSprite, drawHeroSprite, drawNpcSprite, drawWorldTile } from '../engine/pixelSprites';
import { drawVfxFrame, preloadAllVfx } from '../engine/vfxSprites';
import { deleteSave, listSaveSlots, validateAndImportSave } from '../engine/saveManager';
import { SaveData, SaveSlotMeta } from '../types/game';
import { PLAYER_PRESETS } from '../data/customization';
import { GuiIcon, RpgCloseButton, RpgDivider } from './RpgUi';

interface TitleScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onContinue: (slotIndex: number) => void;
  onStartNewGame: (slotIndex: number) => void;
  onNotify: (kind: 'success' | 'error' | 'info', title: string, body?: string) => void;
  onImported: (save: SaveData) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  muted,
  onToggleMute,
  onContinue,
  onStartNewGame,
  onNotify,
  onImported,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [slots, setSlots] = useState<SaveSlotMeta[]>(() => listSaveSlots());
  const [showSlotPicker, setShowSlotPicker] = useState(false);
  const [importTargetSlot, setImportTargetSlot] = useState(1);

  const mostRecentSlot = slots
    .filter((s) => !s.empty)
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))[0];

  // Animated pixel-art village backdrop
  useEffect(() => {
    preloadAllVfx();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const render = (ms: number) => {
      const t = ms / 1000;
      const w = (canvas.width = canvas.clientWidth || window.innerWidth);
      const h = (canvas.height = canvas.clientHeight || window.innerHeight);
      ctx.imageSmoothingEnabled = false;

      const tileSize = computeWorldTileSize(w, h, WORLD_WIDTH, WORLD_HEIGHT, 42, 30);
      const vfxScale = tileSize / 42;
      const mapW = WORLD_WIDTH * tileSize;
      const mapH = WORLD_HEIGHT * tileSize;

      // Gentle circular pan around Academy Plaza
      const centerX = (18 + Math.sin(t * 0.18) * 3) * tileSize;
      const centerY = (12 + Math.cos(t * 0.14) * 2.5) * tileSize;
      const camX = Math.floor(Math.max(0, Math.min(mapW - w, centerX - w / 2)));
      const camY = Math.floor(Math.max(0, Math.min(mapH - h, centerY - h / 2)));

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

      for (const npc of WORLD_NPCS) {
        drawNpcSprite(
          ctx,
          npc.x * tileSize - camX,
          npc.y * tileSize - camY,
          tileSize,
          npc,
          t
        );
      }

      // Showcase hero & familiar strolling near fountain
      const hx = 18 + Math.sin(t * 0.6) * 2;
      const hy = 13;
      drawHeroSprite(
        ctx,
        hx * tileSize - camX,
        hy * tileSize - camY,
        tileSize,
        {
          skinColor: '#f0c29e',
          hairStyle: 'spiky',
          hairColor: '#2c221e',
          robeId: 'robe_apprentice',
          hatId: 'hat_wizard',
        },
        Math.cos(t * 0.6) >= 0 ? 'E' : 'W',
        t * 6
      );
      drawFamiliarSprite(
        ctx,
        (hx - (Math.cos(t * 0.6) >= 0 ? 1 : -1)) * tileSize - camX,
        hy * tileSize - camY,
        tileSize,
        'crystal_owl',
        'skin_default',
        'S',
        t
      );

      // Ambient sparkles & fireflies on Title backdrop
      drawVfxFrame(
        ctx,
        'water-sparkle',
        18.0 * tileSize - camX,
        15.6 * tileSize - camY,
        0.65 * vfxScale,
        ms,
        { alpha: 0.78 }
      );
      const fireflySpots = [
        { x: 14, y: 10, phase: 0 },
        { x: 22, y: 10, phase: 740 },
        { x: 15, y: 17, phase: 1420 },
        { x: 21, y: 17, phase: 2100 },
      ];
      for (const ff of fireflySpots) {
        drawVfxFrame(
          ctx,
          'fireflies',
          ff.x * tileSize - camX,
          ff.y * tileSize - camY,
          0.85 * vfxScale,
          ms + ff.phase,
          { alpha: 0.85 }
        );
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = validateAndImportSave(String(reader.result || ''), importTargetSlot);
        setSlots(listSaveSlots());
        onNotify('success', 'Save Berhasil Diimpor!', `Dimuat ke Slot ${importTargetSlot} (${imported.playerName}).`);
        onImported(imported);
      } catch (err) {
        onNotify('error', 'Gagal Impor Save', err instanceof Error ? err.message : 'Format tidak valid.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDeleteSlot = (slotIndex: number) => {
    deleteSave(slotIndex);
    setSlots(listSaveSlots());
    onNotify('info', `Slot ${slotIndex} Dihapus`, 'Slot siap digunakan untuk petualangan baru.');
  };

  const pickFirstEmptySlot = () => {
    const empty = slots.find((s) => s.empty);
    return empty ? empty.slotIndex : 1;
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <canvas
        ref={canvasRef}
        className="pixelated"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />
      <div
        className="title-vignette"
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        {/* Mute button top-right */}
        <button
          className="rpg-btn rpg-btn-sm"
          onClick={onToggleMute}
          style={{ position: 'absolute', top: 20, right: 20 }}
          title={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          <span>{muted ? 'Suara Off' : 'Suara On'}</span>
        </button>

        {/* Emblem & Title */}
        <div
          className="anim-float"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            marginBottom: 28,
          }}
        >
          <span className="rpg-badge" style={{ marginBottom: 14, fontSize: 12, padding: '4px 12px' }}>
            <Sparkles size={13} /> Fantasy RPG Belajar Koding • Bahasa Indonesia
          </span>
          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(34px, 5.6vw, 62px)',
              fontWeight: 800,
              color: '#f0cf7b',
              textShadow: '0 4px 0 #3a2308, 0 0 32px rgba(88,201,232,0.45)',
              letterSpacing: '0.12em',
              lineHeight: 1.15,
            }}
          >
            RUNEFORGE
          </h1>
          <div
            className="font-display"
            style={{
              fontSize: 'clamp(15px, 2vw, 22px)',
              fontWeight: 700,
              color: '#8cb4c9',
              marginTop: 6,
              letterSpacing: '0.26em',
              textShadow: '0 3px 0 #0a1b2e',
            }}
          >
            AKADEMI KODE
          </div>
          <RpgDivider width={300} style={{ marginTop: 10 }} />
          <p
            style={{
              maxWidth: 560,
              marginTop: 12,
              padding: '10px 18px',
              borderRadius: 4,
              background: 'rgba(11, 12, 18, 0.78)',
              border: '1px solid rgba(179, 142, 70, 0.36)',
              boxShadow: '0 6px 20px rgba(0, 0, 0, 0.58)',
              backdropFilter: 'blur(3px)',
              color: '#f1eadc',
              fontSize: 14.5,
              lineHeight: 1.55,
              textShadow: '0 1px 4px rgba(0,0,0,0.85)',
            }}
          >
            Jelajahi Desa Akademi, kustomisasi penyihir & Familiar-mu, lalu kendalikan sihir logika dari{' '}
            <strong style={{ color: '#e6c57a' }}>Rune-Block</strong> hingga{' '}
            <strong style={{ color: '#9ec5da' }}>Python</strong> sungguhan!
          </p>
        </div>

        {/* Action Panel */}
        <div
          className="rpg-panel"
          style={{
            padding: 18,
            width: '100%',
            maxWidth: 440,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {mostRecentSlot && (
            <button
              className="rpg-btn rpg-btn-banner rpg-btn-emerald"
              style={{ width: '100%' }}
              onClick={() => onContinue(mostRecentSlot.slotIndex)}
            >
              <Play size={18} />
              <span>
                Lanjutkan ({mostRecentSlot.playerName} • Lv.{mostRecentSlot.level})
              </span>
            </button>
          )}
          <button
            className="rpg-btn rpg-btn-banner rpg-btn-gold"
            style={{ width: '100%' }}
            onClick={() => onStartNewGame(pickFirstEmptySlot())}
          >
            <Plus size={18} />
            <span>Petualangan Baru</span>
          </button>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="rpg-btn" onClick={() => setShowSlotPicker(true)}>
              <FolderOpen size={16} />
              <span>Pilih Slot ({slots.filter((s) => !s.empty).length}/3)</span>
            </button>
            <button
              className="rpg-btn"
              onClick={() => {
                setImportTargetSlot(pickFirstEmptySlot());
                fileInputRef.current?.click();
              }}
            >
              <Upload size={16} />
              <span>Impor Save</span>
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            style={{ display: 'none' }}
          />
        </div>

        <div
          style={{
            marginTop: 18,
            fontSize: 12,
            color: '#cfc7b8',
            background: 'rgba(11, 12, 18, 0.72)',
            padding: '4px 12px',
            borderRadius: 3,
            border: '1px solid rgba(179, 142, 70, 0.22)',
            textShadow: '0 1px 4px #000',
          }}
        >
          Chapter 1: Desa Akademi & Hutan Rune • Progres tersimpan otomatis di browser
        </div>
      </div>

      {/* Save Slot Picker Modal */}
      {showSlotPicker && (
        <div className="modal-backdrop" onClick={() => setShowSlotPicker(false)}>
          <div
            className="rpg-panel anim-pop"
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: 520, padding: 22 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <h2 className="font-display" style={{ fontSize: 18, color: '#f0cf7b' }}>
                SLOT PENYIMPANAN
              </h2>
              <RpgCloseButton onClick={() => setShowSlotPicker(false)} size={32} />
            </div>
            <p style={{ fontSize: 13, color: '#b5b0a4', marginBottom: 16 }}>
              Pilih slot untuk melanjutkan, memulai karakter baru, atau mengimpor file save.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {slots.map((slot) => {
                const presetName = PLAYER_PRESETS.find((p) => p.id === slot.preset)?.name;
                return (
                  <div
                    key={slot.slotIndex}
                    className="rpg-panel-subtle"
                    style={{
                      padding: 14,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    {slot.empty ? (
                      <>
                        <div>
                          <div style={{ fontWeight: 700, color: '#94a3b8' }}>Slot {slot.slotIndex} — Kosong</div>
                          <div style={{ fontSize: 12, color: '#64748b' }}>Siap dipakai untuk petualangan baru</div>
                        </div>
                        <button
                          className="rpg-btn rpg-btn-gold rpg-btn-sm"
                          onClick={() => onStartNewGame(slot.slotIndex)}
                        >
                          <Plus size={14} /> Mulai Baru
                        </button>
                      </>
                    ) : (
                      <>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 15, color: '#fff8e7', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span>Slot {slot.slotIndex}: {slot.playerName}</span>
                            <span className="rpg-badge">Lv.{slot.level}</span>
                          </div>
                          <div style={{ fontSize: 12, color: '#b5b0a4', marginTop: 4, display: 'flex', gap: 10, alignItems: 'center' }}>
                            <span>{presetName}</span>
                            <span>•</span>
                            <span>{slot.completedQuests}/8 Quest</span>
                            <span>•</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#d4b26a' }}>
                              <GuiIcon name="star" size={13} /> {slot.stars}
                            </span>
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            className="rpg-btn rpg-btn-emerald rpg-btn-sm"
                            onClick={() => onContinue(slot.slotIndex)}
                          >
                            <Play size={14} /> Main
                          </button>
                          <button
                            className="rpg-btn rpg-btn-danger rpg-btn-sm"
                            onClick={() => handleDeleteSlot(slot.slotIndex)}
                            title="Hapus Slot"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
              <button className="rpg-btn" onClick={() => setShowSlotPicker(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

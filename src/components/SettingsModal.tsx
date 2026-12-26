import React, { useRef } from 'react';
import { BookOpen, Compass, Download, Home, Music, Sparkles, Upload, Volume2, VolumeX } from 'lucide-react';
import { PLAYER_PRESETS } from '../data/customization';
import { audio } from '../engine/audio';
import { exportSaveToJson, validateAndImportSave } from '../engine/saveManager';
import { PlayerPreset, SaveData } from '../types/game';
import { GUI, RpgCloseButton } from './RpgUi';

interface SettingsModalProps {
  save: SaveData;
  muted: boolean;
  bgmEnabled: boolean;
  bgmVolume: number;
  sfxEnabled: boolean;
  sfxVolume: number;
  currentTrackLabel: string | null;
  onClose: () => void;
  onToggleMute: () => void;
  onToggleBgm: () => void;
  onChangeBgmVolume: (vol: number) => void;
  onToggleSfx: () => void;
  onChangeSfxVolume: (vol: number) => void;
  onUpdatePreset: (preset: PlayerPreset) => void;
  onToggleCoords: () => void;
  onReplayPrologue: () => void;
  onReplayTutorial: () => void;
  onReturnTitle: () => void;
  onImported: (next: SaveData) => void;
  onNotify: (kind: 'success' | 'error' | 'info', title: string, body?: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  save,
  muted,
  bgmEnabled,
  bgmVolume,
  sfxEnabled,
  sfxVolume,
  currentTrackLabel,
  onClose,
  onToggleMute,
  onToggleBgm,
  onChangeBgmVolume,
  onToggleSfx,
  onChangeSfxVolume,
  onUpdatePreset,
  onToggleCoords,
  onReplayPrologue,
  onReplayTutorial,
  onReturnTitle,
  onImported,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const next = validateAndImportSave(String(reader.result || ''), save.slotIndex);
        onImported(next);
        onNotify('success', 'Save Diimpor', `Progres ${next.playerName} dimuat ke Slot ${save.slotIndex}.`);
      } catch (err) {
        onNotify('error', 'Gagal Impor', err instanceof Error ? err.message : 'File tidak valid.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="rpg-panel anim-pop"
        onClick={(e) => e.stopPropagation()}
        style={{ width: 'min(520px, 95vw)', padding: 22 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src={GUI.settingsBtn} alt="" style={{ width: 28, height: 28, objectFit: 'contain' }} />
            <h2 className="font-display" style={{ fontSize: 18, color: '#f0cf7b' }}>
              PENGATURAN & SAVE
            </h2>
          </div>
          <RpgCloseButton onClick={onClose} size={32} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Preset Switcher */}
          <div className="rpg-panel-subtle" style={{ padding: 12 }}>
            <div className="font-display" style={{ fontSize: 11, fontWeight: 700, color: '#d4b26a', marginBottom: 8 }}>
              Kategori Pemain (Mode Belajar Awal)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {PLAYER_PRESETS.map((p) => (
                <button
                  key={p.id}
                  className={`rpg-btn rpg-btn-sm ${save.preset === p.id ? 'rpg-btn-gold' : ''}`}
                  onClick={() => onUpdatePreset(p.id)}
                >
                  {p.id === 'explorer' ? 'Pemula' : p.id === 'learner' ? 'Pelajar' : 'Coder'}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="rpg-panel-subtle" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13 }}>Suara Utama (Musik + SFX)</span>
              <button className="rpg-btn rpg-btn-sm" onClick={onToggleMute}>
                {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                {muted ? 'Mati' : 'Aktif'}
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Music size={14} color="#8cb4c9" />
                  <span>Musik Latar (BGM)</span>
                </div>
                {bgmEnabled && currentTrackLabel && (
                  <div style={{ fontSize: 11, color: '#d4b26a', marginTop: 2 }}>
                    ♪ {currentTrackLabel} — TomMusic
                  </div>
                )}
              </div>
              <button
                className={`rpg-btn rpg-btn-sm ${bgmEnabled ? 'rpg-btn-emerald' : ''}`}
                onClick={onToggleBgm}
              >
                {bgmEnabled ? 'Aktif' : 'Mati'}
              </button>
            </div>
            {bgmEnabled && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 12, color: '#b8b0a1', minWidth: 78 }}>Volume BGM</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(bgmVolume * 100)}
                  onChange={(e) => onChangeBgmVolume(Number(e.target.value) / 100)}
                  style={{ flex: 1, accentColor: '#d4b26a', cursor: 'pointer' }}
                  aria-label="Volume Musik Latar"
                />
                <span style={{ fontSize: 12, color: '#d4b26a', minWidth: 36, textAlign: 'right' }}>
                  {Math.round(bgmVolume * 100)}%
                </span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={14} color="#d4b26a" />
                <span>Efek Suara (SFX)</span>
              </div>
              <button
                className={`rpg-btn rpg-btn-sm ${sfxEnabled ? 'rpg-btn-emerald' : ''}`}
                onClick={onToggleSfx}
              >
                {sfxEnabled ? 'Aktif' : 'Mati'}
              </button>
            </div>
            {sfxEnabled && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 12, color: '#b8b0a1', minWidth: 78 }}>Volume SFX</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(sfxVolume * 100)}
                  onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
                  onMouseUp={() => audio.playClick()}
                  onTouchEnd={() => audio.playClick()}
                  onKeyUp={() => audio.playClick()}
                  style={{ flex: 1, accentColor: '#d4b26a', cursor: 'pointer' }}
                  aria-label="Volume Efek Suara"
                />
                <span style={{ fontSize: 12, color: '#d4b26a', minWidth: 36, textAlign: 'right' }}>
                  {Math.round(sfxVolume * 100)}%
                </span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13 }}>Tampilkan Koordinat Grid Arena (x,y)</span>
              <button
                className={`rpg-btn rpg-btn-sm ${save.settings.showGridCoords ? 'rpg-btn-emerald' : ''}`}
                onClick={onToggleCoords}
              >
                {save.settings.showGridCoords ? 'Tampil' : 'Sembunyi'}
              </button>
            </div>
          </div>

          {/* Story & Tutorial Replay */}
          <div className="rpg-panel-subtle" style={{ padding: 12 }}>
            <div className="font-display" style={{ fontSize: 11, fontWeight: 700, color: '#d4b26a', marginBottom: 6 }}>
              Cerita & Panduan Pemula
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button className="rpg-btn rpg-btn-sm" onClick={onReplayPrologue}>
                <BookOpen size={14} color="#8cb4c9" /> Putar Ulang Prolog
              </button>
              <button className="rpg-btn rpg-btn-sm" onClick={onReplayTutorial}>
                <Compass size={14} color="#7eb38a" /> Ulangi Tutorial
              </button>
            </div>
          </div>

          {/* Backup Save */}
          <div className="rpg-panel-subtle" style={{ padding: 12 }}>
            <div className="font-display" style={{ fontSize: 11, fontWeight: 700, color: '#d4b26a', marginBottom: 6 }}>
              Cadangkan Progres (Slot {save.slotIndex} — {save.playerName})
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                className="rpg-btn rpg-btn-arcane rpg-btn-sm"
                onClick={() => {
                  exportSaveToJson(save);
                  onNotify('success', 'File Save Diekspor', 'Simpan file JSON ini untuk backup/pindah perangkat.');
                }}
              >
                <Download size={14} /> Ekspor JSON
              </button>
              <button className="rpg-btn rpg-btn-sm" onClick={() => fileRef.current?.click()}>
                <Upload size={14} /> Impor JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                onChange={handleImport}
                style={{ display: 'none' }}
              />
            </div>
          </div>

          <button className="rpg-btn" onClick={onReturnTitle}>
            <Home size={15} /> Kembali ke Layar Utama
          </button>
        </div>
      </div>
    </div>
  );
};

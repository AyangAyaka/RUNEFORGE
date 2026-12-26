import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dices,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  FAMILIARS,
  FANTASY_NAME_SUGGESTIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  PLAYER_PRESETS,
  SHOP_ITEMS,
  SKIN_TONES,
} from '../data/customization';
import { drawFamiliarSprite, drawHeroSprite } from '../engine/pixelSprites';
import {
  CharacterAppearance,
  Direction,
  FamiliarId,
  PlayerPreset,
} from '../types/game';
import { RpgDivider, RpgKitButton } from './RpgUi';

interface CharacterCreatorProps {
  slotIndex: number;
  onCancel: () => void;
  onComplete: (params: {
    playerName: string;
    preset: PlayerPreset;
    appearance: CharacterAppearance;
    familiarId: FamiliarId;
  }) => void;
}

const STARTER_ROBES = SHOP_ITEMS.filter((i) => i.category === 'robe' && i.price === 0);
const STARTER_HATS = SHOP_ITEMS.filter((i) => i.category === 'hat' && i.price === 0);
const DIRS: Direction[] = ['S', 'E', 'N', 'W'];

export const CharacterCreator: React.FC<CharacterCreatorProps> = ({
  slotIndex,
  onCancel,
  onComplete,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [preset, setPreset] = useState<PlayerPreset>('learner');
  const [playerName, setPlayerName] = useState('Arka');
  const [familiarId, setFamiliarId] = useState<FamiliarId>('crystal_owl');
  const [dirIdx, setDirIdx] = useState(0);
  const [appearance, setAppearance] = useState<CharacterAppearance>({
    skinColor: SKIN_TONES[1],
    hairStyle: 'spiky',
    hairColor: HAIR_COLORS[0],
    robeId: 'robe_apprentice',
    hatId: 'hat_band',
  });

  const previewRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const draw = (ms: number) => {
      const t = ms / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Arcane pedestal background
      const grad = ctx.createRadialGradient(130, 120, 10, 130, 120, 120);
      grad.addColorStop(0, 'rgba(76, 201, 240, 0.25)');
      grad.addColorStop(1, 'rgba(13, 16, 27, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Magic circle floor
      ctx.fillStyle = 'rgba(212, 166, 74, 0.22)';
      ctx.beginPath();
      ctx.ellipse(98, 160, 44, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 207, 116, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = 'rgba(76, 201, 240, 0.2)';
      ctx.beginPath();
      ctx.ellipse(190, 162, 28, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      drawHeroSprite(ctx, 50, 62, 96, appearance, DIRS[dirIdx], t * 3);
      drawFamiliarSprite(ctx, 158, 94, 64, familiarId, 'skin_default', 'S', t);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [appearance, familiarId, dirIdx, step]);

  const randomizeName = () => {
    const pick =
      FANTASY_NAME_SUGGESTIONS[Math.floor(Math.random() * FANTASY_NAME_SUGGESTIONS.length)];
    setPlayerName(pick);
  };

  return (
    <div className="modal-backdrop rpg-backdrop-stone">
      <div
        className="rpg-panel anim-pop"
        style={{
          width: '100%',
          maxWidth: 940,
          maxHeight: '94vh',
          overflow: 'auto',
          padding: 22,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div>
            <span className="rpg-badge" style={{ marginBottom: 5 }}>
              Slot {slotIndex} • Langkah {step} dari 2
            </span>
            <h2 className="font-display" style={{ fontSize: 21, color: '#f0cf7b' }}>
              {step === 1 ? 'PILIH KATEGORI PEMAIN' : 'RANCANG PENYIHIR & FAMILIAR'}
            </h2>
          </div>
          <RpgKitButton kind="back" size={38} onClick={onCancel} title="Kembali ke Judul" />
        </div>
        <RpgDivider width={260} style={{ marginBottom: 14 }} />

        {step === 1 ? (
          <>
            <p style={{ fontSize: 14, color: '#d6d2c4', marginBottom: 18, lineHeight: 1.55 }}>
              Tenang—semua kategori bermain di <strong style={{ color: '#fff8e7' }}>1 dunia & alur quest yang sama</strong>. Pilihan ini hanya menyesuaikan porsi editor awal dan bantuan agar pas dengan pengalamanmu!
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 14,
              }}
            >
              {PLAYER_PRESETS.map((p) => {
                const selected = preset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPreset(p.id)}
                    style={{
                      textAlign: 'left',
                      cursor: 'pointer',
                      padding: 18,
                      borderRadius: 3,
                      border: selected ? '2px solid #d4b26a' : '1.5px solid rgba(179,142,70,0.3)',
                      background: selected
                        ? 'linear-gradient(180deg, rgba(40,46,66,0.94) 0%, rgba(22,25,38,0.96) 100%)'
                        : 'rgba(16,18,26,0.88)',
                      boxShadow: selected ? '0 0 20px rgba(212,178,106,0.18)' : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span className="rpg-badge" style={{ color: selected ? '#ece4d3' : '#d4b26a' }}>
                        {p.badge}
                      </span>
                      {selected && (
                        <span className="font-display" style={{ color: '#7eb38a', display: 'flex', alignItems: 'center', gap: 4, fontSize: 10.5, fontWeight: 700 }}>
                          <Check size={14} /> Dipilih
                        </span>
                      )}
                    </div>
                    <div className="font-display" style={{ fontSize: 17, fontWeight: 700, color: '#ece4d3' }}>{p.name}</div>
                    <div style={{ fontSize: 13, color: '#8cb4c9', marginBottom: 8 }}>{p.subtitle}</div>
                    <p style={{ fontSize: 14, color: '#c4bdb0', lineHeight: 1.48, marginBottom: 12 }}>
                      {p.description}
                    </p>
                    <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {p.perks.map((perk) => (
                        <li key={perk} style={{ fontSize: 13.5, color: '#dfd7c8', display: 'flex', gap: 6 }}>
                          <Sparkles size={13} color="#d4b26a" style={{ flexShrink: 0, marginTop: 3 }} />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end' }}>
              <button className="rpg-btn rpg-btn-gold" onClick={() => setStep(2)}>
                <span>Lanjut Kustomisasi Karakter</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '290px 1fr', gap: 22, alignItems: 'start' }}>
            {/* Live Pixel Preview */}
            <div className="rpg-panel-subtle" style={{ padding: 16, textAlign: 'center' }}>
              <canvas
                ref={previewRef}
                width={256}
                height={190}
                className="pixelated"
                style={{ width: '100%', height: 'auto', display: 'block', margin: '0 auto' }}
              />
              <button
                className="rpg-btn rpg-btn-sm"
                onClick={() => setDirIdx((i) => (i + 1) % DIRS.length)}
                style={{ marginTop: 8 }}
              >
                <RotateCcw size={13} /> Putar Arah
              </button>
              <div style={{ marginTop: 14, textAlign: 'left' }}>
                <label className="font-display" style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#d4b26a', marginBottom: 6 }}>
                  Nama Penyihir
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value.slice(0, 16))}
                    placeholder="Ketik namamu..."
                    style={{
                      flex: 1,
                      padding: '8px 10px',
                      borderRadius: 6,
                      border: '1.5px solid rgba(212,166,74,0.5)',
                      background: '#0d101b',
                      color: '#fff',
                      fontSize: 14,
                      fontWeight: 600,
                    }}
                  />
                  <button className="rpg-btn rpg-btn-sm" onClick={randomizeName} title="Nama Acak">
                    <Dices size={15} />
                  </button>
                </div>
              </div>
            </div>

            {/* Customization Controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Skin Tone */}
              <div>
                <div className="font-display" style={{ fontSize: 11, fontWeight: 700, color: '#d4b26a', marginBottom: 6 }}>Warna Kulit</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {SKIN_TONES.map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setAppearance((a) => ({ ...a, skinColor: tone }))}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 3,
                        background: tone,
                        cursor: 'pointer',
                        border: appearance.skinColor === tone ? '3px solid #d4b26a' : '2px solid #2d324d',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Hair Style */}
              <div>
                <div className="font-display" style={{ fontSize: 11, fontWeight: 700, color: '#d4b26a', marginBottom: 6 }}>Gaya Rambut</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {HAIR_STYLES.map((hs) => (
                    <button
                      key={hs.id}
                      type="button"
                      className={`rpg-btn rpg-btn-sm ${appearance.hairStyle === hs.id ? 'rpg-btn-gold' : ''}`}
                      onClick={() => setAppearance((a) => ({ ...a, hairStyle: hs.id }))}
                    >
                      {hs.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Hair Color */}
              <div>
                <div className="font-display" style={{ fontSize: 11, fontWeight: 700, color: '#d4b26a', marginBottom: 6 }}>Warna Rambut</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {HAIR_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setAppearance((a) => ({ ...a, hairColor: col }))}
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 3,
                        background: col,
                        cursor: 'pointer',
                        border: appearance.hairColor === col ? '3px solid #d4b26a' : '2px solid #2d324d',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Robe & Hat */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <div className="font-display" style={{ fontSize: 11, fontWeight: 700, color: '#d4b26a', marginBottom: 6 }}>Jubah Awal</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {STARTER_ROBES.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        className={`rpg-btn rpg-btn-sm ${appearance.robeId === r.id ? 'rpg-btn-gold' : ''}`}
                        onClick={() => setAppearance((a) => ({ ...a, robeId: r.id }))}
                        style={{ justifyContent: 'flex-start' }}
                      >
                        <span style={{ width: 12, height: 12, borderRadius: 3, background: r.previewColor, border: '1px solid #fff' }} />
                        {r.name}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="font-display" style={{ fontSize: 11, fontWeight: 700, color: '#d4b26a', marginBottom: 6 }}>Aksesoris Kepala</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {STARTER_HATS.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className={`rpg-btn rpg-btn-sm ${appearance.hatId === h.id ? 'rpg-btn-gold' : ''}`}
                        onClick={() => setAppearance((a) => ({ ...a, hatId: h.id }))}
                        style={{ justifyContent: 'flex-start' }}
                      >
                        {h.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Starter Familiar */}
              <div>
                <div className="font-display" style={{ fontSize: 11, fontWeight: 700, color: '#d4b26a', marginBottom: 6 }}>
                  Pilih Familiar Pendamping (yang akan kamu program!)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {FAMILIARS.map((fam) => {
                    const active = familiarId === fam.id;
                    return (
                      <button
                        key={fam.id}
                        type="button"
                        onClick={() => setFamiliarId(fam.id)}
                        style={{
                          padding: 10,
                          borderRadius: 8,
                          textAlign: 'left',
                          cursor: 'pointer',
                          border: active ? `2px solid ${fam.accent}` : '1.5px solid rgba(212,166,74,0.35)',
                          background: active ? 'rgba(42,48,80,0.95)' : 'rgba(18,22,36,0.8)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ width: 10, height: 10, borderRadius: '50%', background: fam.color }} />
                          <strong style={{ fontSize: 13, color: '#fff' }}>{fam.name}</strong>
                        </div>
                        <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                          {fam.species} • {fam.element}
                        </div>
                        <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 5, lineHeight: 1.35 }}>
                          {fam.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between' }}>
                <button className="rpg-btn" onClick={() => setStep(1)}>
                  <ArrowLeft size={16} /> Kembali
                </button>
                <button
                  className="rpg-btn rpg-btn-emerald"
                  onClick={() =>
                    onComplete({
                      playerName: playerName.trim() || 'Arka',
                      preset,
                      appearance,
                      familiarId,
                    })
                  }
                >
                  <Sparkles size={16} /> Mulai Petualangan!
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

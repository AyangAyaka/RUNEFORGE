import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  FastForward,
  Footprints,
  MessageCircle,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import { getFamiliarDef } from '../data/customization';
import { CHAPTER_PILLARS, getArrivalDialogue } from '../data/story';
import { WORLD_NPCS } from '../data/worldMap';
import { audio } from '../engine/audio';
import { drawNpcSprite } from '../engine/pixelSprites';
import { getCompletedMainQuestCount } from '../engine/progression';
import { SaveData } from '../types/game';
import { GuiIcon, RpgPortraitFrame, RpgProgressBar } from './RpgUi';

interface TutorialOverlayProps {
  save: SaveData;
  onStartMoveStep: () => void;
  onSkipTutorial: () => void;
  onFinishPostQ1: () => void;
  onOpenQuestLog: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  save,
  onStartMoveStep,
  onSkipTutorial,
  onFinishPostQ1,
  onOpenQuestLog,
}) => {
  const step = save.onboarding.tutorialStep;
  const familiarDef = getFamiliarDef(save.familiarId);
  const aldric = useMemo(() => WORLD_NPCS.find((n) => n.id === 'aldric')!, []);
  const welcomeLines = useMemo(
    () => getArrivalDialogue(save.playerName, familiarDef.name),
    [save.playerName, familiarDef.name]
  );

  const [lineIdx, setLineIdx] = useState(0);
  const [shownChars, setShownChars] = useState(0);
  const portraitRef = useRef<HTMLCanvasElement | null>(null);

  const fullText = welcomeLines[lineIdx] ?? '';
  const isDoneTyping = shownChars >= fullText.length;
  const isLastLine = lineIdx >= welcomeLines.length - 1;

  useEffect(() => {
    if (step !== 'welcome') return;
    setLineIdx(0);
  }, [step]);

  useEffect(() => {
    if (step !== 'welcome') return;
    setShownChars(0);
    const id = setInterval(() => {
      setShownChars((c) => {
        if (c >= fullText.length) {
          clearInterval(id);
          return c;
        }
        return c + 3;
      });
    }, 16);
    return () => clearInterval(id);
  }, [fullText, step]);

  useEffect(() => {
    if (step !== 'welcome') return;
    const c = portraitRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    drawNpcSprite(ctx, 8, 12, 64, aldric, 0);
  }, [step, aldric]);

  if (step === 'done') return null;

  /* ---- Step 1: Welcome Arrival Dialogue ---- */
  if (step === 'welcome') {
    const isCoder = save.preset === 'coder';
    return (
      <div className="modal-backdrop" style={{ zIndex: 45 }}>
        <div
          className="rpg-panel anim-pop"
          style={{ width: 'min(700px, 95vw)', padding: 22 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span className="rpg-badge">
              <Sparkles size={12} /> Kedatangan di Desa Akademi
            </span>
            <button
              className={`rpg-btn rpg-btn-sm ${isCoder ? 'rpg-btn-gold' : ''}`}
              onClick={() => {
                audio.playClick();
                onSkipTutorial();
              }}
            >
              <FastForward size={13} />
              <span>{isCoder ? 'Lewati Tutorial (Mode Coder)' : 'Lewati Tutorial'}</span>
            </button>
          </div>

          <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
            <RpgPortraitFrame size={84}>
              <canvas ref={portraitRef} width={80} height={80} className="pixelated" style={{ width: 66, height: 66 }} />
            </RpgPortraitFrame>
            <div style={{ flex: 1 }}>
              <div className="font-display" style={{ fontSize: 15, fontWeight: 700, color: '#d4b26a' }}>
                {aldric.name}{' '}
                <span style={{ fontSize: 12.5, color: '#8cb4c9', fontWeight: 600, fontFamily: 'var(--font-ui)' }}>• {aldric.role}</span>
              </div>
              <p
                onClick={() => {
                  if (!isDoneTyping) setShownChars(fullText.length);
                  else if (!isLastLine) setLineIdx((i) => i + 1);
                }}
                style={{
                  minHeight: 62,
                  fontSize: 15.5,
                  lineHeight: 1.6,
                  color: '#ece4d3',
                  marginTop: 6,
                  cursor: 'pointer',
                }}
              >
                {fullText.slice(0, shownChars)}
                {!isDoneTyping && <span style={{ color: '#d4b26a' }}>▌</span>}
              </p>
            </div>
          </div>

          {/* Mini 4 Pillars Road Preview */}
          <div
            className="rpg-panel-subtle"
            style={{
              marginTop: 14,
              padding: '10px 12px',
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 8,
            }}
          >
            {CHAPTER_PILLARS.map((p) => (
              <div key={p.id} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: p.color }}>
                  PILAR {p.roman}
                </div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#fff8e7', marginTop: 2 }}>
                  {p.title.replace('Pilar ', '')}
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: '#94a3b8' }}>
              Pesan {lineIdx + 1} / {welcomeLines.length}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              {!isLastLine ? (
                <button
                  className="rpg-btn rpg-btn-gold"
                  onClick={() => {
                    audio.playClick();
                    if (!isDoneTyping) setShownChars(fullText.length);
                    else setLineIdx((i) => i + 1);
                  }}
                >
                  Lanjut <ArrowRight size={15} />
                </button>
              ) : (
                <button
                  className="rpg-btn rpg-btn-emerald"
                  onClick={() => {
                    audio.playClick();
                    onStartMoveStep();
                  }}
                >
                  Siap! Mulai Panduan <ArrowRight size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---- Step 2 & 3: Non-blocking Top-Center Guided Banner ---- */
  if (step === 'move' || step === 'talk_aldric') {
    const isMove = step === 'move';
    return (
      <div
        style={{
          position: 'fixed',
          top: 14,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 25,
          width: 'min(390px, calc(100vw - 590px))',
          minWidth: 270,
          pointerEvents: 'none',
        }}
      >
        <div
          className="rpg-panel-hud anim-pop slot-glow-gold"
          style={{
            padding: '10px 14px',
            pointerEvents: 'auto',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="rpg-badge" style={{ fontSize: 10 }}>
              {isMove ? <Footprints size={11} /> : <MessageCircle size={11} />}
              {isMove ? 'PANDUAN 1/2' : 'PANDUAN 2/2'}
            </span>
            <button
              type="button"
              onClick={() => {
                audio.playClick();
                onSkipTutorial();
              }}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Lewati
            </button>
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#fff8e7', marginTop: 5, lineHeight: 1.4 }}>
            {isMove
              ? 'Coba bergerak menggunakan WASD / Panah atau klik tanah!'
              : 'Ikuti panah emas ke utara & bicara dengan Archmage Aldric [E] atau klik dia!'}
          </div>
        </div>
      </div>
    );
  }

  /* ---- Step 4: Post-Quest 1 Roadmap & HUD Tour ---- */
  const completedMain = getCompletedMainQuestCount(save);
  const recoveryPct = Math.min(100, Math.round((completedMain / 8) * 100));

  return (
    <div className="modal-backdrop" style={{ zIndex: 45 }}>
      <div className="rpg-panel anim-pop" style={{ width: 'min(680px, 95vw)', padding: 24 }}>
        <div className="font-display" style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#7eb38a', fontWeight: 700, fontSize: 11.5 }}>
          <Compass size={16} /> MANTRA PERTAMA BERHASIL!
        </div>
        <h2 className="font-display" style={{ fontSize: 20, color: '#d4b26a', marginTop: 4 }}>
          PETA PERJALANAN & ALAT PENYIHIR
        </h2>
        <p style={{ fontSize: 15, color: '#c4bdb0', marginTop: 6, lineHeight: 1.55 }}>
          Keren! Kamu baru saja menyalakan kembali sebagian kecil Inti Akademi. Selesaikan ke-8 quest di 4 Pilar Logika untuk mengalahkan wabah Glitch di Chapter 1!
        </p>

        {/* Academy Core Progress */}
        <div className="rpg-panel-subtle" style={{ padding: 12, marginTop: 14 }}>
          <div className="font-display" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 6 }}>
            <strong style={{ color: '#8cb4c9' }}>Pemulihan Inti Akademi Rune</strong>
            <strong style={{ color: '#d4b26a' }}>{recoveryPct}% ({completedMain}/8 Quest)</strong>
          </div>
          <RpgProgressBar variant="stamina" pct={recoveryPct} height={22} label={`${recoveryPct}%`} />
        </div>

        {/* HUD Tools Guide */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 10,
            marginTop: 14,
          }}
        >
          {[
            { icon: <GuiIcon name="papyrus" size={24} />, label: 'Quest [Q]', desc: 'Lihat Peta 4 Pilar Logika & langsung buka Arena mana saja.' },
            { icon: <GuiIcon name="potion" size={24} />, label: 'Grimoire [G]', desc: 'Ensiklopedia Python santai. Bisa dibuka di tengah Arena!' },
            { icon: <GuiIcon name="chest" size={24} />, label: 'Prestasi [P]', desc: 'Klaim hadiah XP & Gold dari pencapaianmu (ada yang menunggu!).' },
            { icon: <GuiIcon name="sack" size={24} />, label: 'Toko [B]', desc: 'Tukar Gold dengan Jubah, Topi Penyihir, & Skin Familiar.' },
          ].map((item) => (
            <div key={item.label} className="rpg-panel-subtle" style={{ padding: 10, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <div style={{ marginTop: 2 }}>{item.icon}</div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#fff8e7' }}>{item.label}</div>
                <div style={{ fontSize: 11.5, color: '#cbd5e1', lineHeight: 1.4 }}>{item.desc}</div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button
            className="rpg-btn"
            onClick={() => {
              audio.playClick();
              onOpenQuestLog();
            }}
          >
            <ScrollText size={15} /> Lihat Peta Quest
          </button>
          <button
            className="rpg-btn rpg-btn-emerald"
            onClick={() => {
              audio.playClick();
              onFinishPostQ1();
            }}
          >
            Siap Berpetualang! <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};

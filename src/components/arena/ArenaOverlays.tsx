import React, { useEffect, useRef } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { ARENA_COACH_STEPS } from '../../data/story';
import { drawFamiliarSprite, drawNpcSprite } from '../../engine/pixelSprites';
import { FamiliarDef, FamiliarId, NpcDef, QuestDefinition } from '../../types/game';
import { RpgPortraitFrame } from '../RpgUi';

interface ArenaHintsPanelProps {
  quest: QuestDefinition;
  hintsRevealed: number;
  onRevealMore: () => void;
  onClose: () => void;
}

export const ArenaHintsPanel: React.FC<ArenaHintsPanelProps> = ({
  quest,
  hintsRevealed,
  onRevealMore,
  onClose,
}) => (
  <div className="rpg-panel-subtle slot-glow-ember" style={{ padding: 10, flexShrink: 0 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
      <strong className="font-display" style={{ fontSize: 11.5, color: '#cc9360' }}>
        Kristal Petunjuk ({hintsRevealed}/3)
      </strong>
      <div style={{ display: 'flex', gap: 6 }}>
        {hintsRevealed < 3 && (
          <button
            className="rpg-btn rpg-btn-sm"
            style={{ padding: '2px 8px', fontSize: 11 }}
            onClick={onRevealMore}
          >
            Buka Hint {hintsRevealed + 1}
            {hintsRevealed === 2 ? ' (Maks 1★)' : ''}
          </button>
        )}
        <button
          className="rpg-btn rpg-btn-sm"
          style={{ padding: '2px 6px' }}
          onClick={onClose}
        >
          <X size={12} />
        </button>
      </div>
    </div>
    <div
      className="rpg-scroll"
      style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto', paddingRight: 4 }}
    >
      {quest.hints.slice(0, hintsRevealed).map((h) => (
        <div key={h.level} style={{ fontSize: 13.5, color: '#dfd7c8', background: '#11131b', padding: 8, borderRadius: 3 }}>
          <strong className="font-display" style={{ color: '#d4b26a', fontSize: 11 }}>
            Hint {h.level} — {h.title}:
          </strong>{' '}
          {h.text}
          {h.snippet && (
            <pre
              className="font-code"
              style={{
                marginTop: 6,
                padding: 6,
                background: '#090b10',
                borderRadius: 3,
                color: '#97c2a0',
                fontSize: 11.5,
                overflowX: 'auto',
              }}
            >
              {h.snippet}
            </pre>
          )}
        </div>
      ))}
    </div>
  </div>
);

interface ArenaBriefingOverlayProps {
  quest: QuestDefinition;
  npc: NpcDef;
  onClose: () => void;
}

export const ArenaBriefingOverlay: React.FC<ArenaBriefingOverlayProps> = ({
  quest,
  npc,
  onClose,
}) => {
  const npcPortraitRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = npcPortraitRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    drawNpcSprite(ctx, 8, 12, 56, npc, 0);
  }, [npc]);

  return (
    <div className="modal-backdrop" style={{ zIndex: 52 }} onClick={onClose}>
      <div
        className="rpg-panel anim-pop"
        onClick={(e) => e.stopPropagation()}
        style={{ width: 'min(580px, 94vw)', padding: 22 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <RpgPortraitFrame size={78}>
            <canvas ref={npcPortraitRef} width={72} height={72} className="pixelated" style={{ width: 60, height: 60 }} />
          </RpgPortraitFrame>
          <div>
            <span className="rpg-badge" style={{ fontSize: 10 }}>
              {quest.isSandbox ? 'ARENA LATIHAN' : `BRIEFING QUEST ${quest.order}/8`}
            </span>
            <h3 className="font-display" style={{ fontSize: 17, color: '#d4b26a', marginTop: 4 }}>
              {quest.title}
            </h3>
            <div style={{ fontSize: 13, color: '#8cb4c9', fontWeight: 600 }}>
              {npc.name} • {npc.role}
            </div>
          </div>
        </div>
        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {quest.narrativeIntro.map((line, idx) => (
            <p key={idx} style={{ fontSize: 15, lineHeight: 1.6, color: '#ece4d3' }}>
              {line}
            </p>
          ))}
        </div>
        <div className="rpg-panel-subtle" style={{ padding: '8px 12px', marginTop: 12, fontSize: 14 }}>
          <strong className="font-display" style={{ fontSize: 11, color: '#d4b26a' }}>Misi:</strong>{' '}
          {quest.objectiveSummary}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <button className="rpg-btn rpg-btn-emerald" onClick={onClose}>
            <span>Mulai Tantangan!</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};

interface ArenaCoachCardProps {
  coachStep: number;
  familiarDef: FamiliarDef;
  familiarId: FamiliarId;
  familiarSkinId: string;
  onPrev: () => void;
  onNext: () => void;
  onSkip: () => void;
}

export const ArenaCoachCard: React.FC<ArenaCoachCardProps> = ({
  coachStep,
  familiarDef,
  familiarId,
  familiarSkinId,
  onPrev,
  onNext,
  onSkip,
}) => {
  const coachFamRef = useRef<HTMLCanvasElement | null>(null);
  const activeCoach = ARENA_COACH_STEPS[coachStep];

  useEffect(() => {
    const c = coachFamRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    drawFamiliarSprite(ctx, 6, 8, 44, familiarId, familiarSkinId, 'S', 0);
  }, [coachStep, familiarId, familiarSkinId]);

  if (!activeCoach) return null;

  return (
    <div
      className="rpg-panel slot-glow-gold anim-pop"
      style={{
        position: 'fixed',
        bottom: 24,
        ...(activeCoach.targetId === 'editor' ? { left: 26 } : { right: 26 }),
        zIndex: 54,
        width: 'min(380px, calc(100vw - 40px))',
        padding: 16,
      }}
    >
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <RpgPortraitFrame size={62}>
          <canvas ref={coachFamRef} width={56} height={56} className="pixelated" style={{ width: 46, height: 46 }} />
        </RpgPortraitFrame>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="rpg-badge" style={{ fontSize: 10 }}>
              {familiarDef.name} • PANDUAN {coachStep + 1}/{ARENA_COACH_STEPS.length}
            </span>
            <button
              type="button"
              onClick={onSkip}
              style={{
                background: 'none',
                border: 'none',
                color: '#94a3b8',
                fontSize: 11,
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Lewati
            </button>
          </div>
          <div className="font-display" style={{ fontSize: 13.5, fontWeight: 700, color: '#d4b26a', marginTop: 4 }}>
            {activeCoach.title}
          </div>
          <p style={{ fontSize: 13.5, color: '#dfd7c8', lineHeight: 1.5, marginTop: 4 }}>
            {activeCoach.body}
          </p>
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        {coachStep > 0 && (
          <button className="rpg-btn rpg-btn-sm" onClick={onPrev}>
            Kembali
          </button>
        )}
        <button className="rpg-btn rpg-btn-emerald rpg-btn-sm" onClick={onNext}>
          {coachStep < ARENA_COACH_STEPS.length - 1 ? 'Lanjut →' : 'Mulai Coba!'}
        </button>
      </div>
    </div>
  );
};

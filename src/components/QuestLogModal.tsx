import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Lock, MapPin, Play } from 'lucide-react';
import { getQuestById, isQuestUnlocked, MAIN_QUESTS } from '../data/quests';
import { CHAPTER_PILLARS } from '../data/story';
import { WORLD_NPCS } from '../data/worldMap';
import { getCompletedMainQuestCount } from '../engine/progression';
import { QuestDefinition, SaveData } from '../types/game';
import { GuiIcon, RpgCloseButton, RpgProgressBar } from './RpgUi';

interface QuestLogModalProps {
  save: SaveData;
  onClose: () => void;
  onLaunchQuest: (questId: string) => void;
  onSelectActive: (questId: string) => void;
}

export const QuestLogModal: React.FC<QuestLogModalProps> = ({
  save,
  onClose,
  onLaunchQuest,
  onSelectActive,
}) => {
  const completedMain = getCompletedMainQuestCount(save);
  const recoveryPct = Math.min(100, Math.round((completedMain / MAIN_QUESTS.length) * 100));
  const sandboxQuest = getQuestById('q_sandbox');
  const listRef = useRef<HTMLDivElement | null>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const checkScrollHint = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setHasMoreBelow(el.scrollTop + el.clientHeight < el.scrollHeight - 12);
  }, []);

  useEffect(() => {
    checkScrollHint();
    const raf = requestAnimationFrame(checkScrollHint);
    window.addEventListener('resize', checkScrollHint);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', checkScrollHint);
    };
  }, [checkScrollHint, save.questProgress]);

  const renderQuestCard = (q: QuestDefinition) => {
    const unlocked = isQuestUnlocked(q, save.questProgress);
    const prog = save.questProgress[q.id];
    const npc = WORLD_NPCS.find((n) => n.id === q.npcId);
    const isActive = save.activeQuestId === q.id;
    const reqTitle = q.requires?.[0] ? getQuestById(q.requires[0]).title : '';

    return (
      <div
        key={q.id}
        className={`rpg-panel-subtle ${
          isActive ? 'slot-glow-arcane' : prog?.completed ? 'slot-glow-emerald' : ''
        }`}
        style={{
          padding: '11px 14px',
          opacity: unlocked ? 1 : 0.58,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="rpg-badge" style={{ fontSize: 9.5 }}>
              {q.isSandbox ? 'SANDBOX' : `Quest ${q.order}`}
            </span>
            <span className="font-display" style={{ fontSize: 10.5, color: '#8cb4c9', fontWeight: 700 }}>
              {q.conceptTag}
            </span>
            {prog?.completed && (
              <span className="font-display" style={{ fontSize: 10, color: '#7eb38a', display: 'inline-flex', alignItems: 'center', gap: 3, fontWeight: 700 }}>
                <CheckCircle2 size={12} /> Selesai
              </span>
            )}
            {!unlocked && (
              <span style={{ fontSize: 12.5, color: '#8f897d', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Lock size={12} /> Selesaikan "{reqTitle}" dulu
              </span>
            )}
          </div>
          <div className="font-display" style={{ fontSize: 15, fontWeight: 700, color: '#ece4d3', marginTop: 4 }}>
            {q.title}
          </div>
          <div style={{ fontSize: 13.5, color: '#c4bdb0', marginTop: 2, lineHeight: 1.35 }}>{q.objectiveSummary}</div>
          <div style={{ fontSize: 12.5, color: '#a39c8e', marginTop: 4, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <MapPin size={12} color="#b38e46" /> {npc?.name}
            </span>
            <span>+{q.rewards.xp} XP • +{q.rewards.gold} Gold</span>
            <span>Target 3★: ≤ {q.parLines} baris</span>
            {prog?.bestLines !== null && prog?.bestLines !== undefined && (
              <span style={{ color: '#7eb38a', fontWeight: 600 }}>Rekor: {prog.bestLines} baris</span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
          <div style={{ display: 'flex', gap: 2 }}>
            {[1, 2, 3].map((s) => (
              <GuiIcon
                key={s}
                name="star"
                size={18}
                dimmed={(prog?.bestStars ?? 0) < s}
              />
            ))}
          </div>
          {unlocked && (
            <div style={{ display: 'flex', gap: 6 }}>
              {!isActive && !q.isSandbox && (
                <button className="rpg-btn rpg-btn-sm" onClick={() => onSelectActive(q.id)}>
                  Lacak
                </button>
              )}
              <button className="rpg-btn rpg-btn-emerald rpg-btn-sm" onClick={() => onLaunchQuest(q.id)}>
                <Play size={12} /> Mulai
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="rpg-panel anim-pop"
        onClick={(e) => e.stopPropagation()}
        style={{ width: 'min(820px, 95vw)', maxHeight: '89vh', display: 'flex', flexDirection: 'column', padding: 20 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <GuiIcon name="papyrus" size={30} />
            <div>
              <span className="rpg-badge">Chapter 1 • Krisis Glitch di Kerajaan Aethel</span>
              <h2 className="font-display" style={{ fontSize: 19, color: '#d4b26a', marginTop: 3 }}>
                PETA PERJALANAN 4 PILAR
              </h2>
            </div>
          </div>
          <RpgCloseButton onClick={onClose} size={34} />
        </div>

        {/* Academy Core Recovery Banner */}
        <div className="rpg-panel-subtle" style={{ padding: 12, marginBottom: 12, flexShrink: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, marginBottom: 6 }}>
            <strong className="font-display" style={{ color: '#8cb4c9', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <GuiIcon name="key" size={16} /> Pemulihan Inti Akademi Rune
            </strong>
            <strong className="font-display" style={{ color: '#d4b26a', fontSize: 11.5 }}>
              {recoveryPct}% ({completedMain}/{MAIN_QUESTS.length} Quest Utama)
            </strong>
          </div>
          <RpgProgressBar variant="stamina" pct={recoveryPct} height={22} label={`${recoveryPct}%`} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginTop: 8 }}>
            {CHAPTER_PILLARS.map((p) => {
              const doneCount = p.questIds.filter((id) => save.questProgress[id]?.completed).length;
              const allDone = doneCount === p.questIds.length;
              return (
                <div
                  key={p.id}
                  className="font-display"
                  style={{
                    padding: '4px 8px',
                    borderRadius: 2,
                    fontSize: 10,
                    fontWeight: 700,
                    textAlign: 'center',
                    border: `1px solid ${allDone ? '#7eb38a' : p.color}88`,
                    background: allDone ? 'rgba(62,107,76,0.22)' : 'rgba(15,17,24,0.75)',
                    color: allDone ? '#97c2a0' : p.color,
                  }}
                >
                  Pilar {p.roman}: {doneCount}/{p.questIds.length}
                </div>
              );
            })}
          </div>
        </div>

        {/* Grouped 4-Pillar Quest List */}
        <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div
            ref={listRef}
            onScroll={checkScrollHint}
            className="rpg-scroll"
            style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14, paddingRight: 6, paddingBottom: 14 }}
          >
          {CHAPTER_PILLARS.map((pillar) => {
            const doneCount = pillar.questIds.filter((id) => save.questProgress[id]?.completed).length;
            return (
              <div key={pillar.id} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    paddingBottom: 4,
                    borderBottom: `1px solid ${pillar.color}4d`,
                  }}
                >
                  <div>
                    <strong className="font-display" style={{ fontSize: 13, color: pillar.color }}>
                      PILAR {pillar.roman} — {pillar.title}
                    </strong>
                    <span style={{ fontSize: 13, color: '#9e978b', marginLeft: 10 }}>
                      {pillar.conceptSummary}
                    </span>
                  </div>
                  <span className="font-display" style={{ fontSize: 10.5, fontWeight: 700, color: doneCount === 2 ? '#7eb38a' : '#a39c8e' }}>
                    {doneCount}/{pillar.questIds.length} Selesai
                  </span>
                </div>
                {pillar.questIds.map((qid) => renderQuestCard(getQuestById(qid)))}
              </div>
            );
          })}

          {/* Sandbox */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div style={{ paddingBottom: 4, borderBottom: '1px solid rgba(179,142,70,0.35)' }}>
              <strong className="font-display" style={{ fontSize: 12.5, color: '#d4b26a' }}>LATIHAN BEBAS</strong>
            </div>
            {renderQuestCard(sandboxQuest)}
          </div>

          {/* Chapter 2 Teaser */}
          <div
            className="rpg-panel-subtle slot-glow-epic"
            style={{
              padding: 14,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              opacity: 0.85,
            }}
          >
            <Lock size={20} color="#ac8ec4" style={{ flexShrink: 0 }} />
            <div>
              <strong className="font-display" style={{ fontSize: 13, color: '#d8cce0' }}>
                Chapter 2: Kota Alkemis Data (Segera Hadir)
              </strong>
              <div style={{ fontSize: 13, color: '#b8b0a1', marginTop: 2 }}>
                Lanjutkan pelacakan sinyal Glitch! Pelajari List, Dictionary, Fungsi Berparameter, & Otomasi Alkimia.
              </div>
            </div>
          </div>
          </div>

          {hasMoreBelow && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 10,
                bottom: 0,
                height: 62,
                background: 'linear-gradient(180deg, rgba(14,16,22,0) 0%, rgba(11,12,17,0.92) 78%, rgba(11,12,17,0.98) 100%)',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                paddingBottom: 6,
                pointerEvents: 'none',
              }}
            >
              <button
                type="button"
                onClick={() => listRef.current?.scrollBy({ top: 240, behavior: 'smooth' })}
                className="font-display"
                style={{
                  pointerEvents: 'auto',
                  cursor: 'pointer',
                  padding: '4px 12px',
                  borderRadius: 999,
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: '#f0cf7b',
                  background: 'rgba(20, 22, 30, 0.94)',
                  border: '1px solid rgba(179, 142, 70, 0.65)',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.65)',
                }}
              >
                ↓ Gulir ke bawah untuk Pilar lainnya
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

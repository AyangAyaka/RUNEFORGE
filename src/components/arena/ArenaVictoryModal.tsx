import React from 'react';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import {
  QuestRewardBreakdown,
  STAR3_BONUS_GOLD,
  STAR3_BONUS_XP,
} from '../../engine/progression';
import { QuestDefinition } from '../../types/game';
import { GuiIcon, RpgDivider } from '../RpgUi';

export interface ArenaVictorySummary {
  stars: number;
  rewards: QuestRewardBreakdown;
  leveledUp: boolean;
  newLevel: number;
  effectiveLines: number;
}

interface ArenaVictoryModalProps {
  quest: QuestDefinition;
  nextQuest: QuestDefinition | null;
  summary: ArenaVictorySummary;
  onTriggerEpilogue?: () => void;
  onLaunchQuest: (questId: string) => void;
  onRetry: () => void;
  onClose: () => void;
}

export const ArenaVictoryModal: React.FC<ArenaVictoryModalProps> = ({
  quest,
  nextQuest,
  summary,
  onTriggerEpilogue,
  onLaunchQuest,
  onRetry,
  onClose,
}) => {
  const { rewards } = summary;
  const hasStar3Bonus = rewards.starBonusXp > 0 || rewards.starBonusGold > 0;

  return (
    <div className="modal-backdrop" style={{ zIndex: 60 }}>
      <div className="rpg-panel anim-pop" style={{ width: 'min(460px, 95vw)', padding: 26, textAlign: 'center' }}>
        <div
          className="font-display"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            color: '#7eb38a',
            fontWeight: 700,
            fontSize: 12,
          }}
        >
          <CheckCircle2 size={16} /> QUEST SELESAI!
        </div>
        <h3 className="font-display" style={{ fontSize: 22, color: '#f0cf7b', marginTop: 6 }}>
          {quest.title}
        </h3>
        <RpgDivider width={210} style={{ marginTop: 6 }} />

        {/* 3-Star Display */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 14, margin: '14px 0' }}>
          {[1, 2, 3].map((s) => (
            <GuiIcon
              key={s}
              name="star"
              size={48}
              dimmed={summary.stars < s}
              style={
                summary.stars >= s
                  ? { filter: 'drop-shadow(0 0 12px rgba(240,207,123,0.7))' }
                  : undefined
              }
            />
          ))}
        </div>

        <div style={{ fontSize: 13.5, color: '#cbd5e1', marginBottom: 14 }}>
          Kode selesai dalam <strong style={{ color: '#fff' }}>{summary.effectiveLines}</strong> baris (Target 3★: ≤ {quest.parLines} baris)
        </div>

        {summary.leveledUp && (
          <div
            className="rpg-panel-subtle slot-glow-epic"
            style={{
              padding: '8px 12px',
              marginBottom: 12,
              color: '#f3e8ff',
              fontWeight: 800,
            }}
          >
            🎉 NAIK LEVEL! Sekarang Level {summary.newLevel}!
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginBottom: 8 }}>
          <span className="rpg-badge" style={{ fontSize: 12.5, padding: '5px 12px', color: '#8cb4c9' }}>
            <Sparkles size={14} /> +{rewards.totalXp} XP
          </span>
          <span className="rpg-badge" style={{ fontSize: 13, padding: '5px 12px', color: '#f0cf7b' }}>
            <GuiIcon name="coins" size={16} /> +{rewards.totalGold} Gold
          </span>
        </div>

        {/* Transparent Reward Breakdown */}
        <div
          className="rpg-panel-subtle"
          style={{
            padding: '7px 10px',
            marginBottom: 18,
            fontSize: 12.5,
            color: hasStar3Bonus ? '#d7e8d9' : '#c4bdb0',
            lineHeight: 1.45,
          }}
        >
          {rewards.isReplay ? (
            <span>Hadiah latihan ulang (25% dari hadiah awal)</span>
          ) : hasStar3Bonus ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span>
                Hadiah dasar: <strong>+{rewards.baseXp} XP</strong>, <strong>+{rewards.baseGold} Gold</strong>
              </span>
              <span style={{ color: '#f0cf7b' }}>
                Bonus Efisiensi 3★: <strong>+{rewards.starBonusXp} XP</strong>, <strong>+{rewards.starBonusGold} Gold</strong>
              </span>
            </div>
          ) : (
            <span>
              Hadiah dasar: <strong>+{rewards.baseXp} XP</strong>, <strong>+{rewards.baseGold} Gold</strong>{' '}
              (Raih 3★ untuk bonus +{STAR3_BONUS_XP} XP & +{STAR3_BONUS_GOLD} Gold!)
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {quest.id === 'q8_boss' && onTriggerEpilogue && (
            <button
              className="rpg-btn rpg-btn-gold"
              onClick={() => {
                onRetry();
                onTriggerEpilogue();
              }}
            >
              <span>✨ Lihat Epilog Chapter 1!</span>
              <ArrowRight size={16} />
            </button>
          )}
          {nextQuest && !quest.isSandbox && (
            <button
              className="rpg-btn rpg-btn-emerald"
              onClick={() => onLaunchQuest(nextQuest.id)}
            >
              <span>Lanjut: {nextQuest.title}</span>
              <ArrowRight size={16} />
            </button>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button className="rpg-btn" onClick={onRetry}>
              Ulangi / Optimasi
            </button>
            <button className="rpg-btn rpg-btn-gold" onClick={onClose}>
              Kembali ke Peta
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Check, Lock, Sparkles } from 'lucide-react';
import { ACHIEVEMENTS } from '../data/achievements';
import { SaveData } from '../types/game';
import { GuiIcon, RpgCloseButton } from './RpgUi';

interface AchievementModalProps {
  save: SaveData;
  onClose: () => void;
  onClaim: (achId: string) => void;
}

export const AchievementModal: React.FC<AchievementModalProps> = ({
  save,
  onClose,
  onClaim,
}) => {
  const unlockedCount = save.unlockedAchievements.length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="rpg-panel anim-pop"
        onClick={(e) => e.stopPropagation()}
        style={{ width: 'min(780px, 95vw)', maxHeight: '88vh', display: 'flex', flexDirection: 'column', padding: 20 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <GuiIcon name="chest" size={30} />
            <div>
              <h2 className="font-display" style={{ fontSize: 19, color: '#f0cf7b' }}>
                PRESTASI & ACHIEVEMENT
              </h2>
              <div style={{ fontSize: 12, color: '#b7b3a8' }}>
                Terbuka: {unlockedCount} / {ACHIEVEMENTS.length}
              </div>
            </div>
          </div>
          <RpgCloseButton onClick={onClose} size={34} />
        </div>

        <div
          style={{
            overflowY: 'auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: 10,
            paddingRight: 4,
          }}
        >
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = save.unlockedAchievements.includes(ach.id);
            const claimed = save.claimedAchievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`rpg-panel-subtle ${claimed ? 'slot-glow-emerald' : unlocked ? 'slot-glow-gold' : ''}`}
                style={{
                  padding: 13,
                  opacity: unlocked ? 1 : 0.65,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong className="font-display" style={{ fontSize: 13, color: unlocked ? '#ece4d3' : '#b8b0a1', display: 'flex', alignItems: 'center', gap: 6 }}>
                    {unlocked ? <GuiIcon name="star" size={16} /> : <Lock size={14} color="#64748b" />}
                    {ach.title}
                  </strong>
                  {claimed && (
                    <span style={{ fontSize: 11, color: '#4cc979', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <Check size={12} /> Diklaim
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.4 }}>{ach.description}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 6 }}>
                  <span style={{ fontSize: 11, color: '#f0cf7b', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <Sparkles size={11} color="#8cb4c9" /> +{ach.rewardXp} XP
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <GuiIcon name="coins" size={14} /> +{ach.rewardGold}G
                    </span>
                  </span>
                  {unlocked && !claimed && (
                    <button className="rpg-btn rpg-btn-gold rpg-btn-sm" onClick={() => onClaim(ach.id)}>
                      Klaim Hadiah
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

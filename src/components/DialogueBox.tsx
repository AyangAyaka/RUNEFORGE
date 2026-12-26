import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Play, ShoppingBag } from 'lucide-react';
import { getQuestById, isQuestUnlocked } from '../data/quests';
import { drawNpcSprite } from '../engine/pixelSprites';
import { NpcDef, SaveData } from '../types/game';
import { GuiIcon, RpgCloseButton, RpgPortraitFrame } from './RpgUi';

interface DialogueBoxProps {
  npc: NpcDef;
  save: SaveData;
  onClose: () => void;
  onLaunchQuest: (questId: string) => void;
  onOpenShop: () => void;
}

export const DialogueBox: React.FC<DialogueBoxProps> = ({
  npc,
  save,
  onClose,
  onLaunchQuest,
  onOpenShop,
}) => {
  const [lineIdx, setLineIdx] = useState(0);
  const [shownChars, setShownChars] = useState(0);
  const portraitRef = useRef<HTMLCanvasElement | null>(null);

  const lines = npc.greeting;
  const fullText = lines[lineIdx] || '';
  const isDoneTyping = shownChars >= fullText.length;
  const isLastLine = lineIdx >= lines.length - 1;

  // Typewriter effect
  useEffect(() => {
    setShownChars(0);
    const id = setInterval(() => {
      setShownChars((c) => {
        if (c >= fullText.length) {
          clearInterval(id);
          return c;
        }
        return c + 2;
      });
    }, 18);
    return () => clearInterval(id);
  }, [fullText]);

  // Draw NPC portrait
  useEffect(() => {
    const c = portraitRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    drawNpcSprite(ctx, 8, 12, 64, npc, 0);
  }, [npc]);

  const handleAdvance = () => {
    if (!isDoneTyping) {
      setShownChars(fullText.length);
      return;
    }
    if (!isLastLine) {
      setLineIdx((i) => i + 1);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 86,
        transform: 'translateX(-50%)',
        width: 'min(760px, calc(100vw - 32px))',
        zIndex: 35,
      }}
    >
      <div className="rpg-panel anim-pop" style={{ padding: 16 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          {/* NPC Pixel Portrait */}
          <RpgPortraitFrame size={84}>
            <canvas ref={portraitRef} width={80} height={80} className="pixelated" style={{ width: 66, height: 66 }} />
          </RpgPortraitFrame>

          {/* Speech Text */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <div>
                <strong className="font-display" style={{ fontSize: 16, color: '#f0cf7b' }}>{npc.name}</strong>
                <span style={{ fontSize: 13, color: '#8cb4c9', marginLeft: 8 }}>{npc.role}</span>
              </div>
              <RpgCloseButton onClick={onClose} size={30} />
            </div>
            <p
              onClick={handleAdvance}
              style={{
                minHeight: 46,
                fontSize: 15.5,
                lineHeight: 1.55,
                color: '#ece4d3',
                cursor: 'pointer',
              }}
            >
              {fullText.slice(0, shownChars)}
              {!isDoneTyping && <span style={{ color: '#d4b26a' }}>▌</span>}
            </p>
            {!isLastLine && (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button className="rpg-btn rpg-btn-gold rpg-btn-sm" onClick={handleAdvance}>
                  Lanjut <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Quest Cards / Shop CTA */}
        {isLastLine && (
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(212,166,74,0.35)' }}>
            {npc.isShop ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, color: '#cbd5e1' }}>
                  Tukar Gold hasil quest dengan Jubah, Topi Penyihir, & Skin Familiar!
                </span>
                <button className="rpg-btn rpg-btn-gold" onClick={onOpenShop}>
                  <ShoppingBag size={16} /> Buka Toko & Lemari
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 }}>
                {npc.questIds.map((qid) => {
                  const q = getQuestById(qid);
                  const unlocked = isQuestUnlocked(q, save.questProgress);
                  const prog = save.questProgress[qid];
                  return (
                    <button
                      key={qid}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onLaunchQuest(qid)}
                      className={`rpg-panel-subtle ${prog?.completed ? 'slot-glow-emerald' : unlocked ? 'slot-glow-gold' : ''}`}
                      style={{
                        padding: 10,
                        textAlign: 'left',
                        cursor: unlocked ? 'pointer' : 'not-allowed',
                        opacity: unlocked ? 1 : 0.45,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="font-display" style={{ fontSize: 10, color: '#8cb4c9', fontWeight: 700 }}>{q.conceptTag}</span>
                        <span style={{ display: 'inline-flex', gap: 1 }}>
                          {[1, 2, 3].map((s) => (
                            <GuiIcon
                              key={s}
                              name="star"
                              size={13}
                              dimmed={(prog?.bestStars ?? 0) < s}
                            />
                          ))}
                        </span>
                      </div>
                      <div className="font-display" style={{ fontWeight: 700, fontSize: 12.5, color: '#ece4d3', marginTop: 3 }}>
                        {q.isSandbox ? '' : `${q.order}. `}{q.title}
                      </div>
                      <div style={{ fontSize: 12.5, color: '#b8b0a1', marginTop: 4, display: 'flex', justifyContent: 'space-between' }}>
                        <span>+{q.rewards.xp} XP • +{q.rewards.gold}G</span>
                        {unlocked && (
                          <span className="font-display" style={{ color: '#7eb38a', fontSize: 10.5, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <Play size={11} /> Main
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

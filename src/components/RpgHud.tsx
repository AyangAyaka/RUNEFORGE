import React, { useEffect, useRef } from 'react';
import { MapPin, Play, Save, Volume2, VolumeX } from 'lucide-react';
import { getQuestById, MAIN_QUESTS } from '../data/quests';
import { getZoneName } from '../data/worldMap';
import { drawHeroSprite } from '../engine/pixelSprites';
import { getLevelFromXp, getTotalStars } from '../engine/progression';
import { SaveData } from '../types/game';
import { GuiIcon, RpgKitButton, RpgPortraitFrame, RpgProgressBar } from './RpgUi';

interface RpgHudProps {
  save: SaveData;
  muted: boolean;
  onOpenQuests: () => void;
  onOpenGrimoire: () => void;
  onOpenAchievements: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
  onQuickSave: () => void;
  onToggleMute: () => void;
  onLaunchQuest: (questId: string) => void;
}

export const RpgHud: React.FC<RpgHudProps> = ({
  save,
  muted,
  onOpenQuests,
  onOpenGrimoire,
  onOpenAchievements,
  onOpenShop,
  onOpenSettings,
  onQuickSave,
  onToggleMute,
  onLaunchQuest,
}) => {
  const portraitRef = useRef<HTMLCanvasElement | null>(null);
  const lvlInfo = getLevelFromXp(save.xp);
  const totalStars = getTotalStars(save);
  const maxStars = MAIN_QUESTS.length * 3;
  const unclaimedAch = save.unlockedAchievements.filter(
    (id) => !save.claimedAchievements.includes(id)
  ).length;
  const activeQuest = getQuestById(save.activeQuestId);
  const zoneName = getZoneName(save.playerPos.x, save.playerPos.y);
  const needsAldricIntro =
    activeQuest.id === 'q1_langkah' &&
    !save.questProgress['q1_langkah']?.completed &&
    !save.onboarding.talkedNpcIds.includes('aldric') &&
    !save.onboarding.seenBriefingIds.includes('q1_langkah');

  useEffect(() => {
    const c = portraitRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    drawHeroSprite(ctx, 2, 4, 44, save.appearance, 'S', 0);
  }, [save.appearance]);

  return (
    <>
      {/* Top-Left Character Status Card */}
      <div
        className="rpg-panel-hud"
        style={{
          position: 'fixed',
          top: 12,
          left: 12,
          zIndex: 15,
          padding: '8px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: 11,
          minWidth: 278,
        }}
      >
        <RpgPortraitFrame size={56}>
          <canvas ref={portraitRef} width={48} height={48} className="pixelated" style={{ width: 42, height: 42 }} />
        </RpgPortraitFrame>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <strong
              className="font-display"
              style={{
                fontSize: 14,
                color: '#f5e6c0',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {save.playerName}
            </strong>
            <span className="rpg-badge" style={{ fontSize: 10 }}>
              Lv.{lvlInfo.level}
            </span>
          </div>
          <div style={{ fontSize: 12.5, color: '#8cb4c9', marginTop: 1 }}>{lvlInfo.title}</div>

          {/* Stone Mana/XP bar */}
          <div style={{ marginTop: 4 }}>
            <RpgProgressBar
              variant="mana"
              pct={lvlInfo.progressPct}
              height={17}
              label={`XP ${lvlInfo.currentLevelXp}/${lvlInfo.nextLevelXp}`}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', fontSize: 11, marginTop: 3, gap: 10 }}>
              <span style={{ color: '#d4b26a', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <GuiIcon name="coins" size={14} /> {save.gold}
              </span>
              <span style={{ color: '#d4b26a', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <GuiIcon name="star" size={14} /> {totalStars}/{maxStars}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Top-Right Active Quest Tracker & Zone */}
      <div
        className="rpg-panel-hud"
        style={{
          position: 'fixed',
          top: 12,
          right: 12,
          zIndex: 15,
          padding: '8px 12px',
          width: 272,
        }}
      >
        <div style={{ fontSize: 12, fontWeight: 700, color: '#b8b0a1', marginBottom: 3, display: 'flex', alignItems: 'center', gap: 5 }}>
          <MapPin size={12} color="#8cb4c9" />
          <span>{zoneName}</span>
        </div>
        <div style={{ fontSize: 12, fontWeight: 800, color: '#d4b26a', display: 'flex', alignItems: 'center', gap: 5 }}>
          <GuiIcon name="papyrus" size={16} />
          <span className="font-display" style={{ fontSize: 11.5 }}>
            {needsAldricIntro ? 'Misi Pembuka' : 'Quest Aktif'}
          </span>
        </div>
        {needsAldricIntro ? (
          <>
            <div className="font-display" style={{ fontSize: 12.5, fontWeight: 700, color: '#ece4d3', marginTop: 2 }}>
              Temui Archmage Aldric
            </div>
            <div style={{ fontSize: 12.5, color: '#c4bdb0', marginTop: 2, lineHeight: 1.35 }}>
              Ikuti panah emas ke utara (Halaman Akademi) lalu klik Aldric atau tekan [E] untuk menerima ujian pertamamu.
            </div>
            <div
              className="font-display"
              style={{
                width: '100%',
                marginTop: 7,
                padding: '5px 8px',
                borderRadius: 3,
                border: '1px solid rgba(212, 178, 106, 0.5)',
                background: 'rgba(117, 90, 42, 0.25)',
                color: '#f0cf7b',
                fontSize: 10.5,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                textAlign: 'center',
              }}
            >
              <MapPin size={12} /> Menunggu arahan Archmage Aldric
            </div>
          </>
        ) : (
          <>
            <div className="font-display" style={{ fontSize: 12.5, fontWeight: 700, color: '#ece4d3', marginTop: 2 }}>
              {activeQuest.order}. {activeQuest.title}
            </div>
            <div style={{ fontSize: 12.5, color: '#c4bdb0', marginTop: 2, lineHeight: 1.35 }}>
              {activeQuest.objectiveSummary}
            </div>
            <button
              className="rpg-btn rpg-btn-emerald rpg-btn-sm"
              style={{ width: '100%', marginTop: 7 }}
              onClick={() => onLaunchQuest(activeQuest.id)}
            >
              <Play size={13} /> Buka Arena Koding
            </button>
          </>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div
        className="rpg-panel-hud"
        style={{
          position: 'fixed',
          bottom: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 15,
          padding: '6px 10px',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          flexWrap: 'nowrap',
        }}
      >
        <button className="rpg-btn rpg-btn-sm" onClick={onOpenQuests}>
          <GuiIcon name="papyrus" size={17} />
          <span>Quest [Q]</span>
        </button>
        <button className="rpg-btn rpg-btn-sm" onClick={onOpenGrimoire}>
          <GuiIcon name="potion" size={17} />
          <span>Grimoire [G]</span>
        </button>
        <button className="rpg-btn rpg-btn-sm" onClick={onOpenAchievements} style={{ position: 'relative' }}>
          <GuiIcon name="chest" size={17} />
          <span>Prestasi [P]</span>
          {unclaimedAch > 0 && (
            <span
              style={{
                position: 'absolute',
                top: -6,
                right: -6,
                background: '#dc2626',
                color: '#fff',
                fontSize: 10,
                fontWeight: 800,
                width: 18,
                height: 18,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1.5px solid #f0cf7b',
              }}
            >
              {unclaimedAch}
            </span>
          )}
        </button>
        <button className="rpg-btn rpg-btn-sm" onClick={onOpenShop}>
          <GuiIcon name="sack" size={17} />
          <span>Toko [B]</span>
        </button>
        <button className="rpg-btn rpg-btn-sm" onClick={onQuickSave} title="Simpan Sekarang" style={{ padding: '6px 10px' }}>
          <Save size={15} color="#4cc979" />
        </button>
        <button className="rpg-btn rpg-btn-sm" onClick={onToggleMute} title="Toggle Suara" style={{ padding: '6px 10px' }}>
          {muted ? <VolumeX size={15} color="#94a3b8" /> : <Volume2 size={15} color="#58c9e8" />}
        </button>
        <RpgKitButton kind="settings" size={34} onClick={onOpenSettings} title="Pengaturan & Slot" />
      </div>

      {/* Controls helper chip bottom-left */}
      <div
        className="rpg-panel-subtle"
        style={{
          position: 'fixed',
          bottom: 12,
          left: 12,
          zIndex: 14,
          padding: '5px 9px',
          fontSize: 10.5,
          lineHeight: 1.45,
          color: '#cbd5e1',
          pointerEvents: 'none',
          maxWidth: 205,
        }}
      >
        <div>
          <strong className="font-display" style={{ color: '#d4b26a', fontSize: 10 }}>WASD / Klik</strong> Jalan •{' '}
          <strong className="font-display" style={{ color: '#d4b26a', fontSize: 10 }}>[E]</strong> Bicara
        </div>
        <div>
          <strong className="font-display" style={{ color: '#d4b26a', fontSize: 10 }}>Klik Kanan / Geser</strong> Kamera
        </div>
      </div>
    </>
  );
};

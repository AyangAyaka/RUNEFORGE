import { useCallback, useEffect, useState } from 'react';
import { AchievementModal } from './components/AchievementModal';
import { ChapterEpilogueModal } from './components/ChapterEpilogueModal';
import { CharacterCreator } from './components/CharacterCreator';
import { CodingArenaModal } from './components/CodingArenaModal';
import { DialogueBox } from './components/DialogueBox';
import { GrimoireModal } from './components/GrimoireModal';
import { OverworldCanvas } from './components/OverworldCanvas';
import { PrologueCutscene } from './components/PrologueCutscene';
import { QuestLogModal } from './components/QuestLogModal';
import { RpgHud } from './components/RpgHud';
import { SettingsModal } from './components/SettingsModal';
import { ShopWardrobeModal } from './components/ShopWardrobeModal';
import { TitleScreen } from './components/TitleScreen';
import { ToastLayer } from './components/ToastLayer';
import { TutorialOverlay } from './components/TutorialOverlay';
import { ACHIEVEMENTS } from './data/achievements';
import { PLAYER_PRESETS } from './data/customization';
import { getNextQuest, getQuestById } from './data/quests';
import { DEFAULT_SPAWN, getZoneName } from './data/worldMap';
import { audio } from './engine/audio';
import { bgm, BGM_TRACKS, resolveBgmTrack } from './engine/bgmManager';
import { evaluateNewAchievements, getLevelFromXp } from './engine/progression';
import { createNewSave, loadGame, saveGame } from './engine/saveManager';
import {
  CharacterAppearance,
  Direction,
  EditorMode,
  FamiliarId,
  NpcDef,
  PlayerPreset,
  RuneBlock,
  SaveData,
  ShopItem,
  ToastMessage,
} from './types/game';

type Screen = 'title' | 'creator' | 'prologue' | 'world';
type ActiveModal =
  | null
  | 'quests'
  | 'achievements'
  | 'shop'
  | 'settings'
  | 'arena';

export function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [pendingSlot, setPendingSlot] = useState(1);
  const [save, setSave] = useState<SaveData | null>(null);
  const [muted, setMuted] = useState(() => audio.isMuted());
  const [bgmEnabled, setBgmEnabled] = useState(() => bgm.isBgmEnabled());
  const [bgmVolume, setBgmVolume] = useState(() => bgm.getVolume());
  const [sfxEnabled, setSfxEnabled] = useState(() => audio.isSfxEnabled());
  const [sfxVolume, setSfxVolume] = useState(() => audio.getSfxVolume());
  const [prologueSceneId, setPrologueSceneId] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [grimoireOpen, setGrimoireOpen] = useState(false);
  const [isPrologueReplay, setIsPrologueReplay] = useState(false);
  const [epilogueOpen, setEpilogueOpen] = useState(false);
  const [activeNpc, setActiveNpc] = useState<NpcDef | null>(null);
  const [arenaQuestId, setArenaQuestId] = useState<string>('q1_langkah');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((kind: ToastMessage['kind'], title: string, body?: string) => {
    const id = `t_${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev.slice(-2), { id, kind, title, body }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const commitSave = useCallback(
    (updater: (prev: SaveData) => SaveData, checkAch = true) => {
      setSave((prev) => {
        if (!prev) return prev;
        let next = updater(prev);
        if (next === prev) return prev;
        if (checkAch) {
          const newlyUnlocked = evaluateNewAchievements(next);
          if (newlyUnlocked.length > 0) {
            next = {
              ...next,
              unlockedAchievements: [...next.unlockedAchievements, ...newlyUnlocked],
            };
            for (const aid of newlyUnlocked) {
              const def = ACHIEVEMENTS.find((a) => a.id === aid);
              if (def) {
                audio.playAchievement();
                pushToast('achievement', `Prestasi Terbuka: ${def.title}`, 'Buka tab Prestasi [P] untuk klaim hadiah!');
              }
            }
          }
        }
        saveGame(next);
        return next;
      });
    },
    [pushToast]
  );

  // Global keyboard shortcuts only when walking freely in overworld
  useEffect(() => {
    if (screen !== 'world') return;
    const onKey = (e: KeyboardEvent) => {
      if (activeModal === 'arena') return; // Never steal typing keys in code editor!
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const k = e.key.toLowerCase();
      if (k === 'escape') {
        if (grimoireOpen) {
          audio.playClosePanel();
          setGrimoireOpen(false);
          return;
        }
        if (activeModal || activeNpc) {
          audio.playClosePanel();
        }
        setActiveModal(null);
        setActiveNpc(null);
        return;
      }
      if (k === 'q') {
        setActiveNpc(null);
        setActiveModal((m) => {
          if (m === 'quests') {
            audio.playClosePanel();
            return null;
          }
          audio.playOpenPanel();
          return 'quests';
        });
      } else if (k === 'g') {
        setGrimoireOpen((open) => {
          if (open) audio.playClosePanel();
          else audio.playOpenPanel();
          return !open;
        });
      } else if (k === 'p') {
        setActiveNpc(null);
        setActiveModal((m) => {
          if (m === 'achievements') {
            audio.playClosePanel();
            return null;
          }
          audio.playOpenPanel();
          return 'achievements';
        });
      } else if (k === 'b') {
        setActiveNpc(null);
        setActiveModal((m) => {
          if (m === 'shop') {
            audio.playClosePanel();
            return null;
          }
          audio.playOpenPanel();
          return 'shop';
        });
      } else if (k === 'm') {
        const nextMuted = !audio.isMuted();
        audio.setMuted(nextMuted);
        bgm.setMasterMuted(nextMuted);
        setMuted(nextMuted);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, activeModal, grimoireOpen]);

  const currentZoneName = save ? getZoneName(save.playerPos.x, save.playerPos.y) : undefined;
  const arenaQuest = activeModal === 'arena' ? getQuestById(arenaQuestId) : null;
  const resolvedTrackId = resolveBgmTrack({
    screen,
    prologueSceneId,
    epilogueOpen,
    activeModal,
    grimoireOpen,
    arenaQuestHasEnemies: Boolean(arenaQuest && arenaQuest.grid.enemies.length > 0),
    arenaQuestIsSandbox: Boolean(arenaQuest?.isSandbox),
    zoneName: currentZoneName,
  });

  // Sync master mute with BGM controller
  useEffect(() => {
    bgm.setMasterMuted(muted);
  }, [muted]);

  // Switch background music dynamically based on player state/location
  useEffect(() => {
    bgm.playTrack(resolvedTrackId);
  }, [resolvedTrackId]);

  const handleToggleBgm = () => {
    audio.playClick();
    const next = !bgmEnabled;
    bgm.setBgmEnabled(next);
    setBgmEnabled(next);
  };

  const handleChangeBgmVolume = (vol: number) => {
    bgm.setVolume(vol);
    setBgmVolume(vol);
  };

  const handleToggleSfx = () => {
    const next = !sfxEnabled;
    audio.setSfxEnabled(next);
    setSfxEnabled(next);
    if (next) audio.playClick();
  };

  const handleChangeSfxVolume = (vol: number) => {
    audio.setSfxVolume(vol);
    setSfxVolume(vol);
  };

  const handleToggleMute = () => {
    const next = !muted;
    audio.setMuted(next);
    bgm.setMasterMuted(next);
    setMuted(next);
    if (save) {
      commitSave((s) => ({ ...s, settings: { ...s.settings, muted: next } }), false);
    }
  };

  const handleContinue = (slotIndex: number) => {
    audio.playClick();
    const loaded = loadGame(slotIndex);
    if (loaded) {
      setSave(loaded);
      setIsPrologueReplay(false);
      if (!loaded.onboarding.prologueSeen) {
        setScreen('prologue');
      } else {
        setScreen('world');
        pushToast('info', `Selamat datang kembali, ${loaded.playerName}!`, 'Lanjutkan petualanganmu di Desa Akademi.');
      }
    }
  };

  const handleStartNewGame = (slotIndex: number) => {
    audio.playClick();
    setPendingSlot(slotIndex);
    setScreen('creator');
  };

  const handleCreatorComplete = (params: {
    playerName: string;
    preset: PlayerPreset;
    appearance: CharacterAppearance;
    familiarId: FamiliarId;
  }) => {
    audio.playLevelUp();
    const fresh = createNewSave({ slotIndex: pendingSlot, ...params });
    saveGame(fresh);
    setSave(fresh);
    setActiveModal(null);
    setActiveNpc(null);
    setIsPrologueReplay(false);
    setScreen('prologue');
  };

  const handlePrologueComplete = () => {
    audio.playClick();
    commitSave(
      (s) => ({
        ...s,
        onboarding: { ...s.onboarding, prologueSeen: true },
      }),
      false
    );
    setIsPrologueReplay(false);
    setScreen('world');
  };

  const handleLaunchQuest = useCallback(
    (questId: string) => {
      audio.playOpenPanel();
      setActiveNpc(null);
      setArenaQuestId(questId);
      setActiveModal('arena');
      commitSave((s) => ({ ...s, activeQuestId: questId }), false);
    },
    [commitSave]
  );

  const handleUpdatePlayerPos = useCallback(
    (pos: { x: number; y: number; dir: Direction }) => {
      setSave((prev) => {
        if (!prev) return prev;
        const next = { ...prev, playerPos: pos };
        saveGame(next);
        return next;
      });
    },
    []
  );

  const handleInteractNpc = useCallback(
    (npc: NpcDef) => {
      audio.playDialogueBlip(npc.id);
      setActiveNpc(npc);
      commitSave((s) => {
        if (s.onboarding.talkedNpcIds.includes(npc.id)) return s;
        return {
          ...s,
          onboarding: {
            ...s.onboarding,
            talkedNpcIds: [...s.onboarding.talkedNpcIds, npc.id],
          },
        };
      }, false);
    },
    [commitSave]
  );

  const handleReadSign = useCallback(
    (text: string) => {
      audio.playClick();
      pushToast('info', 'Papan Petunjuk', text);
    },
    [pushToast]
  );

  const handleQuestCompleted = (payload: {
    questId: string;
    stars: number;
    effectiveLines: number;
    usedLoop: boolean;
    usedCodeMode: boolean;
    usedFullSolutionHint: boolean;
    slimesDefeated: number;
    crystalsCollected: number;
    code: string;
    blocks: RuneBlock[];
    xpGained: number;
    goldGained: number;
  }): { leveledUp: boolean; newLevel: number } => {
    let leveledUp = false;
    let newLevel = save?.level ?? 1;
    bgm.duck(1800, 0.35);

    commitSave((s) => {
      const prevProg = s.questProgress[payload.questId] ?? {
        completed: false,
        bestStars: 0,
        bestLines: null,
        attempts: 1,
        hintsUsed: 0,
      };
      const isFirstClear = !prevProg.completed;
      const isFirstTryWin = isFirstClear && prevProg.attempts <= 1;

      const nextXp = s.xp + payload.xpGained;
      const lvlInfo = getLevelFromXp(nextXp);
      if (lvlInfo.level > s.level) {
        leveledUp = true;
        newLevel = lvlInfo.level;
        audio.playLevelUp();
      }

      const nextQ = getNextQuest(payload.questId);
      return {
        ...s,
        xp: nextXp,
        level: lvlInfo.level,
        gold: s.gold + payload.goldGained,
        activeQuestId:
          isFirstClear && nextQ ? nextQ.id : s.activeQuestId,
        questProgress: {
          ...s.questProgress,
          [payload.questId]: {
            completed: true,
            bestStars: Math.max(prevProg.bestStars, payload.stars),
            bestLines:
              prevProg.bestLines === null
                ? payload.effectiveLines
                : Math.min(prevProg.bestLines, payload.effectiveLines),
            attempts: prevProg.attempts,
            hintsUsed: Math.max(prevProg.hintsUsed, payload.usedFullSolutionHint ? 3 : 0),
            lastCode: payload.code,
            lastBlocks: payload.blocks,
          },
        },
        stats: {
          ...s.stats,
          totalSlimesDefeated: s.stats.totalSlimesDefeated + payload.slimesDefeated,
          totalCrystalsCollected: s.stats.totalCrystalsCollected + payload.crystalsCollected,
          firstTryWins: s.stats.firstTryWins + (isFirstTryWin ? 1 : 0),
          codeModeWins: s.stats.codeModeWins + (payload.usedCodeMode ? 1 : 0),
          loopUsedOnQ3: s.stats.loopUsedOnQ3 || (payload.questId === 'q3_jembatan' && payload.usedLoop),
        },
      };
    });

    return { leveledUp, newLevel };
  };

  const handleRecordRunAttempt = (questId: string, hintsUsed: number) => {
    commitSave((s) => {
      const prev = s.questProgress[questId] ?? {
        completed: false,
        bestStars: 0,
        bestLines: null,
        attempts: 0,
        hintsUsed: 0,
      };
      return {
        ...s,
        stats: { ...s.stats, totalRuns: s.stats.totalRuns + 1 },
        questProgress: {
          ...s.questProgress,
          [questId]: {
            ...prev,
            attempts: prev.attempts + 1,
            hintsUsed: Math.max(prev.hintsUsed, hintsUsed),
          },
        },
      };
    }, false);
  };

  const handleBuyItem = (item: ShopItem) => {
    if (!save || save.level < item.minLevel || save.gold < item.price || save.ownedItemIds.includes(item.id)) return;
    audio.playBuy();
    commitSave((s) => ({
      ...s,
      gold: s.gold - item.price,
      ownedItemIds: [...s.ownedItemIds, item.id],
    }));
    pushToast('gold', `Berhasil Membeli ${item.name}!`, 'Langsung klik "Pakai" untuk memakainya.');
  };

  const handleEquipItem = (item: ShopItem) => {
    audio.playEquip();
    commitSave((s) => {
      if (item.category === 'robe') {
        return { ...s, appearance: { ...s.appearance, robeId: item.id } };
      }
      if (item.category === 'hat') {
        return { ...s, appearance: { ...s.appearance, hatId: item.id } };
      }
      return {
        ...s,
        familiarSkinId: item.id,
        stats: { ...s.stats, skinChanges: s.stats.skinChanges + 1 },
      };
    });
    pushToast('success', `${item.name} Dipakai!`, 'Tampilan karaktermu langsung diperbarui.');
  };

  const handleClaimAchievement = (achId: string) => {
    const def = ACHIEVEMENTS.find((a) => a.id === achId);
    if (!def) return;
    audio.playBuy();
    commitSave((s) => {
      const nextXp = s.xp + def.rewardXp;
      const lvl = getLevelFromXp(nextXp).level;
      return {
        ...s,
        xp: nextXp,
        level: lvl,
        gold: s.gold + def.rewardGold,
        claimedAchievements: [...s.claimedAchievements, achId],
      };
    }, false);
    pushToast('gold', `Hadiah Diklaim: ${def.title}`, `+${def.rewardXp} XP • +${def.rewardGold} Gold`);
  };

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
      {screen === 'title' && (
        <TitleScreen
          muted={muted}
          onToggleMute={handleToggleMute}
          onContinue={handleContinue}
          onStartNewGame={handleStartNewGame}
          onNotify={(kind, title, body) => pushToast(kind, title, body)}
          onImported={(imported) => {
            setSave(imported);
            setScreen('world');
          }}
        />
      )}

      {screen === 'creator' && (
        <CharacterCreator
          slotIndex={pendingSlot}
          onCancel={() => setScreen('title')}
          onComplete={handleCreatorComplete}
        />
      )}

      {screen === 'prologue' && save && (
        <PrologueCutscene
          save={save}
          isReplay={isPrologueReplay}
          onSceneChange={setPrologueSceneId}
          onComplete={handlePrologueComplete}
        />
      )}

      {screen === 'world' && save && (
        <>
          <OverworldCanvas
            save={save}
            controlsLocked={
              activeModal !== null ||
              activeNpc !== null ||
              grimoireOpen ||
              epilogueOpen ||
              save.onboarding.tutorialStep === 'welcome' ||
              save.onboarding.tutorialStep === 'post_q1'
            }
            waypointTarget={
              save.onboarding.tutorialStep === 'move' || save.onboarding.tutorialStep === 'talk_aldric'
                ? { x: 18, y: 7 }
                : null
            }
            onFirstMove={() => {
              audio.playTurn();
              commitSave(
                (s) =>
                  s.onboarding.tutorialStep === 'move'
                    ? { ...s, onboarding: { ...s.onboarding, tutorialStep: 'talk_aldric' } }
                    : s,
                false
              );
            }}
            onUpdatePlayerPos={handleUpdatePlayerPos}
            onInteractNpc={handleInteractNpc}
            onReadSign={handleReadSign}
          />

          <TutorialOverlay
            save={save}
            onStartMoveStep={() => {
              commitSave(
                (s) => ({ ...s, onboarding: { ...s.onboarding, tutorialStep: 'move' } }),
                false
              );
            }}
            onSkipTutorial={() => {
              commitSave(
                (s) => ({
                  ...s,
                  onboarding: {
                    ...s.onboarding,
                    tutorialStep: 'done',
                    arenaTutorialDone: true,
                  },
                }),
                false
              );
              pushToast('info', 'Tutorial Dilewati', 'Tekan [Q] untuk membuka Peta Quest kapan saja!');
            }}
            onFinishPostQ1={() => {
              commitSave(
                (s) => ({ ...s, onboarding: { ...s.onboarding, tutorialStep: 'done' } }),
                false
              );
            }}
            onOpenQuestLog={() => {
              commitSave(
                (s) => ({ ...s, onboarding: { ...s.onboarding, tutorialStep: 'done' } }),
                false
              );
              setActiveModal('quests');
            }}
          />

          <RpgHud
            save={save}
            muted={muted}
            onOpenQuests={() => {
              audio.playOpenPanel();
              setActiveNpc(null);
              setActiveModal('quests');
            }}
            onOpenGrimoire={() => {
              audio.playOpenPanel();
              setGrimoireOpen(true);
            }}
            onOpenAchievements={() => {
              audio.playOpenPanel();
              setActiveModal('achievements');
            }}
            onOpenShop={() => {
              audio.playOpenPanel();
              setActiveNpc(null);
              setActiveModal('shop');
            }}
            onOpenSettings={() => {
              audio.playOpenPanel();
              setActiveNpc(null);
              setActiveModal('settings');
            }}
            onQuickSave={() => {
              audio.playClick();
              saveGame(save);
              pushToast('success', 'Game Tersimpan!', `Progres Slot ${save.slotIndex} aman di browser.`);
            }}
            onToggleMute={handleToggleMute}
            onLaunchQuest={handleLaunchQuest}
          />

          {activeNpc && !activeModal && (
            <DialogueBox
              npc={activeNpc}
              save={save}
              onClose={() => {
                audio.playClosePanel();
                setActiveNpc(null);
              }}
              onLaunchQuest={handleLaunchQuest}
              onOpenShop={() => {
                audio.playOpenPanel();
                setActiveNpc(null);
                setActiveModal('shop');
              }}
            />
          )}

          {activeModal === 'quests' && (
            <QuestLogModal
              save={save}
              onClose={() => {
                audio.playClosePanel();
                setActiveModal(null);
              }}
              onLaunchQuest={handleLaunchQuest}
              onSelectActive={(qid) => {
                commitSave((s) => ({ ...s, activeQuestId: qid }), false);
                pushToast('info', 'Quest Dilacak', getQuestById(qid).title);
              }}
            />
          )}

          {activeModal === 'achievements' && (
            <AchievementModal
              save={save}
              onClose={() => {
                audio.playClosePanel();
                setActiveModal(null);
              }}
              onClaim={handleClaimAchievement}
            />
          )}

          {activeModal === 'shop' && (
            <ShopWardrobeModal
              save={save}
              onClose={() => {
                audio.playClosePanel();
                setActiveModal(null);
              }}
              onBuyItem={handleBuyItem}
              onEquipItem={handleEquipItem}
            />
          )}

          {activeModal === 'settings' && (
            <SettingsModal
              save={save}
              muted={muted}
              bgmEnabled={bgmEnabled}
              bgmVolume={bgmVolume}
              sfxEnabled={sfxEnabled}
              sfxVolume={sfxVolume}
              currentTrackLabel={BGM_TRACKS[resolvedTrackId].title}
              onClose={() => {
                audio.playClosePanel();
                setActiveModal(null);
              }}
              onToggleMute={handleToggleMute}
              onToggleBgm={handleToggleBgm}
              onChangeBgmVolume={handleChangeBgmVolume}
              onToggleSfx={handleToggleSfx}
              onChangeSfxVolume={handleChangeSfxVolume}
              onUpdatePreset={(preset) => {
                const cfg = PLAYER_PRESETS.find((p) => p.id === preset);
                commitSave(
                  (s) => ({
                    ...s,
                    preset,
                    editorMode: cfg?.defaultMode ?? s.editorMode,
                    settings: { ...s.settings, autoHint: cfg?.autoHint ?? s.settings.autoHint },
                  }),
                  false
                );
                pushToast('info', 'Kategori Diperbarui', `Mode awal kini: ${cfg?.name}`);
              }}
              onToggleCoords={() => {
                commitSave(
                  (s) => ({
                    ...s,
                    settings: { ...s.settings, showGridCoords: !s.settings.showGridCoords },
                  }),
                  false
                );
              }}
              onReplayPrologue={() => {
                audio.playClick();
                setActiveModal(null);
                setActiveNpc(null);
                setIsPrologueReplay(true);
                setScreen('prologue');
              }}
              onReplayTutorial={() => {
                audio.playClick();
                setActiveModal(null);
                setActiveNpc(null);
                commitSave(
                  (s) => ({
                    ...s,
                    playerPos: { ...DEFAULT_SPAWN },
                    onboarding: {
                      ...s.onboarding,
                      tutorialStep: 'welcome',
                      arenaTutorialDone: false,
                    },
                  }),
                  false
                );
              }}
              onReturnTitle={() => {
                setActiveModal(null);
                setActiveNpc(null);
                setScreen('title');
              }}
              onImported={(next) => {
                setSave(next);
                setActiveModal(null);
              }}
              onNotify={(k, t, b) => pushToast(k, t, b)}
            />
          )}

          {activeModal === 'arena' && (
            <CodingArenaModal
              quest={getQuestById(arenaQuestId)}
              save={save}
              onClose={() => {
                audio.playClosePanel();
                const finishedQ1 = Boolean(save.questProgress['q1_langkah']?.completed);
                const needsPostQ1 =
                  finishedQ1 &&
                  (save.onboarding.tutorialStep === 'move' ||
                    save.onboarding.tutorialStep === 'talk_aldric');
                setActiveModal(null);
                if (needsPostQ1) {
                  commitSave(
                    (s) => ({ ...s, onboarding: { ...s.onboarding, tutorialStep: 'post_q1' } }),
                    false
                  );
                }
              }}
              onSwitchMode={(mode: EditorMode) => {
                commitSave((s) => ({ ...s, editorMode: mode }), false);
              }}
              onOpenGrimoire={() => setGrimoireOpen(true)}
              onLaunchQuest={handleLaunchQuest}
              onQuestCompleted={handleQuestCompleted}
              onRecordRunAttempt={handleRecordRunAttempt}
              onMarkBriefingSeen={(qid) => {
                commitSave((s) => {
                  if (s.onboarding.seenBriefingIds.includes(qid)) return s;
                  return {
                    ...s,
                    onboarding: {
                      ...s.onboarding,
                      seenBriefingIds: [...s.onboarding.seenBriefingIds, qid],
                    },
                  };
                }, false);
              }}
              onCompleteArenaTutorial={() => {
                commitSave(
                  (s) => ({ ...s, onboarding: { ...s.onboarding, arenaTutorialDone: true } }),
                  false
                );
              }}
              onTriggerEpilogue={() => {
                setActiveModal(null);
                setEpilogueOpen(true);
              }}
            />
          )}

          {epilogueOpen && (
            <ChapterEpilogueModal
              save={save}
              onClose={() => {
                setEpilogueOpen(false);
                commitSave(
                  (s) => ({ ...s, onboarding: { ...s.onboarding, chapter1EpilogueSeen: true } }),
                  false
                );
              }}
            />
          )}

          {grimoireOpen && (
            <GrimoireModal
              save={save}
              onClose={() => {
                audio.playClosePanel();
                setGrimoireOpen(false);
              }}
              onMarkRead={(entryId) => {
                commitSave((s) => {
                  if (s.readGrimoireIds.includes(entryId)) return s;
                  return { ...s, readGrimoireIds: [...s.readGrimoireIds, entryId] };
                });
              }}
              onNotify={(title) => pushToast('info', title)}
            />
          )}
        </>
      )}

      <ToastLayer
        toasts={toasts}
        placement="top-right"
        topOffset={
          screen === 'world' && !activeModal && !grimoireOpen && !epilogueOpen
            ? 216
            : screen === 'title'
            ? 64
            : 16
        }
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;

import { DEFAULT_OWNED_ITEMS, PLAYER_PRESETS } from '../data/customization';
import { DEFAULT_SPAWN } from '../data/worldMap';
import {
  CharacterAppearance,
  FamiliarId,
  NpcId,
  OnboardingState,
  PlayerPreset,
  SaveData,
  SaveSlotMeta,
} from '../types/game';
import { getCompletedMainQuestCount, getTotalStars } from './progression';

const SLOT_PREFIX = 'runeforge_save_slot_';
const LAST_SLOT_KEY = 'runeforge_last_slot';
export const SAVE_SLOTS = [1, 2, 3];

export function createNewSave(params: {
  slotIndex: number;
  playerName: string;
  preset: PlayerPreset;
  appearance: CharacterAppearance;
  familiarId: FamiliarId;
}): SaveData {
  const presetCfg = PLAYER_PRESETS.find((p) => p.id === params.preset) ?? PLAYER_PRESETS[0];
  const now = new Date().toISOString();
  return {
    version: 1,
    slotIndex: params.slotIndex,
    createdAt: now,
    updatedAt: now,
    playerName: params.playerName.trim() || 'Arka',
    preset: params.preset,
    editorMode: presetCfg.defaultMode,
    appearance: { ...params.appearance },
    familiarId: params.familiarId,
    familiarSkinId: 'skin_default',
    xp: 0,
    level: 1,
    gold: 60, // Starter pocket money
    ownedItemIds: [...DEFAULT_OWNED_ITEMS],
    questProgress: {},
    unlockedAchievements: [],
    claimedAchievements: [],
    readGrimoireIds: [],
    stats: {
      totalRuns: 0,
      totalSlimesDefeated: 0,
      totalCrystalsCollected: 0,
      firstTryWins: 0,
      codeModeWins: 0,
      loopUsedOnQ3: false,
      skinChanges: 0,
    },
    playerPos: { ...DEFAULT_SPAWN },
    activeQuestId: 'q1_langkah',
    onboarding: {
      prologueSeen: false,
      tutorialStep: 'welcome',
      arenaTutorialDone: false,
      seenBriefingIds: [],
      talkedNpcIds: [],
      chapter1EpilogueSeen: false,
    },
    settings: {
      muted: false,
      speed: 2,
      showGridCoords: false,
      autoHint: presetCfg.autoHint,
    },
  };
}

export function saveGame(data: SaveData): void {
  try {
    const next: SaveData = { ...data, updatedAt: new Date().toISOString() };
    localStorage.setItem(`${SLOT_PREFIX}${data.slotIndex}`, JSON.stringify(next));
    localStorage.setItem(LAST_SLOT_KEY, String(data.slotIndex));
  } catch {
    // Gracefully ignore storage quota issues
  }
}

export function normalizeSave(raw: SaveData): SaveData {
  const hasProgress = getCompletedMainQuestCount(raw) > 0;
  const legacyDefault: OnboardingState = hasProgress
    ? {
        prologueSeen: true,
        tutorialStep: 'done',
        arenaTutorialDone: true,
        seenBriefingIds: Object.keys(raw.questProgress ?? {}),
        talkedNpcIds: ['aldric'],
        chapter1EpilogueSeen: Boolean(raw.questProgress?.['q8_boss']?.completed),
      }
    : {
        prologueSeen: false,
        tutorialStep: 'welcome',
        arenaTutorialDone: false,
        seenBriefingIds: [],
        talkedNpcIds: [],
        chapter1EpilogueSeen: false,
      };

  const existing = raw.onboarding;
  const fallbackTalked: NpcId[] =
    hasProgress || existing?.tutorialStep === 'done' ? ['aldric'] : [];
  return {
    ...raw,
    onboarding: existing
      ? {
          prologueSeen: Boolean(existing.prologueSeen),
          tutorialStep: existing.tutorialStep ?? legacyDefault.tutorialStep,
          arenaTutorialDone: Boolean(existing.arenaTutorialDone),
          seenBriefingIds: Array.isArray(existing.seenBriefingIds)
            ? existing.seenBriefingIds
            : legacyDefault.seenBriefingIds,
          talkedNpcIds: Array.isArray(existing.talkedNpcIds)
            ? existing.talkedNpcIds
            : fallbackTalked,
          chapter1EpilogueSeen: Boolean(existing.chapter1EpilogueSeen),
        }
      : legacyDefault,
  };
}

export function loadGame(slotIndex: number): SaveData | null {
  try {
    const raw = localStorage.getItem(`${SLOT_PREFIX}${slotIndex}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveData;
    if (!parsed || parsed.version !== 1 || !parsed.playerName) return null;
    return normalizeSave(parsed);
  } catch {
    return null;
  }
}

export function deleteSave(slotIndex: number): void {
  try {
    localStorage.removeItem(`${SLOT_PREFIX}${slotIndex}`);
  } catch {
    // ignore
  }
}

export function getLastSlotIndex(): number | null {
  try {
    const val = Number(localStorage.getItem(LAST_SLOT_KEY));
    if (SAVE_SLOTS.includes(val) && loadGame(val)) return val;
    for (const s of SAVE_SLOTS) {
      if (loadGame(s)) return s;
    }
    return null;
  } catch {
    return null;
  }
}

export function listSaveSlots(): SaveSlotMeta[] {
  return SAVE_SLOTS.map((slotIndex) => {
    const data = loadGame(slotIndex);
    if (!data) return { slotIndex, empty: true };
    return {
      slotIndex,
      empty: false,
      playerName: data.playerName,
      level: data.level,
      stars: getTotalStars(data),
      completedQuests: getCompletedMainQuestCount(data),
      preset: data.preset,
      updatedAt: data.updatedAt,
    };
  });
}

export function exportSaveToJson(data: SaveData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = data.playerName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `runeforge-${safeName}-slot${data.slotIndex}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateAndImportSave(rawJson: string, targetSlot: number): SaveData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('File save bukan JSON yang valid.');
  }
  const obj = parsed as Partial<SaveData>;
  if (!obj || obj.version !== 1 || typeof obj.playerName !== 'string' || !obj.appearance || !obj.stats) {
    throw new Error('Struktur file save tidak sesuai versi RuneForge.');
  }
  const imported: SaveData = normalizeSave({
    ...(obj as SaveData),
    slotIndex: targetSlot,
    updatedAt: new Date().toISOString(),
  });
  saveGame(imported);
  return imported;
}

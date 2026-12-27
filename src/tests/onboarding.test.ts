import { describe, expect, it } from 'vitest';
import { MAIN_QUESTS } from '../data/quests';
import { CHAPTER_PILLARS, getPrologueScenes } from '../data/story';
import { calculateQuestRewards } from '../engine/progression';
import { createNewSave, normalizeSave } from '../engine/saveManager';
import { SaveData } from '../types/game';

describe('Prologue, Onboarding & 4-Pillar Story Roadmap', () => {
  it('initializes onboarding state cleanly for all 3 player presets', () => {
    for (const preset of ['explorer', 'learner', 'coder'] as const) {
      const save = createNewSave({
        slotIndex: 1,
        playerName: 'Raka',
        preset,
        appearance: {
          skinColor: '#f0c29e',
          hairStyle: 'spiky',
          hairColor: '#2c221e',
          robeId: 'robe_apprentice',
          hatId: 'hat_band',
        },
        familiarId: 'crystal_owl',
      });
      expect(save.onboarding.prologueSeen).toBe(false);
      expect(save.onboarding.tutorialStep).toBe('welcome');
      expect(save.onboarding.arenaTutorialDone).toBe(false);
      expect(save.onboarding.seenBriefingIds).toEqual([]);
      expect(save.onboarding.talkedNpcIds).toEqual([]);
      expect(save.onboarding.chapter1EpilogueSeen).toBe(false);
    }
  });

  it('migrates legacy saves without onboarding properly', () => {
    const freshBase = createNewSave({
      slotIndex: 1,
      playerName: 'Lama',
      preset: 'learner',
      appearance: {
        skinColor: '#f0c29e',
        hairStyle: 'bob',
        hairColor: '#2c221e',
        robeId: 'robe_apprentice',
        hatId: 'hat_none',
      },
      familiarId: 'ember_golem',
    });

    // Legacy save with 0 quests completed -> start onboarding cleanly
    const legacyNew = { ...freshBase } as Partial<SaveData>;
    delete legacyNew.onboarding;
    const migratedNew = normalizeSave(legacyNew as SaveData);
    expect(migratedNew.onboarding.prologueSeen).toBe(false);
    expect(migratedNew.onboarding.tutorialStep).toBe('welcome');
    expect(migratedNew.onboarding.talkedNpcIds).toEqual([]);

    // Legacy save with progress -> skip forced onboarding
    const legacyMid = {
      ...freshBase,
      questProgress: {
        q1_langkah: {
          completed: true,
          bestStars: 3,
          bestLines: 6,
          attempts: 1,
          hintsUsed: 0,
        },
      },
    } as Partial<SaveData>;
    delete legacyMid.onboarding;
    const migratedMid = normalizeSave(legacyMid as SaveData);
    expect(migratedMid.onboarding.prologueSeen).toBe(true);
    expect(migratedMid.onboarding.tutorialStep).toBe('done');
    expect(migratedMid.onboarding.arenaTutorialDone).toBe(true);
    expect(migratedMid.onboarding.seenBriefingIds).toContain('q1_langkah');
    expect(migratedMid.onboarding.talkedNpcIds).toContain('aldric');
  });

  it('computes transparent quest reward breakdown for 3-star, 2-star, and replay clears', () => {
    const threeStar = calculateQuestRewards(60, 40, 3, false);
    expect(threeStar).toEqual({
      baseXp: 60,
      baseGold: 40,
      starBonusXp: 25,
      starBonusGold: 20,
      totalXp: 85,
      totalGold: 60,
      isReplay: false,
    });

    const twoStar = calculateQuestRewards(60, 40, 2, false);
    expect(twoStar).toEqual({
      baseXp: 60,
      baseGold: 40,
      starBonusXp: 0,
      starBonusGold: 0,
      totalXp: 60,
      totalGold: 40,
      isReplay: false,
    });

    const replay = calculateQuestRewards(60, 40, 3, true);
    expect(replay).toEqual({
      baseXp: 15,
      baseGold: 10,
      starBonusXp: 0,
      starBonusGold: 0,
      totalXp: 15,
      totalGold: 10,
      isReplay: true,
    });
  });

  it('generates 4 non-empty prologue scenes personalized with player and Familiar names', () => {
    const scenes = getPrologueScenes('Nara', 'Ignis', 'Ember Golem');
    expect(scenes).toHaveLength(4);
    for (const s of scenes) {
      expect(s.title.length).toBeGreaterThan(3);
      expect(s.text.length).toBeGreaterThan(20);
    }
    const joined = scenes.map((s) => s.text).join(' ');
    expect(joined).toContain('Nara');
    expect(joined).toContain('Ignis');
    expect(joined).toContain('Ember Golem');
  });

  it('covers all 8 Chapter 1 main quests across 4 Pillars with no gaps or duplicates', () => {
    expect(CHAPTER_PILLARS).toHaveLength(4);
    const pillarQuestIds = CHAPTER_PILLARS.flatMap((p) => p.questIds);
    const mainIds = MAIN_QUESTS.map((q) => q.id);
    expect(pillarQuestIds.length).toBe(mainIds.length);
    expect(new Set(pillarQuestIds).size).toBe(mainIds.length);
    for (const id of mainIds) {
      expect(pillarQuestIds).toContain(id);
    }
  });
});

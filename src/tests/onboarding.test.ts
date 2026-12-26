import { describe, expect, it } from 'vitest';
import { MAIN_QUESTS } from '../data/quests';
import { CHAPTER_PILLARS, getPrologueScenes } from '../data/story';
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

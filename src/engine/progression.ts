import { ACHIEVEMENTS } from '../data/achievements';
import { SaveData } from '../types/game';

export const LEVEL_TITLES: string[] = [
  'Pemula Rune',
  'Murid Akademi',
  'Penjelajah Logika',
  'Perangkai Mantra',
  'Pengendali Familiar',
  'Ahli Perulangan',
  'Penjaga Sensor',
  'Sage Kondisional',
  'Arsitek Kode',
  'Penyihir Python',
  'Archmage Muda',
  'Grandmaster Rune',
];

export function xpForLevel(level: number): number {
  return Math.round(80 + (level - 1) * 55 + Math.pow(Math.max(0, level - 1), 1.45) * 20);
}

export function getLevelFromXp(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  let lvl = 1;
  let remaining = xp;
  while (lvl < LEVEL_TITLES.length) {
    const need = xpForLevel(lvl);
    if (remaining >= need) {
      remaining -= need;
      lvl++;
    } else {
      return {
        level: lvl,
        title: LEVEL_TITLES[lvl - 1],
        currentLevelXp: remaining,
        nextLevelXp: need,
        progressPct: Math.min(100, Math.round((remaining / need) * 100)),
      };
    }
  }
  return {
    level: LEVEL_TITLES.length,
    title: LEVEL_TITLES[LEVEL_TITLES.length - 1],
    currentLevelXp: remaining,
    nextLevelXp: xpForLevel(LEVEL_TITLES.length),
    progressPct: 100,
  };
}

export const STAR3_BONUS_XP = 25;
export const STAR3_BONUS_GOLD = 20;

export interface QuestRewardBreakdown {
  baseXp: number;
  baseGold: number;
  starBonusXp: number;
  starBonusGold: number;
  totalXp: number;
  totalGold: number;
  isReplay: boolean;
}

export function calculateQuestRewards(
  rawBaseXp: number,
  rawBaseGold: number,
  stars: number,
  isReplay: boolean
): QuestRewardBreakdown {
  if (isReplay) {
    const baseXp = Math.round(rawBaseXp * 0.25);
    const baseGold = Math.round(rawBaseGold * 0.25);
    return {
      baseXp,
      baseGold,
      starBonusXp: 0,
      starBonusGold: 0,
      totalXp: baseXp,
      totalGold: baseGold,
      isReplay: true,
    };
  }
  const starBonusXp = stars === 3 ? STAR3_BONUS_XP : 0;
  const starBonusGold = stars === 3 ? STAR3_BONUS_GOLD : 0;
  return {
    baseXp: rawBaseXp,
    baseGold: rawBaseGold,
    starBonusXp,
    starBonusGold,
    totalXp: rawBaseXp + starBonusXp,
    totalGold: rawBaseGold + starBonusGold,
    isReplay: false,
  };
}

export function calculateStars(
  effectiveLines: number,
  parLines: number,
  usedFullSolutionHint: boolean
): number {
  let stars = 1;
  if (!usedFullSolutionHint) stars = 2;
  if (!usedFullSolutionHint && effectiveLines <= parLines) stars = 3;
  return stars;
}

export function getTotalStars(save: SaveData): number {
  return Object.values(save.questProgress).reduce((sum, q) => sum + (q.bestStars || 0), 0);
}

export function getCompletedMainQuestCount(save: SaveData): number {
  return Object.entries(save.questProgress).filter(
    ([id, q]) => id !== 'q_sandbox' && q.completed
  ).length;
}

export function evaluateNewAchievements(save: SaveData): string[] {
  const newlyUnlocked: string[] = [];
  for (const ach of ACHIEVEMENTS) {
    if (!save.unlockedAchievements.includes(ach.id) && ach.check(save)) {
      newlyUnlocked.push(ach.id);
    }
  }
  return newlyUnlocked;
}

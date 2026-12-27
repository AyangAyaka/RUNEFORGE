export type Direction = 'N' | 'E' | 'S' | 'W';

export type PlayerPreset = 'explorer' | 'learner' | 'coder';

export type EditorMode = 'block' | 'hybrid' | 'code';

export type FamiliarId = 'ember_golem' | 'moss_sprite' | 'crystal_owl';

export type HairStyleId = 'spiky' | 'bob' | 'long' | 'bun' | 'curly';

export interface CharacterAppearance {
  skinColor: string;
  hairStyle: HairStyleId;
  hairColor: string;
  robeId: string;
  hatId: string;
}

export interface PresetConfig {
  id: PlayerPreset;
  name: string;
  subtitle: string;
  badge: string;
  defaultMode: EditorMode;
  autoHint: boolean;
  description: string;
  perks: string[];
}

export interface FamiliarDef {
  id: FamiliarId;
  name: string;
  species: string;
  element: string;
  color: string;
  accent: string;
  description: string;
}

export interface ShopItem {
  id: string;
  name: string;
  category: 'robe' | 'hat' | 'familiar_skin';
  price: number;
  minLevel: number;
  rarity: 'common' | 'rare' | 'epic';
  description: string;
  previewColor: string;
  accentColor: string;
  /** Applicable familiar id if category === 'familiar_skin' */
  familiarId?: FamiliarId | 'all';
}

/* ===========================
   Rune-Block AST Types
   =========================== */

export type BlockType =
  | 'move'
  | 'turn_left'
  | 'turn_right'
  | 'collect'
  | 'attack'
  | 'activate'
  | 'wait'
  | 'repeat'
  | 'while'
  | 'if'
  | 'if_else'
  | 'set_var'
  | 'inc_var'
  | 'print';

export type ConditionExpr =
  | 'ada_tembok()'
  | 'not ada_tembok()'
  | 'ada_kristal()'
  | 'ada_musuh()'
  | 'ada_saklar()'
  | 'ada_jebakan()'
  | 'di_portal()'
  | 'not di_portal()';

export interface RuneBlock {
  id: string;
  type: BlockType;
  /** Used by repeat */
  count?: number;
  /** Used by while, if, if_else */
  condition?: ConditionExpr;
  /** Used by set_var / inc_var */
  varName?: string;
  /** Used by set_var / inc_var / print */
  value?: string;
  /** Nested blocks for repeat, while, if, if_else */
  children?: RuneBlock[];
  /** Else branch for if_else */
  elseChildren?: RuneBlock[];
}

/* ===========================
   Arena / Quest Types
   =========================== */

export type ArenaTileType =
  | 'floor'
  | 'stone'
  | 'wall'
  | 'water'
  | 'bridge'
  | 'grass'
  | 'portal'
  | 'gate'
  | 'trap';

export interface Coord {
  x: number;
  y: number;
}

export interface EnemyInit {
  id: string;
  x: number;
  y: number;
  kind: 'slime' | 'rune_slime';
  hp: number;
}

export interface SwitchInit {
  id: string;
  x: number;
  y: number;
  /** Gate tiles unlocked when this switch (or all switches) is activated */
  opensGates?: Coord[];
}

export interface QuestGrid {
  width: number;
  height: number;
  tiles: ArenaTileType[][];
  start: { x: number; y: number; dir: Direction };
  portal: Coord;
  crystals: Coord[];
  enemies: EnemyInit[];
  switches: SwitchInit[];
  /** If true, portal only unlocks after all crystals collected */
  requireAllCrystals?: boolean;
  /** If true, portal only unlocks after all enemies defeated */
  requireAllEnemies?: boolean;
  /** If true, portal only unlocks after all switches activated */
  requireAllSwitches?: boolean;
}

export interface QuestHint {
  level: 1 | 2 | 3;
  title: string;
  text: string;
  /** Optional code snippet shown on level 3 */
  snippet?: string;
}

export type NpcId = 'aldric' | 'lira' | 'pip' | 'bram';

export interface QuestDefinition {
  id: string;
  order: number;
  chapter: number;
  title: string;
  conceptTag: string;
  npcId: NpcId;
  difficulty: 1 | 2 | 3;
  isSandbox?: boolean;
  recommendedMode: EditorMode;
  narrativeIntro: string[];
  objectiveSummary: string;
  learningGoal: string;
  allowedBlocks: BlockType[];
  starterBlocks: RuneBlock[];
  starterCode: string;
  referenceBlocks?: RuneBlock[];
  referenceCode: string;
  /** Effective non-comment code line count target for 3 Stars */
  parLines: number;
  grid: QuestGrid;
  hints: [QuestHint, QuestHint, QuestHint];
  rewards: {
    xp: number;
    gold: number;
    unlockConcept?: string;
  };
  /** Quest IDs that must be cleared first */
  requires?: string[];
}

/* ===========================
   Interpreter Trace Types
   =========================== */

export type FxEventKind =
  | 'move'
  | 'turn'
  | 'collect'
  | 'attack'
  | 'switch'
  | 'gate_open'
  | 'portal'
  | 'bump'
  | 'hurt'
  | 'wait'
  | 'print';

export interface ArenaEnemyState {
  id: string;
  x: number;
  y: number;
  kind: 'slime' | 'rune_slime';
  hp: number;
  alive: boolean;
}

export interface ArenaSwitchState {
  id: string;
  x: number;
  y: number;
  activated: boolean;
  opensGates: Coord[];
}

export interface ArenaState {
  familiar: { x: number; y: number; dir: Direction };
  crystals: { x: number; y: number; collected: boolean }[];
  enemies: ArenaEnemyState[];
  switches: ArenaSwitchState[];
  openedGates: string[]; // "x,y"
  portalUnlocked: boolean;
  reachedPortal: boolean;
  collectedCount: number;
  totalCrystals: number;
  defeatedCount: number;
  totalEnemies: number;
  activatedCount: number;
  totalSwitches: number;
}

export interface TraceStep {
  stepIndex: number;
  line: number;
  blockId?: string;
  actionLabel: string;
  fxKind: FxEventKind;
  fxPos?: Coord;
  variables: Record<string, string | number | boolean>;
  consoleLogs: string[];
  state: ArenaState;
}

export interface FriendlyCodeError {
  line: number;
  kind: 'syntax' | 'indent' | 'runtime' | 'logic' | 'limit';
  title: string;
  message: string;
  suggestion: string;
}

export interface ExecutionResult {
  ok: boolean;
  victory: boolean;
  failureReason?: string;
  error?: FriendlyCodeError;
  steps: TraceStep[];
  finalState: ArenaState;
  effectiveLines: number;
  usedLoop: boolean;
  usedCondition: boolean;
  usedFunction: boolean;
}

/* ===========================
   Save & Progression Types
   =========================== */

export interface QuestProgress {
  completed: boolean;
  bestStars: number; // 0..3
  bestLines: number | null;
  attempts: number;
  hintsUsed: number;
  lastCode?: string;
  lastBlocks?: RuneBlock[];
}

export type TutorialStep = 'welcome' | 'move' | 'talk_aldric' | 'post_q1' | 'done';

export interface OnboardingState {
  prologueSeen: boolean;
  tutorialStep: TutorialStep;
  arenaTutorialDone: boolean;
  seenBriefingIds: string[];
  talkedNpcIds: NpcId[];
  chapter1EpilogueSeen: boolean;
}

export interface SaveData {
  version: 1;
  slotIndex: number;
  createdAt: string;
  updatedAt: string;
  playerName: string;
  preset: PlayerPreset;
  editorMode: EditorMode;
  appearance: CharacterAppearance;
  familiarId: FamiliarId;
  familiarSkinId: string;
  xp: number;
  level: number;
  gold: number;
  ownedItemIds: string[];
  questProgress: Record<string, QuestProgress>;
  unlockedAchievements: string[];
  claimedAchievements: string[];
  readGrimoireIds: string[];
  stats: {
    totalRuns: number;
    totalSlimesDefeated: number;
    totalCrystalsCollected: number;
    firstTryWins: number;
    codeModeWins: number;
    loopUsedOnQ3: boolean;
    skinChanges: number;
  };
  playerPos: { x: number; y: number; dir: Direction };
  activeQuestId: string;
  onboarding: OnboardingState;
  settings: {
    muted: boolean;
    speed: 1 | 2 | 4;
    showGridCoords: boolean;
    autoHint: boolean;
  };
}

export interface SaveSlotMeta {
  slotIndex: number;
  empty: boolean;
  playerName?: string;
  level?: number;
  stars?: number;
  completedQuests?: number;
  preset?: PlayerPreset;
  updatedAt?: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  rewardGold: number;
  rewardXp: number;
  check: (save: SaveData) => boolean;
}

export interface GrimoireEntry {
  id: string;
  title: string;
  category: 'konsep' | 'perintah' | 'sensor';
  badge: string;
  summary: string;
  explanation: string[];
  codeExample: string;
  tip: string;
  unlockHint?: string;
}

/* ===========================
   Overworld Map Types
   =========================== */

export type WorldTileType =
  | 'grass'
  | 'grass2'
  | 'flower'
  | 'path'
  | 'cobble'
  | 'water'
  | 'bridge'
  | 'tree'
  | 'wall'
  | 'roof_blue'
  | 'roof_red'
  | 'roof_green'
  | 'door'
  | 'fountain'
  | 'torch'
  | 'sign'
  | 'ruin'
  | 'fence';

export interface NpcDef {
  id: NpcId;
  name: string;
  role: string;
  x: number;
  y: number;
  dir: Direction;
  robeColor: string;
  accentColor: string;
  hairColor: string;
  skinColor: string;
  hatStyle: 'wizard' | 'hood' | 'beret' | 'helm';
  greeting: string[];
  questIds: string[];
  isShop?: boolean;
}

export interface ToastMessage {
  id: string;
  kind: 'info' | 'success' | 'achievement' | 'level' | 'error' | 'gold';
  title: string;
  body?: string;
}

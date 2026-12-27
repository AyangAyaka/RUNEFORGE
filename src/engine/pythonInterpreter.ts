import {
  ArenaState,
  Direction,
  ExecutionResult,
  FriendlyCodeError,
  FxEventKind,
  QuestGrid,
  TraceStep,
} from '../types/game';
import {
  AssignOp,
  CompareOp,
  countEffectiveLines,
  ExprNode,
  ParseError,
  parseProgram,
  StmtNode,
} from './pyAst';
import {
  EnvFrame,
  isHashable,
  isPyDict,
  isPyList,
  makePyDict,
  makePyList,
  pyDictGetIndex,
  pyEquals,
  pyStr,
  pyTruthy,
  pyTypeName,
  PyValue,
  snapshotEnv,
} from './pyValues';

export { countEffectiveLines };

/* ===========================
   Canonical Direction Math
   N: dy=-1, E: dx=+1, S: dy=+1, W: dx=-1
   =========================== */

const DIR_DELTA: Record<Direction, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

const RIGHT_TURN: Record<Direction, Direction> = {
  N: 'E',
  E: 'S',
  S: 'W',
  W: 'N',
};

const LEFT_TURN: Record<Direction, Direction> = {
  N: 'W',
  W: 'S',
  S: 'E',
  E: 'N',
};

export function createInitialArenaState(grid: QuestGrid): ArenaState {
  const totalCrystals = grid.crystals.length;
  const totalEnemies = grid.enemies.length;
  const totalSwitches = grid.switches.length;
  const state: ArenaState = {
    familiar: { ...grid.start },
    crystals: grid.crystals.map((c) => ({ ...c, collected: false })),
    enemies: grid.enemies.map((e) => ({ ...e, alive: true })),
    switches: grid.switches.map((s) => ({
      ...s,
      activated: false,
      opensGates: s.opensGates ? s.opensGates.map((g) => ({ ...g })) : [],
    })),
    openedGates: [],
    portalUnlocked: false,
    reachedPortal: false,
    collectedCount: 0,
    totalCrystals,
    defeatedCount: 0,
    totalEnemies,
    activatedCount: 0,
    totalSwitches,
  };
  state.portalUnlocked = checkPortalUnlocked(grid, state);
  return state;
}

function cloneState(s: ArenaState): ArenaState {
  return {
    familiar: { ...s.familiar },
    crystals: s.crystals.map((c) => ({ ...c })),
    enemies: s.enemies.map((e) => ({ ...e })),
    switches: s.switches.map((sw) => ({
      ...sw,
      opensGates: sw.opensGates.map((g) => ({ ...g })),
    })),
    openedGates: [...s.openedGates],
    portalUnlocked: s.portalUnlocked,
    reachedPortal: s.reachedPortal,
    collectedCount: s.collectedCount,
    totalCrystals: s.totalCrystals,
    defeatedCount: s.defeatedCount,
    totalEnemies: s.totalEnemies,
    activatedCount: s.activatedCount,
    totalSwitches: s.totalSwitches,
  };
}

function checkPortalUnlocked(grid: QuestGrid, s: ArenaState): boolean {
  if (grid.requireAllCrystals && s.collectedCount < s.totalCrystals) return false;
  if (grid.requireAllEnemies && s.defeatedCount < s.totalEnemies) return false;
  if (grid.requireAllSwitches && s.activatedCount < s.totalSwitches) return false;
  return true;
}

function isBlockedTile(grid: QuestGrid, s: ArenaState, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return true;
  const tile = grid.tiles[y][x];
  if (tile === 'wall' || tile === 'water') return true;
  if (tile === 'gate' && !s.openedGates.includes(`${x},${y}`)) return true;
  return false;
}

/* ===========================
   Typo Helper
   =========================== */

const KNOWN_COMMANDS = [
  'maju',
  'belok_kiri',
  'belok_kanan',
  'ambil',
  'serang',
  'aktifkan',
  'tunggu',
  'cetak',
  'print',
  'ada_tembok',
  'ada_kristal',
  'ada_musuh',
  'ada_saklar',
  'ada_jebakan',
  'di_portal',
  'jumlah_kristal',
];

function suggestTypo(word: string): string | null {
  const lower = word.toLowerCase();
  let best: string | null = null;
  let bestScore = 999;
  for (const cmd of KNOWN_COMMANDS) {
    const dist = levenshtein(lower, cmd);
    if (dist < bestScore && dist <= 3) {
      bestScore = dist;
      best = cmd;
    }
  }
  return best;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[m][n];
}

/* ===========================
   Control Flow Signals & Runtime Constants
   =========================== */

class BreakSignal {}
class ContinueSignal {}
class ReturnSignal {
  constructor(public value: PyValue) {}
}

interface UserFunction {
  name: string;
  params: string[];
  body: StmtNode[];
  line: number;
}

const MAX_ACTIONS = 250;
const MAX_OPS = 2500;
const MAX_RANGE_STEPS = 50;
const MAX_CALL_DEPTH = 30;
const MAX_COLLECTION_SIZE = 200;

function isNumeric(v: PyValue): boolean {
  return typeof v === 'number' || typeof v === 'boolean';
}

function assertStrictInt(v: PyValue, line: number, context: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v)) {
    throw new ParseError({
      line,
      kind: 'runtime',
      title: `TypeError: Harus Bilangan Bulat (int)`,
      message: `${context} di baris ${line} menerima tipe ${pyTypeName(v)}, bukan bilangan bulat (int).`,
      suggestion: 'Gunakan angka bulat seperti 0, 1, 3, atau 5.',
    });
  }
  return v;
}

function assertArgCount(name: string, args: PyValue[], expected: number, line: number): void {
  if (args.length !== expected) {
    throw new ParseError({
      line,
      kind: 'runtime',
      title: `TypeError: Jumlah Argumen Tidak Sesuai`,
      message: `Fungsi "${name}()" di baris ${line} mengharapkan ${expected} argumen, tetapi diberi ${args.length}.`,
      suggestion:
        expected === 0
          ? `Panggil tanpa isi di dalam kurung: ${name}()`
          : `Berikan tepat ${expected} argumen saat memanggil ${name}(...).`,
    });
  }
}

/* ===========================
   Main Execution Engine
   =========================== */

export function executePythonQuest(
  code: string,
  grid: QuestGrid,
  lineToBlockId: Record<number, string> = {}
): ExecutionResult {
  const effectiveLines = countEffectiveLines(code);
  const initialState = createInitialArenaState(grid);

  if (effectiveLines === 0) {
    return {
      ok: false,
      victory: false,
      failureReason: 'Belum ada perintah untuk Familiar.',
      error: {
        line: 1,
        kind: 'logic',
        title: 'Grimoire Masih Kosong',
        message: 'Tambahkan minimal satu Rune-Block atau ketik perintah seperti maju() sebelum menjalankan.',
        suggestion: 'Coba klik tombol maju() atau susun blok di panel editor.',
      },
      steps: [],
      finalState: initialState,
      effectiveLines: 0,
      usedLoop: false,
      usedCondition: false,
      usedFunction: false,
    };
  }

  let parsed: ReturnType<typeof parseProgram>;
  try {
    parsed = parseProgram(code);
  } catch (err) {
    if (err instanceof ParseError) {
      return {
        ok: false,
        victory: false,
        failureReason: err.info.message,
        error: err.info,
        steps: [],
        finalState: initialState,
        effectiveLines,
        usedLoop: false,
        usedCondition: false,
        usedFunction: false,
      };
    }
    throw err;
  }

  const state = cloneState(initialState);
  const globalFrame: EnvFrame = {};
  const frames: EnvFrame[] = [globalFrame];
  const functions: Record<string, UserFunction> = {};
  const consoleLogs: string[] = [];
  const steps: TraceStep[] = [];
  let ops = 0;
  let actions = 0;
  let runtimeError: FriendlyCodeError | undefined;
  let currentLine = 1;

  const currentFrame = () => frames[frames.length - 1];

  const lookupVar = (name: string): { found: boolean; value: PyValue } => {
    for (let i = frames.length - 1; i >= 0; i--) {
      if (Object.prototype.hasOwnProperty.call(frames[i], name)) {
        return { found: true, value: frames[i][name] };
      }
    }
    return { found: false, value: null };
  };

  const bumpOp = (line: number) => {
    ops++;
    if (ops > MAX_OPS) {
      throw new ParseError({
        line,
        kind: 'limit',
        title: 'Batas Operasi Terlampaui',
        message: 'Programmu berputar terlalu lama (infinite loop).',
        suggestion: 'Pastikan ada perubahan posisi/kondisi di dalam while agar program bisa berhenti.',
      });
    }
  };

  const pushStep = (
    line: number,
    actionLabel: string,
    fxKind: FxEventKind,
    fxPos?: { x: number; y: number }
  ) => {
    actions++;
    if (actions > MAX_ACTIONS) {
      throw new ParseError({
        line,
        kind: 'limit',
        title: 'Kemungkinan Infinite Loop!',
        message: `Program sudah menjalankan lebih dari ${MAX_ACTIONS} aksi tanpa selesai.`,
        suggestion: 'Pastikan perulangan while memiliki kondisi berhenti atau Familiar tidak berputar di tempat.',
      });
    }
    steps.push({
      stepIndex: steps.length,
      line,
      blockId: lineToBlockId[line],
      actionLabel,
      fxKind,
      fxPos,
      variables: snapshotEnv(globalFrame, currentFrame()),
      consoleLogs: [...consoleLogs],
      state: cloneState(state),
    });
  };

  const frontPos = () => {
    const d = DIR_DELTA[state.familiar.dir];
    return { x: state.familiar.x + d.dx, y: state.familiar.y + d.dy };
  };

  const applyBinaryOp = (
    op: '+' | '-' | '*' | '/' | '//' | '%',
    left: PyValue,
    right: PyValue,
    line: number
  ): PyValue => {
    if (op === '+') {
      if (isNumeric(left) && isNumeric(right)) return Number(left) + Number(right);
      if (typeof left === 'string' && typeof right === 'string') return left + right;
      if (isPyList(left) && isPyList(right)) {
        if (left.items.length + right.items.length > MAX_COLLECTION_SIZE) {
          throw new ParseError({
            line,
            kind: 'limit',
            title: 'Batas Ukuran List Terlampaui',
            message: `List di baris ${line} melebihi batas maksimal ${MAX_COLLECTION_SIZE} elemen di Arena.`,
            suggestion: 'Kurangi ukuran list atau bersihkan elemen yang tidak dipakai.',
          });
        }
        return makePyList([...left.items, ...right.items]);
      }
      throw new ParseError({
        line,
        kind: 'runtime',
        title: 'TypeError: Tipe Data Tidak Cocok (+)',
        message: `Di baris ${line}, kamu tidak bisa menggabungkan tipe "${pyTypeName(left)}" dengan "${pyTypeName(right)}" memakai operator "+".`,
        suggestion: 'Gunakan str(angka) untuk menggabung teks dengan angka, atau cetak(teks, angka).',
      });
    }

    if (op === '-') {
      if (isNumeric(left) && isNumeric(right)) return Number(left) - Number(right);
      throw new ParseError({
        line,
        kind: 'runtime',
        title: 'TypeError: Tipe Data Tidak Cocok (-)',
        message: `Operator "-" di baris ${line} tidak mendukung "${pyTypeName(left)}" dan "${pyTypeName(right)}".`,
        suggestion: 'Pastikan kedua nilai berupa angka.',
      });
    }

    if (op === '*') {
      if (isNumeric(left) && isNumeric(right)) return Number(left) * Number(right);
      if (typeof left === 'string' && isNumeric(right)) {
        const count = Math.max(0, assertStrictInt(typeof right === 'boolean' ? Number(right) : right, line, 'Pengulangan teks (*)'));
        if (left.length * count > MAX_COLLECTION_SIZE * 10) {
          throw new ParseError({
            line,
            kind: 'limit',
            title: 'Batas Panjang Teks Terlampaui',
            message: `Hasil pengulangan teks di baris ${line} terlalu panjang untuk Arena.`,
            suggestion: 'Gunakan angka pengulangan yang lebih kecil.',
          });
        }
        return left.repeat(count);
      }
      if (isNumeric(left) && typeof right === 'string') {
        return applyBinaryOp('*', right, left, line);
      }
      if (isPyList(left) && isNumeric(right)) {
        const count = Math.max(0, assertStrictInt(typeof right === 'boolean' ? Number(right) : right, line, 'Pengulangan list (*)'));
        if (left.items.length * count > MAX_COLLECTION_SIZE) {
          throw new ParseError({
            line,
            kind: 'limit',
            title: 'Batas Ukuran List Terlampaui',
            message: `Hasil pengulangan list di baris ${line} melebihi ${MAX_COLLECTION_SIZE} elemen.`,
            suggestion: 'Gunakan angka pengulangan yang lebih kecil.',
          });
        }
        const out: PyValue[] = [];
        for (let i = 0; i < count; i++) out.push(...left.items);
        return makePyList(out);
      }
      if (isNumeric(left) && isPyList(right)) {
        return applyBinaryOp('*', right, left, line);
      }
      throw new ParseError({
        line,
        kind: 'runtime',
        title: 'TypeError: Tipe Data Tidak Cocok (*)',
        message: `Operator "*" di baris ${line} tidak mendukung "${pyTypeName(left)}" dan "${pyTypeName(right)}".`,
        suggestion: 'Gunakan angka dengan angka, atau teks/list dengan bilangan bulat.',
      });
    }

    if (!isNumeric(left) || !isNumeric(right)) {
      throw new ParseError({
        line,
        kind: 'runtime',
        title: `TypeError: Tipe Data Tidak Cocok (${op})`,
        message: `Operator "${op}" di baris ${line} hanya berlaku untuk angka.`,
        suggestion: 'Periksa kembali tipe data kedua nilai.',
      });
    }

    const a = Number(left);
    const b = Number(right);
    if (b === 0) {
      throw new ParseError({
        line,
        kind: 'runtime',
        title: 'ZeroDivisionError: Tidak Bisa Membagi dengan Nol',
        message: `Baris ${line} mencoba melakukan pembagian ("${op}") dengan angka 0.`,
        suggestion: 'Pastikan pembagi tidak bernilai 0 sebelum memakai "/", "//", atau "%".',
      });
    }

    if (op === '/') return a / b;
    if (op === '//') return Math.floor(a / b);
    return ((a % b) + b) % b;
  };

  const applyCompareOp = (
    op: CompareOp,
    left: PyValue,
    right: PyValue,
    line: number
  ): boolean => {
    if (op === '==') return pyEquals(left, right);
    if (op === '!=') return !pyEquals(left, right);
    if (op === 'in' || op === 'not in') {
      let contains = false;
      if (typeof right === 'string') {
        if (typeof left !== 'string') {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'TypeError: Cek "in" pada Teks',
            message: `Di baris ${line}, sisi kiri "in" pada teks harus berupa string (bukan ${pyTypeName(left)}).`,
            suggestion: 'Gunakan str(...) bila ingin mengecek angka di dalam teks.',
          });
        }
        contains = right.includes(left);
      } else if (isPyList(right)) {
        contains = right.items.some((item) => pyEquals(item, left));
      } else if (isPyDict(right)) {
        if (!isHashable(left)) {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'TypeError: Kunci Dict Tidak Hashable',
            message: `Tipe "${pyTypeName(left)}" di baris ${line} tidak bisa dicari sebagai kunci dictionary.`,
            suggestion: 'Gunakan string, angka, boolean, atau None sebagai kunci dictionary.',
          });
        }
        contains = pyDictGetIndex(right, left) !== -1;
      } else {
        throw new ParseError({
          line,
          kind: 'runtime',
          title: 'TypeError: Bukan Koleksi (Iterable)',
          message: `Operator "${op}" di baris ${line} tidak bisa memeriksa tipe "${pyTypeName(right)}".`,
          suggestion: 'Gunakan string, list, atau dictionary di sisi kanan "in".',
        });
      }
      return op === 'in' ? contains : !contains;
    }

    if (isNumeric(left) && isNumeric(right)) {
      const a = Number(left);
      const b = Number(right);
      if (op === '<') return a < b;
      if (op === '<=') return a <= b;
      if (op === '>') return a > b;
      return a >= b;
    }
    if (typeof left === 'string' && typeof right === 'string') {
      if (op === '<') return left < right;
      if (op === '<=') return left <= right;
      if (op === '>') return left > right;
      return left >= right;
    }
    throw new ParseError({
      line,
      kind: 'runtime',
      title: `TypeError: Perbandingan "${op}" Tidak Didukung`,
      message: `Baris ${line} membandingkan "${pyTypeName(left)}" dengan "${pyTypeName(right)}" memakai "${op}".`,
      suggestion: 'Bandingkan sesama angka atau sesama teks.',
    });
  };

  const resolveListIndex = (len: number, rawIdx: PyValue, line: number): number => {
    const idx = assertStrictInt(rawIdx, line, 'Indeks');
    const resolved = idx < 0 ? len + idx : idx;
    if (resolved < 0 || resolved >= len) {
      throw new ParseError({
        line,
        kind: 'runtime',
        title: 'IndexError: Indeks di Luar Jangkauan',
        message: `Indeks ${idx} di baris ${line} berada di luar batas (panjang koleksi: ${len}).`,
        suggestion:
          len === 0
            ? 'Koleksi masih kosong — tambahkan elemen dulu sebelum mengakses indeksnya.'
            : `Gunakan indeks antara 0 sampai ${len - 1} (atau negatif -${len} sampai -1).`,
      });
    }
    return resolved;
  };

  const evalMethodCall = (
    target: PyValue,
    attr: string,
    args: PyValue[],
    line: number
  ): PyValue => {
    if (isPyList(target)) {
      if (attr === 'append') {
        assertArgCount('list.append', args, 1, line);
        if (target.items.length >= MAX_COLLECTION_SIZE) {
          throw new ParseError({
            line,
            kind: 'limit',
            title: 'Batas Ukuran List Terlampaui',
            message: `List di baris ${line} sudah mencapai batas ${MAX_COLLECTION_SIZE} elemen.`,
            suggestion: 'Batasi jumlah elemen agar simulasi Arena tetap ringan.',
          });
        }
        target.items.push(args[0]);
        return null;
      }
      if (attr === 'pop') {
        if (args.length > 1) {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'TypeError: Jumlah Argumen list.pop() Salah',
            message: `pop() di baris ${line} menerima 0 atau 1 argumen.`,
            suggestion: 'Gunakan daftar.pop() atau daftar.pop(indeks).',
          });
        }
        if (target.items.length === 0) {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'IndexError: Tidak Bisa pop() dari List Kosong',
            message: `List di baris ${line} masih kosong sehingga pop() gagal.`,
            suggestion: 'Cek len(daftar) > 0 sebelum memanggil pop().',
          });
        }
        if (args.length === 0) {
          return target.items.pop()!;
        }
        const idx = resolveListIndex(target.items.length, args[0], line);
        return target.items.splice(idx, 1)[0];
      }
      if (attr === 'insert') {
        assertArgCount('list.insert', args, 2, line);
        if (target.items.length >= MAX_COLLECTION_SIZE) {
          throw new ParseError({
            line,
            kind: 'limit',
            title: 'Batas Ukuran List Terlampaui',
            message: `List di baris ${line} sudah mencapai batas ${MAX_COLLECTION_SIZE} elemen.`,
            suggestion: 'Batasi jumlah elemen list di Arena.',
          });
        }
        const rawIdx = assertStrictInt(args[0], line, 'Indeks insert()');
        const pos = rawIdx < 0 ? Math.max(0, target.items.length + rawIdx) : Math.min(target.items.length, rawIdx);
        target.items.splice(pos, 0, args[1]);
        return null;
      }
      if (attr === 'remove') {
        assertArgCount('list.remove', args, 1, line);
        const foundIdx = target.items.findIndex((item) => pyEquals(item, args[0]));
        if (foundIdx === -1) {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'ValueError: Elemen Tidak Ditemukan',
            message: `Nilai ${pyStr(args[0])} tidak ada di dalam list pada baris ${line}.`,
            suggestion: `Cek dulu dengan "if ${pyStr(args[0])} in daftar:" sebelum memanggil remove().`,
          });
        }
        target.items.splice(foundIdx, 1);
        return null;
      }
      if (attr === 'clear') {
        assertArgCount('list.clear', args, 0, line);
        target.items.length = 0;
        return null;
      }
      if (attr === 'count') {
        assertArgCount('list.count', args, 1, line);
        return target.items.filter((item) => pyEquals(item, args[0])).length;
      }
      if (attr === 'reverse') {
        assertArgCount('list.reverse', args, 0, line);
        target.items.reverse();
        return null;
      }
    }

    if (isPyDict(target)) {
      if (attr === 'keys') {
        assertArgCount('dict.keys', args, 0, line);
        return makePyList(target.entries.map((e) => e.key));
      }
      if (attr === 'values') {
        assertArgCount('dict.values', args, 0, line);
        return makePyList(target.entries.map((e) => e.value));
      }
      if (attr === 'get') {
        if (args.length < 1 || args.length > 2) {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'TypeError: Argumen dict.get() Tidak Sesuai',
            message: `get() di baris ${line} menerima 1 atau 2 argumen.`,
            suggestion: 'Contoh: data.get("hp", 0)',
          });
        }
        if (!isHashable(args[0])) {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'TypeError: Kunci Dict Tidak Hashable',
            message: `Kunci bertipe "${pyTypeName(args[0])}" di baris ${line} tidak valid.`,
            suggestion: 'Gunakan string atau angka sebagai kunci dictionary.',
          });
        }
        const foundIdx = pyDictGetIndex(target, args[0]);
        if (foundIdx === -1) return args.length === 2 ? args[1] : null;
        return target.entries[foundIdx].value;
      }
      if (attr === 'pop') {
        if (args.length < 1 || args.length > 2) {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'TypeError: Argumen dict.pop() Tidak Sesuai',
            message: `pop() pada dictionary di baris ${line} menerima 1 atau 2 argumen.`,
            suggestion: 'Contoh: data.pop("kunci", None)',
          });
        }
        if (!isHashable(args[0])) {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'TypeError: Kunci Dict Tidak Hashable',
            message: `Kunci bertipe "${pyTypeName(args[0])}" di baris ${line} tidak valid.`,
            suggestion: 'Gunakan string atau angka sebagai kunci dictionary.',
          });
        }
        const foundIdx = pyDictGetIndex(target, args[0]);
        if (foundIdx === -1) {
          if (args.length === 2) return args[1];
          throw new ParseError({
            line,
            kind: 'runtime',
            title: `KeyError: Kunci "${pyStr(args[0])}" Tidak Ada`,
            message: `Dictionary di baris ${line} tidak memiliki kunci "${pyStr(args[0])}".`,
            suggestion: 'Gunakan .pop(kunci, default) atau periksa dengan "in" terlebih dulu.',
          });
        }
        return target.entries.splice(foundIdx, 1)[0].value;
      }
    }

    if (typeof target === 'string') {
      if (attr === 'lower') {
        assertArgCount('str.lower', args, 0, line);
        return target.toLowerCase();
      }
      if (attr === 'upper') {
        assertArgCount('str.upper', args, 0, line);
        return target.toUpperCase();
      }
      if (attr === 'strip') {
        assertArgCount('str.strip', args, 0, line);
        return target.trim();
      }
    }

    throw new ParseError({
      line,
      kind: 'runtime',
      title: `AttributeError: Metode ".${attr}()" Tidak Tersedia`,
      message: `Tipe "${pyTypeName(target)}" di baris ${line} tidak memiliki metode "${attr}()".`,
      suggestion: 'Periksa ejaan metode dan pastikan tipe data variabelnya sesuai.',
    });
  };

  const evalCall = (name: string, args: PyValue[], line: number): PyValue => {
    // Familiar Sensors (RUNEFORGE Arena API)
    if (name === 'ada_tembok') {
      assertArgCount('ada_tembok', args, 0, line);
      const f = frontPos();
      return isBlockedTile(grid, state, f.x, f.y);
    }
    if (name === 'ada_kristal') {
      assertArgCount('ada_kristal', args, 0, line);
      return state.crystals.some(
        (c) => !c.collected && c.x === state.familiar.x && c.y === state.familiar.y
      );
    }
    if (name === 'ada_musuh') {
      assertArgCount('ada_musuh', args, 0, line);
      const f = frontPos();
      return state.enemies.some((e) => e.alive && e.x === f.x && e.y === f.y);
    }
    if (name === 'ada_saklar') {
      assertArgCount('ada_saklar', args, 0, line);
      return state.switches.some(
        (sw) => !sw.activated && sw.x === state.familiar.x && sw.y === state.familiar.y
      );
    }
    if (name === 'ada_jebakan') {
      assertArgCount('ada_jebakan', args, 0, line);
      const f = frontPos();
      if (f.x < 0 || f.y < 0 || f.x >= grid.width || f.y >= grid.height) return false;
      return grid.tiles[f.y][f.x] === 'trap';
    }
    if (name === 'di_portal') {
      assertArgCount('di_portal', args, 0, line);
      return state.familiar.x === grid.portal.x && state.familiar.y === grid.portal.y;
    }
    if (name === 'jumlah_kristal') {
      assertArgCount('jumlah_kristal', args, 0, line);
      return state.collectedCount;
    }

    // Familiar Actions (RUNEFORGE Arena API)
    if (name === 'maju') {
      assertArgCount('maju', args, 0, line);
      const f = frontPos();
      if (isBlockedTile(grid, state, f.x, f.y)) {
        pushStep(line, 'Menabrak tembok/gerbang!', 'bump', f);
        throw new ParseError({
          line,
          kind: 'runtime',
          title: 'Bonk! Menabrak Rintangan',
          message: `Familiar mencoba maju di baris ${line}, tetapi petak di depannya adalah tembok, air, atau gerbang tertutup!`,
          suggestion: 'Cek arah hadap Familiar atau gunakan sensor ada_tembok() sebelum memanggil maju().',
        });
      }
      const hitEnemy = state.enemies.find((e) => e.alive && e.x === f.x && e.y === f.y);
      state.familiar.x = f.x;
      state.familiar.y = f.y;
      if (hitEnemy) {
        pushStep(line, 'Terkena Rune Slime!', 'hurt', f);
        throw new ParseError({
          line,
          kind: 'runtime',
          title: 'Aduh! Terhadang Slime',
          message: `Familiar langsung melangkah ke petak Slime di baris ${line} tanpa menyerangnya dulu.`,
          suggestion: 'Gunakan "if ada_musuh(): serang()" sebelum maju()!',
        });
      }
      if (grid.tiles[f.y][f.x] === 'trap') {
        pushStep(line, 'Menginjak jebakan duri!', 'hurt', f);
        throw new ParseError({
          line,
          kind: 'runtime',
          title: 'Terkena Jebakan Rune!',
          message: `Familiar menginjak jebakan duri di baris ${line}.`,
          suggestion: 'Gunakan sensor ada_jebakan() atau hindari petak berduri.',
        });
      }
      state.portalUnlocked = checkPortalUnlocked(grid, state);
      const isPortal = f.x === grid.portal.x && f.y === grid.portal.y;
      if (isPortal && state.portalUnlocked) {
        state.reachedPortal = true;
        pushStep(line, 'Masuk ke Portal Rune!', 'portal', f);
      } else {
        pushStep(line, 'Maju 1 petak', 'move', f);
      }
      return null;
    }

    if (name === 'belok_kiri') {
      assertArgCount('belok_kiri', args, 0, line);
      state.familiar.dir = LEFT_TURN[state.familiar.dir];
      pushStep(line, `Belok kiri → ${dirLabel(state.familiar.dir)}`, 'turn', {
        x: state.familiar.x,
        y: state.familiar.y,
      });
      return null;
    }

    if (name === 'belok_kanan') {
      assertArgCount('belok_kanan', args, 0, line);
      state.familiar.dir = RIGHT_TURN[state.familiar.dir];
      pushStep(line, `Belok kanan → ${dirLabel(state.familiar.dir)}`, 'turn', {
        x: state.familiar.x,
        y: state.familiar.y,
      });
      return null;
    }

    if (name === 'ambil') {
      assertArgCount('ambil', args, 0, line);
      const c = state.crystals.find(
        (cr) => !cr.collected && cr.x === state.familiar.x && cr.y === state.familiar.y
      );
      if (!c) {
        pushStep(line, 'Tidak ada kristal di sini', 'wait', {
          x: state.familiar.x,
          y: state.familiar.y,
        });
        return false;
      }
      c.collected = true;
      state.collectedCount++;
      state.portalUnlocked = checkPortalUnlocked(grid, state);
      pushStep(line, `Mengambil kristal (${state.collectedCount}/${state.totalCrystals})`, 'collect', {
        x: c.x,
        y: c.y,
      });
      return true;
    }

    if (name === 'serang') {
      assertArgCount('serang', args, 0, line);
      const f = frontPos();
      const enemy = state.enemies.find((e) => e.alive && e.x === f.x && e.y === f.y);
      if (!enemy) {
        pushStep(line, 'Mengayunkan serangan (kosong)', 'attack', f);
        return false;
      }
      enemy.hp -= 1;
      if (enemy.hp <= 0) {
        enemy.alive = false;
        state.defeatedCount++;
        state.portalUnlocked = checkPortalUnlocked(grid, state);
        pushStep(line, `Mengalahkan Slime! (${state.defeatedCount}/${state.totalEnemies})`, 'attack', f);
      } else {
        pushStep(line, `Menyerang Slime (HP tersisa ${enemy.hp})`, 'attack', f);
      }
      return true;
    }

    if (name === 'aktifkan') {
      assertArgCount('aktifkan', args, 0, line);
      const sw = state.switches.find(
        (s) => !s.activated && s.x === state.familiar.x && s.y === state.familiar.y
      );
      if (!sw) {
        pushStep(line, 'Tidak ada saklar di sini', 'wait', {
          x: state.familiar.x,
          y: state.familiar.y,
        });
        return false;
      }
      sw.activated = true;
      state.activatedCount++;
      for (const g of sw.opensGates) {
        const key = `${g.x},${g.y}`;
        if (!state.openedGates.includes(key)) {
          state.openedGates.push(key);
        }
      }
      state.portalUnlocked = checkPortalUnlocked(grid, state);
      pushStep(
        line,
        sw.opensGates.length > 0 ? 'Saklar aktif! Gerbang Sihir terbuka!' : 'Saklar Rune aktif!',
        'switch',
        { x: sw.x, y: sw.y }
      );
      return true;
    }

    if (name === 'tunggu') {
      assertArgCount('tunggu', args, 0, line);
      pushStep(line, 'Menunggu 1 giliran', 'wait', {
        x: state.familiar.x,
        y: state.familiar.y,
      });
      return null;
    }

    // Console Output (cetak = Bahasa Indonesia alias of real Python print)
    if (name === 'cetak' || name === 'print') {
      const msg = args.map((a) => pyStr(a)).join(' ');
      consoleLogs.push(msg);
      pushStep(line, `Konsol: ${msg}`, 'print');
      return null;
    }

    // Authentic Python Built-ins
    if (name === 'range') {
      if (args.length < 1 || args.length > 3) {
        throw new ParseError({
          line,
          kind: 'runtime',
          title: 'TypeError: Argumen range() Tidak Valid',
          message: `range() di baris ${line} menerima 1 sampai 3 argumen bilangan bulat.`,
          suggestion: 'Contoh: range(5), range(1, 5), atau range(6, 0, -2).',
        });
      }
      const start = args.length >= 2 ? assertStrictInt(args[0], line, 'Argumen awal range()') : 0;
      const stop =
        args.length >= 2
          ? assertStrictInt(args[1], line, 'Argumen batas range()')
          : assertStrictInt(args[0], line, 'Argumen range()');
      const step = args.length === 3 ? assertStrictInt(args[2], line, 'Argumen langkah range()') : 1;

      if (step === 0) {
        throw new ParseError({
          line,
          kind: 'runtime',
          title: 'ValueError: Langkah range() Tidak Boleh 0',
          message: `Argumen ketiga range() di baris ${line} bernilai 0 sehingga perulangan tidak akan pernah maju.`,
          suggestion: 'Gunakan langkah positif (mis. 1, 2) atau negatif (mis. -1, -2).',
        });
      }

      const count =
        step > 0
          ? start >= stop
            ? 0
            : Math.ceil((stop - start) / step)
          : start <= stop
            ? 0
            : Math.ceil((start - stop) / -step);

      if (count > MAX_RANGE_STEPS) {
        throw new ParseError({
          line,
          kind: 'limit',
          title: 'Batas range() Arena Terlampaui',
          message: `Di Python asli, range() ini meminta ${count} pengulangan, tetapi Arena membatasi satu range() maksimal ${MAX_RANGE_STEPS} langkah agar Familiar tidak pusing.`,
          suggestion: `Kurangi jumlah pengulangan menjadi ≤ ${MAX_RANGE_STEPS} atau gunakan loop while dengan sensor.`,
        });
      }

      const out: PyValue[] = [];
      for (let i = 0; i < count; i++) {
        out.push(start + i * step);
      }
      return makePyList(out);
    }

    if (name === 'len') {
      assertArgCount('len', args, 1, line);
      const target = args[0];
      if (typeof target === 'string') return target.length;
      if (isPyList(target)) return target.items.length;
      if (isPyDict(target)) return target.entries.length;
      throw new ParseError({
        line,
        kind: 'runtime',
        title: `TypeError: len() Tidak Mendukung "${pyTypeName(target)}"`,
        message: `Nilai bertipe "${pyTypeName(target)}" di baris ${line} tidak memiliki panjang.`,
        suggestion: 'len() hanya berlaku untuk string, list, atau dictionary.',
      });
    }

    if (name === 'str') {
      if (args.length === 0) return '';
      assertArgCount('str', args, 1, line);
      return pyStr(args[0]);
    }

    if (name === 'int') {
      if (args.length === 0) return 0;
      assertArgCount('int', args, 1, line);
      const v = args[0];
      if (typeof v === 'boolean') return v ? 1 : 0;
      if (typeof v === 'number') return Math.trunc(v);
      if (typeof v === 'string') {
        const trimmed = v.trim();
        if (!/^[+-]?\d+$/.test(trimmed)) {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'ValueError: Tidak Bisa Mengubah ke int',
            message: `Teks "${v}" di baris ${line} bukan bilangan bulat yang valid.`,
            suggestion: 'Contoh teks valid untuk int(): "42" atau "-5".',
          });
        }
        return parseInt(trimmed, 10);
      }
      throw new ParseError({
        line,
        kind: 'runtime',
        title: 'TypeError: Tidak Bisa Mengubah ke int',
        message: `Tipe "${pyTypeName(v)}" di baris ${line} tidak bisa diubah menjadi int.`,
        suggestion: 'Gunakan angka, boolean, atau teks angka bulat.',
      });
    }

    if (name === 'float') {
      if (args.length === 0) return 0;
      assertArgCount('float', args, 1, line);
      const v = args[0];
      if (typeof v === 'boolean') return v ? 1 : 0;
      if (typeof v === 'number') return v;
      if (typeof v === 'string') {
        const trimmed = v.trim();
        const num = Number(trimmed);
        if (!trimmed || !Number.isFinite(num)) {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'ValueError: Tidak Bisa Mengubah ke float',
            message: `Teks "${v}" di baris ${line} bukan angka desimal yang valid.`,
            suggestion: 'Contoh teks valid untuk float(): "3.14" atau "10".',
          });
        }
        return num;
      }
      throw new ParseError({
        line,
        kind: 'runtime',
        title: 'TypeError: Tidak Bisa Mengubah ke float',
        message: `Tipe "${pyTypeName(v)}" di baris ${line} tidak bisa diubah menjadi float.`,
        suggestion: 'Gunakan angka, boolean, atau teks angka.',
      });
    }

    if (name === 'bool') {
      if (args.length === 0) return false;
      assertArgCount('bool', args, 1, line);
      return pyTruthy(args[0]);
    }

    if (name === 'abs') {
      assertArgCount('abs', args, 1, line);
      if (!isNumeric(args[0])) {
        throw new ParseError({
          line,
          kind: 'runtime',
          title: 'TypeError: abs() Butuh Angka',
          message: `abs() di baris ${line} menerima tipe "${pyTypeName(args[0])}".`,
          suggestion: 'Berikan angka bulat atau desimal ke abs().',
        });
      }
      return Math.abs(Number(args[0]));
    }

    if (name === 'min' || name === 'max') {
      const items: PyValue[] =
        args.length === 1 && isPyList(args[0]) ? args[0].items : args;
      if (items.length === 0) {
        throw new ParseError({
          line,
          kind: 'runtime',
          title: `ValueError: ${name}() Pada Koleksi Kosong`,
          message: `Tidak ada nilai yang bisa dibandingkan pada ${name}() di baris ${line}.`,
          suggestion: 'Berikan minimal 1 elemen angka atau teks.',
        });
      }
      let best = items[0];
      for (let i = 1; i < items.length; i++) {
        const op: CompareOp = name === 'min' ? '<' : '>';
        if (applyCompareOp(op, items[i], best, line)) best = items[i];
      }
      return best;
    }

    if (name === 'sum') {
      if (args.length < 1 || args.length > 2) {
        throw new ParseError({
          line,
          kind: 'runtime',
          title: 'TypeError: Argumen sum() Salah',
          message: `sum() di baris ${line} menerima 1 atau 2 argumen.`,
          suggestion: 'Contoh: sum([1, 2, 3])',
        });
      }
      if (!isPyList(args[0])) {
        throw new ParseError({
          line,
          kind: 'runtime',
          title: 'TypeError: sum() Butuh List Angka',
          message: `Argumen pertama sum() di baris ${line} bertipe "${pyTypeName(args[0])}".`,
          suggestion: 'Contoh: sum([1, 2, 3])',
        });
      }
      let total = args.length === 2 ? Number(args[1]) : 0;
      for (const item of args[0].items) {
        if (!isNumeric(item)) {
          throw new ParseError({
            line,
            kind: 'runtime',
            title: 'TypeError: Elemen sum() Harus Angka',
            message: `List pada sum() di baris ${line} berisi tipe "${pyTypeName(item)}".`,
            suggestion: 'Pastikan seluruh isi list berupa angka.',
          });
        }
        total += Number(item);
      }
      return total;
    }

    if (name === 'list') {
      if (args.length === 0) return makePyList([]);
      assertArgCount('list', args, 1, line);
      const src = args[0];
      if (isPyList(src)) return makePyList([...src.items]);
      if (isPyDict(src)) return makePyList(src.entries.map((e) => e.key));
      if (typeof src === 'string') return makePyList(src.split(''));
      throw new ParseError({
        line,
        kind: 'runtime',
        title: `TypeError: "${pyTypeName(src)}" Tidak Bisa Dijadikan List`,
        message: `list() di baris ${line} tidak mendukung tipe "${pyTypeName(src)}".`,
        suggestion: 'Gunakan list(), list(range(5)), list("abc"), atau list(dict).',
      });
    }

    // User-defined function with local scope frame & parameter binding
    const fn = functions[name];
    if (fn) {
      if (args.length !== fn.params.length) {
        throw new ParseError({
          line,
          kind: 'runtime',
          title: `TypeError: Jumlah Argumen "${name}()" Tidak Sesuai`,
          message: `Fungsi "${name}" di baris ${line} mengharapkan ${fn.params.length} argumen, tetapi menerima ${args.length}.`,
          suggestion:
            fn.params.length === 0
              ? `Panggil dengan: ${name}()`
              : `Format pemanggilan: ${name}(${fn.params.join(', ')})`,
        });
      }
      if (frames.length >= MAX_CALL_DEPTH) {
        throw new ParseError({
          line,
          kind: 'limit',
          title: 'RecursionError: Pemanggilan Fungsi Terlalu Dalam',
          message: `Fungsi "${name}()" di baris ${line} memanggil dirinya terlalu dalam (batas: ${MAX_CALL_DEPTH}).`,
          suggestion: 'Pastikan fungsi rekursif memiliki kondisi berhenti.',
        });
      }
      const localFrame: EnvFrame = {};
      for (let i = 0; i < fn.params.length; i++) {
        localFrame[fn.params[i]] = args[i];
      }
      frames.push(localFrame);
      try {
        execBlock(fn.body);
        return null;
      } catch (sig) {
        if (sig instanceof ReturnSignal) {
          return sig.value;
        }
        if (sig instanceof BreakSignal || sig instanceof ContinueSignal) {
          throw new ParseError({
            line: currentLine,
            kind: 'syntax',
            title: 'break/continue di Luar Perulangan',
            message: `Perintah break/continue di dalam fungsi "${name}" (baris ${currentLine}) tidak berada di dalam for/while.`,
            suggestion: 'Pindahkan break/continue ke dalam blok perulangan di dalam fungsi.',
          });
        }
        throw sig;
      } finally {
        frames.pop();
      }
    }

    const hint = suggestTypo(name);
    throw new ParseError({
      line,
      kind: 'runtime',
      title: `Perintah "${name}" Tidak Dikenal`,
      message: `Familiar bingung mendengar mantra "${name}()" di baris ${line}.`,
      suggestion: hint
        ? `Mungkin maksudmu "${hint}()"? Cek ejaan dan buka Grimoire untuk daftar perintah.`
        : 'Buka Grimoire [G] atau pakai tombol cepat di bawah editor untuk melihat daftar perintah.',
    });
  };

  const evalExpr = (node: ExprNode): PyValue => {
    switch (node.kind) {
      case 'num':
        return node.value;
      case 'str':
        return node.value;
      case 'bool':
        return node.value;
      case 'none':
        return null;
      case 'list': {
        if (node.elements.length > MAX_COLLECTION_SIZE) {
          throw new ParseError({
            line: node.line,
            kind: 'limit',
            title: 'Batas Ukuran List Terlampaui',
            message: `List di baris ${node.line} melebihi ${MAX_COLLECTION_SIZE} elemen.`,
            suggestion: 'Kurangi jumlah elemen di dalam list.',
          });
        }
        return makePyList(node.elements.map((el) => evalExpr(el)));
      }
      case 'dict': {
        const dict = makePyDict([]);
        for (const entry of node.entries) {
          const k = evalExpr(entry.key);
          if (!isHashable(k)) {
            throw new ParseError({
              line: node.line,
              kind: 'runtime',
              title: 'TypeError: Kunci Dict Tidak Hashable',
              message: `Kunci bertipe "${pyTypeName(k)}" di baris ${node.line} tidak bisa dipakai di dictionary.`,
              suggestion: 'Gunakan string, angka, boolean, atau None sebagai kunci.',
            });
          }
          const v = evalExpr(entry.value);
          const idx = pyDictGetIndex(dict, k);
          if (idx !== -1) {
            dict.entries[idx].value = v;
          } else {
            if (dict.entries.length >= MAX_COLLECTION_SIZE) {
              throw new ParseError({
                line: node.line,
                kind: 'limit',
                title: 'Batas Ukuran Dictionary Terlampaui',
                message: `Dictionary di baris ${node.line} melebihi ${MAX_COLLECTION_SIZE} entri.`,
                suggestion: 'Kurangi jumlah pasangan kunci-nilai di dictionary.',
              });
            }
            dict.entries.push({ key: k, value: v });
          }
        }
        return dict;
      }
      case 'ident': {
        const found = lookupVar(node.name);
        if (found.found) return found.value;
        const hint = suggestTypo(node.name);
        if (hint) {
          throw new ParseError({
            line: node.line,
            kind: 'syntax',
            title: `Lupa Tanda Kurung () atau Salah Eja?`,
            message: `Baris ${node.line} menulis "${node.name}" tanpa tanda kurung atau belum didefinisikan sebagai variabel.`,
            suggestion: `Kalau itu perintah/sensor Familiar, tulis "${hint}()".`,
          });
        }
        throw new ParseError({
          line: node.line,
          kind: 'runtime',
          title: `NameError: Variabel "${node.name}" Belum Ada`,
          message: `Familiar belum mengenal variabel "${node.name}" di baris ${node.line}.`,
          suggestion: `Buat dulu di baris sebelumnya, contoh: ${node.name} = 0`,
        });
      }
      case 'unary': {
        const val = evalExpr(node.operand);
        if (node.op === 'not') return !pyTruthy(val);
        if (!isNumeric(val)) {
          throw new ParseError({
            line: node.line,
            kind: 'runtime',
            title: `TypeError: Operator "${node.op}" Butuh Angka`,
            message: `Di baris ${node.line}, operator "${node.op}" tidak bisa dipakai pada "${pyTypeName(val)}".`,
            suggestion: 'Gunakan tanda minus/plus hanya pada angka.',
          });
        }
        return node.op === '-' ? -Number(val) : +Number(val);
      }
      case 'binary': {
        if (node.op === 'and') {
          const left = evalExpr(node.left);
          if (!pyTruthy(left)) return left;
          return evalExpr(node.right);
        }
        if (node.op === 'or') {
          const left = evalExpr(node.left);
          if (pyTruthy(left)) return left;
          return evalExpr(node.right);
        }
        const left = evalExpr(node.left);
        const right = evalExpr(node.right);
        return applyBinaryOp(node.op, left, right, node.line);
      }
      case 'compare': {
        let prev = evalExpr(node.left);
        for (let i = 0; i < node.ops.length; i++) {
          const curr = evalExpr(node.comparators[i]);
          if (!applyCompareOp(node.ops[i], prev, curr, node.line)) {
            return false;
          }
          prev = curr;
        }
        return true;
      }
      case 'index': {
        const target = evalExpr(node.target);
        const idxVal = evalExpr(node.index);
        if (isPyList(target)) {
          const idx = resolveListIndex(target.items.length, idxVal, node.line);
          return target.items[idx];
        }
        if (typeof target === 'string') {
          const idx = resolveListIndex(target.length, idxVal, node.line);
          return target[idx];
        }
        if (isPyDict(target)) {
          if (!isHashable(idxVal)) {
            throw new ParseError({
              line: node.line,
              kind: 'runtime',
              title: 'TypeError: Kunci Dict Tidak Hashable',
              message: `Kunci bertipe "${pyTypeName(idxVal)}" di baris ${node.line} tidak valid untuk dictionary.`,
              suggestion: 'Gunakan string atau angka sebagai kunci dictionary.',
            });
          }
          const foundIdx = pyDictGetIndex(target, idxVal);
          if (foundIdx === -1) {
            throw new ParseError({
              line: node.line,
              kind: 'runtime',
              title: `KeyError: Kunci "${pyStr(idxVal)}" Tidak Ditemukan`,
              message: `Dictionary di baris ${node.line} tidak memiliki kunci "${pyStr(idxVal)}".`,
              suggestion: 'Gunakan dict.get(kunci, default) atau cek dengan "kunci in dict".',
            });
          }
          return target.entries[foundIdx].value;
        }
        throw new ParseError({
          line: node.line,
          kind: 'runtime',
          title: 'TypeError: Tidak Bisa Diindeks',
          message: `Nilai bertipe "${pyTypeName(target)}" di baris ${node.line} tidak mendukung tanda kurung siku [...].`,
          suggestion: 'Gunakan indexing [...] hanya pada list, dictionary, atau teks.',
        });
      }
      case 'attr': {
        throw new ParseError({
          line: node.line,
          kind: 'runtime',
          title: `AttributeError: Atribut ".${node.attr}" Tidak Didukung`,
          message: `Akses atribut ".${node.attr}" tanpa pemanggilan metode di baris ${node.line} belum tersedia.`,
          suggestion: `Kalau itu metode, sertakan tanda kurung: .${node.attr}()`,
        });
      }
      case 'call': {
        if (node.callee.kind === 'attr') {
          const targetVal = evalExpr(node.callee.target);
          const argVals = node.args.map((a) => evalExpr(a));
          return evalMethodCall(targetVal, node.callee.attr, argVals, node.line);
        }
        if (node.callee.kind === 'ident') {
          const argVals = node.args.map((a) => evalExpr(a));
          return evalCall(node.callee.name, argVals, node.line);
        }
        throw new ParseError({
          line: node.line,
          kind: 'runtime',
          title: 'TypeError: Tidak Bisa Dipanggil',
          message: `Ekspresi di baris ${node.line} tidak bisa dipanggil sebagai fungsi().`,
          suggestion: 'Pastikan kamu memanggil nama fungsi atau metode yang valid.',
        });
      }
    }
  };

  const applyAssignOp = (
    op: AssignOp,
    currentVal: PyValue,
    rhsVal: PyValue,
    line: number
  ): PyValue => {
    if (op === '=') return rhsVal;
    if (op === '+=') return applyBinaryOp('+', currentVal, rhsVal, line);
    if (op === '-=') return applyBinaryOp('-', currentVal, rhsVal, line);
    return applyBinaryOp('*', currentVal, rhsVal, line);
  };

  const execBlock = (stmts: StmtNode[]) => {
    for (const stmt of stmts) {
      if (state.reachedPortal) return;
      currentLine = stmt.line;
      bumpOp(stmt.line);

      if (stmt.kind === 'pass') continue;

      if (stmt.kind === 'break') {
        throw new BreakSignal();
      }
      if (stmt.kind === 'continue') {
        throw new ContinueSignal();
      }
      if (stmt.kind === 'return') {
        const retVal = stmt.value ? evalExpr(stmt.value) : null;
        throw new ReturnSignal(retVal);
      }

      if (stmt.kind === 'def') {
        functions[stmt.name] = {
          name: stmt.name,
          params: stmt.params,
          body: stmt.body,
          line: stmt.line,
        };
        continue;
      }

      if (stmt.kind === 'expr') {
        evalExpr(stmt.expr);
        continue;
      }

      if (stmt.kind === 'assign') {
        const rhsVal = evalExpr(stmt.value);
        if (stmt.target.kind === 'ident') {
          const name = stmt.target.name;
          const frame = currentFrame();
          if (stmt.op === '=') {
            frame[name] = rhsVal;
          } else {
            if (!Object.prototype.hasOwnProperty.call(frame, name)) {
              if (
                frames.length > 1 &&
                Object.prototype.hasOwnProperty.call(globalFrame, name)
              ) {
                throw new ParseError({
                  line: stmt.line,
                  kind: 'runtime',
                  title: `UnboundLocalError: Variabel "${name}" di Luar Scope Fungsi`,
                  message: `Di baris ${stmt.line}, kamu mengubah "${name} ${stmt.op} ..." di dalam fungsi tanpa mendefinisikannya sebagai variabel lokal.`,
                  suggestion: `Kirim "${name}" sebagai parameter fungsi atau kembalikan nilainya memakai return.`,
                });
              }
              throw new ParseError({
                line: stmt.line,
                kind: 'runtime',
                title: `NameError: Variabel "${name}" Belum Didefinisikan`,
                message: `Di baris ${stmt.line}, kamu menulis "${name} ${stmt.op} ...", tetapi "${name}" belum pernah dibuat sebelumnya.`,
                suggestion: `Definisikan dulu sebelum mengubah nilainya, contoh: ${name} = 0`,
              });
            }
            frame[name] = applyAssignOp(stmt.op, frame[name], rhsVal, stmt.line);
          }
        } else {
          const targetObj = evalExpr(stmt.target.target);
          const idxVal = evalExpr(stmt.target.index);
          if (isPyList(targetObj)) {
            const idx = resolveListIndex(targetObj.items.length, idxVal, stmt.line);
            const nextVal = applyAssignOp(stmt.op, targetObj.items[idx], rhsVal, stmt.line);
            targetObj.items[idx] = nextVal;
          } else if (isPyDict(targetObj)) {
            if (!isHashable(idxVal)) {
              throw new ParseError({
                line: stmt.line,
                kind: 'runtime',
                title: 'TypeError: Kunci Dict Tidak Hashable',
                message: `Kunci bertipe "${pyTypeName(idxVal)}" di baris ${stmt.line} tidak valid untuk dictionary.`,
                suggestion: 'Gunakan string atau angka sebagai kunci dictionary.',
              });
            }
            const existingIdx = pyDictGetIndex(targetObj, idxVal);
            if (stmt.op === '=') {
              if (existingIdx !== -1) {
                targetObj.entries[existingIdx].value = rhsVal;
              } else {
                if (targetObj.entries.length >= MAX_COLLECTION_SIZE) {
                  throw new ParseError({
                    line: stmt.line,
                    kind: 'limit',
                    title: 'Batas Ukuran Dictionary Terlampaui',
                    message: `Dictionary di baris ${stmt.line} melebihi ${MAX_COLLECTION_SIZE} entri.`,
                    suggestion: 'Kurangi jumlah entri dictionary.',
                  });
                }
                targetObj.entries.push({ key: idxVal, value: rhsVal });
              }
            } else {
              if (existingIdx === -1) {
                throw new ParseError({
                  line: stmt.line,
                  kind: 'runtime',
                  title: `KeyError: Kunci "${pyStr(idxVal)}" Belum Ada`,
                  message: `Baris ${stmt.line} memakai "${stmt.op}" pada kunci dictionary "${pyStr(idxVal)}" yang belum dibuat.`,
                  suggestion: `Buat dulu nilainya, contoh: dict["${pyStr(idxVal)}"] = 0`,
                });
              }
              targetObj.entries[existingIdx].value = applyAssignOp(
                stmt.op,
                targetObj.entries[existingIdx].value,
                rhsVal,
                stmt.line
              );
            }
          } else {
            throw new ParseError({
              line: stmt.line,
              kind: 'runtime',
              title: 'TypeError: Elemen Tidak Bisa Diubah',
              message: `Tipe "${pyTypeName(targetObj)}" di baris ${stmt.line} tidak mendukung perubahan lewat indeks [...].`,
              suggestion: 'Gunakan penugasan indeks hanya pada list atau dictionary.',
            });
          }
        }
        continue;
      }

      if (stmt.kind === 'for') {
        const iterable = evalExpr(stmt.iterable);
        let values: PyValue[];
        if (isPyList(iterable)) {
          values = iterable.items.slice();
        } else if (isPyDict(iterable)) {
          values = iterable.entries.map((e) => e.key);
        } else if (typeof iterable === 'string') {
          values = iterable.split('');
        } else {
          throw new ParseError({
            line: stmt.line,
            kind: 'runtime',
            title: `TypeError: "${pyTypeName(iterable)}" Tidak Bisa Diulang (for)`,
            message: `Perulangan "for" di baris ${stmt.line} tidak bisa mengiterasi tipe "${pyTypeName(iterable)}".`,
            suggestion: 'Gunakan range(N), list, dictionary, atau teks.',
          });
        }
        const frame = currentFrame();
        for (const item of values) {
          if (state.reachedPortal) return;
          bumpOp(stmt.line);
          frame[stmt.varName] = item;
          try {
            execBlock(stmt.body);
          } catch (sig) {
            if (sig instanceof ContinueSignal) continue;
            if (sig instanceof BreakSignal) break;
            throw sig;
          }
        }
        continue;
      }

      if (stmt.kind === 'while') {
        while (pyTruthy(evalExpr(stmt.cond))) {
          if (state.reachedPortal) return;
          bumpOp(stmt.line);
          try {
            execBlock(stmt.body);
          } catch (sig) {
            if (sig instanceof ContinueSignal) continue;
            if (sig instanceof BreakSignal) break;
            throw sig;
          }
        }
        continue;
      }

      if (stmt.kind === 'if') {
        let matched = false;
        for (const br of stmt.branches) {
          if (pyTruthy(evalExpr(br.cond))) {
            execBlock(br.body);
            matched = true;
            break;
          }
        }
        if (!matched && stmt.elseBody.length > 0) {
          execBlock(stmt.elseBody);
        }
      }
    }
  };

  try {
    execBlock(parsed.stmts);
  } catch (err) {
    if (err instanceof ParseError) {
      runtimeError = err.info;
    } else if (err instanceof BreakSignal || err instanceof ContinueSignal) {
      runtimeError = {
        line: currentLine,
        kind: 'syntax',
        title: 'break/continue di Luar Perulangan',
        message: `Perintah break/continue di baris ${currentLine} hanya boleh berada di dalam perulangan for atau while.`,
        suggestion: 'Hapus perintah tersebut atau letakkan di dalam blok for/while.',
      };
    } else if (err instanceof ReturnSignal) {
      runtimeError = {
        line: currentLine,
        kind: 'syntax',
        title: 'return di Luar Fungsi',
        message: `Perintah return di baris ${currentLine} hanya boleh digunakan di dalam fungsi def.`,
        suggestion: 'Bungkus logika di dalam fungsi "def nama():" jika ingin memakai return.',
      };
    } else {
      runtimeError = {
        line: currentLine,
        kind: 'runtime',
        title: 'Terjadi Kesalahan',
        message: String(err),
        suggestion: 'Coba periksa kembali kode Python yang kamu tulis.',
      };
    }
  }

  // Evaluate victory conditions if no fatal runtime error
  if (!runtimeError) {
    const atPortal =
      state.familiar.x === grid.portal.x && state.familiar.y === grid.portal.y;
    const portalReady = checkPortalUnlocked(grid, state);
    state.portalUnlocked = portalReady;

    if (atPortal && portalReady) {
      state.reachedPortal = true;
      return {
        ok: true,
        victory: true,
        steps,
        finalState: state,
        effectiveLines,
        usedLoop: parsed.usedLoop,
        usedCondition: parsed.usedCondition,
        usedFunction: parsed.usedFunction,
      };
    }

    const missing: string[] = [];
    if (grid.requireAllCrystals && state.collectedCount < state.totalCrystals) {
      missing.push(`Kristal (${state.collectedCount}/${state.totalCrystals})`);
    }
    if (grid.requireAllEnemies && state.defeatedCount < state.totalEnemies) {
      missing.push(`Slime dikalahkan (${state.defeatedCount}/${state.totalEnemies})`);
    }
    if (grid.requireAllSwitches && state.activatedCount < state.totalSwitches) {
      missing.push(`Saklar aktif (${state.activatedCount}/${state.totalSwitches})`);
    }
    if (!atPortal) {
      missing.push('Belum sampai di petak Portal');
    }

    const msg =
      missing.length > 0
        ? `Misi belum lengkap: ${missing.join(', ')}.`
        : 'Familiar belum mencapai tujuan akhir.';

    return {
      ok: true,
      victory: false,
      failureReason: msg,
      error: {
        line: steps[steps.length - 1]?.line ?? 1,
        kind: 'logic',
        title: 'Hampir Berhasil!',
        message: msg,
        suggestion:
          'Gunakan tombol Step untuk melacak langkah terakhir Familiar, atau buka Kristal Petunjuk jika butuh ide.',
      },
      steps,
      finalState: state,
      effectiveLines,
      usedLoop: parsed.usedLoop,
      usedCondition: parsed.usedCondition,
      usedFunction: parsed.usedFunction,
    };
  }

  return {
    ok: false,
    victory: false,
    failureReason: runtimeError.message,
    error: runtimeError,
    steps,
    finalState: state,
    effectiveLines,
    usedLoop: parsed.usedLoop,
    usedCondition: parsed.usedCondition,
    usedFunction: parsed.usedFunction,
  };
}

export function dirLabel(dir: Direction): string {
  switch (dir) {
    case 'N': return 'Utara ↑';
    case 'E': return 'Timur →';
    case 'S': return 'Selatan ↓';
    case 'W': return 'Barat ←';
  }
}

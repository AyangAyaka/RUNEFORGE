import {
  ArenaState,
  Direction,
  ExecutionResult,
  FriendlyCodeError,
  FxEventKind,
  QuestGrid,
  TraceStep,
} from '../types/game';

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
   AST Types & Parser
   =========================== */

type Stmt =
  | { kind: 'expr'; line: number; expr: string }
  | { kind: 'assign'; line: number; name: string; op: '=' | '+=' | '-='; expr: string }
  | { kind: 'pass'; line: number }
  | { kind: 'for'; line: number; varName: string; countExpr: string; body: Stmt[] }
  | { kind: 'while'; line: number; cond: string; body: Stmt[] }
  | { kind: 'if'; line: number; branches: { line: number; cond: string; body: Stmt[] }[]; elseBody: Stmt[] }
  | { kind: 'def'; line: number; name: string; body: Stmt[] };

interface SourceLine {
  lineNo: number;
  indent: number;
  text: string;
}

const KNOWN_COMMANDS = [
  'maju',
  'belok_kiri',
  'belok_kanan',
  'ambil',
  'serang',
  'aktifkan',
  'tunggu',
  'cetak',
  'ada_tembok',
  'ada_kristal',
  'ada_musuh',
  'ada_saklar',
  'ada_jebakan',
  'di_portal',
  'jumlah_kristal',
];

function stripInlineComment(raw: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble) {
      return raw.slice(0, i);
    }
  }
  return raw;
}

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

class ParseError extends Error {
  constructor(public info: FriendlyCodeError) {
    super(info.message);
  }
}

export function countEffectiveLines(code: string): number {
  return code
    .split(/\r?\n/)
    .map((l) => stripInlineComment(l).trim())
    .filter((l) => l.length > 0 && l !== 'pass').length;
}

function parseProgram(code: string): {
  stmts: Stmt[];
  usedLoop: boolean;
  usedCondition: boolean;
  usedFunction: boolean;
} {
  const rawLines = code.split(/\r?\n/);
  const lines: SourceLine[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const expanded = rawLines[i].replace(/\t/g, '  ');
    const noComment = stripInlineComment(expanded);
    if (noComment.trim().length === 0) continue;
    const indent = noComment.length - noComment.trimStart().length;
    lines.push({
      lineNo: i + 1,
      indent,
      text: noComment.trim(),
    });
  }

  let usedLoop = false;
  let usedCondition = false;
  let usedFunction = false;
  let idx = 0;

  const parseBlock = (expectedIndent: number): Stmt[] => {
    const body: Stmt[] = [];
    while (idx < lines.length) {
      const cur = lines[idx];
      if (cur.indent < expectedIndent) break;
      if (cur.indent > expectedIndent) {
        throw new ParseError({
          line: cur.lineNo,
          kind: 'indent',
          title: 'Indentasi Tidak Sejajar',
          message: `Baris ${cur.lineNo} menjorok terlalu dalam (${cur.indent} spasi, seharusnya ${expectedIndent} spasi).`,
          suggestion: 'Rapikan spasi di awal baris agar sejajar dengan baris di atasnya.',
        });
      }

      const txt = cur.text;

      // elif/else without matching if
      if (/^(elif\b|else\s*:)/.test(txt)) {
        break;
      }

      if (txt === 'pass') {
        body.push({ kind: 'pass', line: cur.lineNo });
        idx++;
        continue;
      }

      // def func():
      if (txt.startsWith('def ')) {
        if (!txt.endsWith(':')) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Kurang Titik Dua (:)',
            message: `Baris fungsi "${txt}" belum diakhiri tanda titik dua (:).`,
            suggestion: `Tambahkan ":" di akhir baris, contoh: def bereskan():`,
          });
        }
        const m = txt.match(/^def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(\s*\)\s*:$/);
        if (!m) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Format Fungsi Belum Tepat',
            message: `Penulisan fungsi di baris ${cur.lineNo} belum valid.`,
            suggestion: 'Gunakan format: def nama_fungsi(): (tanpa spasi di nama fungsi).',
          });
        }
        usedFunction = true;
        idx++;
        const fnBody = parseIndentedChild(cur.lineNo, expectedIndent, 'def');
        body.push({ kind: 'def', line: cur.lineNo, name: m[1], body: fnBody });
        continue;
      }

      // for i in range(N):
      if (txt.startsWith('for ')) {
        if (!txt.endsWith(':')) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Kurang Titik Dua (:)',
            message: `Perulangan "for" di baris ${cur.lineNo} harus diakhiri titik dua (:).`,
            suggestion: 'Contoh yang benar: for i in range(5):',
          });
        }
        const m = txt.match(/^for\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+in\s+range\((.+)\)\s*:$/);
        if (!m) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Format Loop for Belum Tepat',
            message: `Baris ${cur.lineNo} belum mengikuti format range().`,
            suggestion: 'Contoh yang benar: for i in range(4):',
          });
        }
        usedLoop = true;
        idx++;
        const loopBody = parseIndentedChild(cur.lineNo, expectedIndent, 'for');
        body.push({
          kind: 'for',
          line: cur.lineNo,
          varName: m[1],
          countExpr: m[2].trim(),
          body: loopBody,
        });
        continue;
      }

      // while cond:
      if (txt.startsWith('while ')) {
        if (!txt.endsWith(':')) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Kurang Titik Dua (:)',
            message: `Perulangan "while" di baris ${cur.lineNo} harus diakhiri titik dua (:).`,
            suggestion: 'Contoh yang benar: while not di_portal():',
          });
        }
        const cond = txt.slice(6, -1).trim();
        if (!cond) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Kondisi while Kosong',
            message: `Baris ${cur.lineNo} membutuhkan kondisi setelah kata "while".`,
            suggestion: 'Contoh: while not di_portal():',
          });
        }
        usedLoop = true;
        idx++;
        const wBody = parseIndentedChild(cur.lineNo, expectedIndent, 'while');
        body.push({ kind: 'while', line: cur.lineNo, cond, body: wBody });
        continue;
      }

      // if / elif / else
      if (txt.startsWith('if ') || txt.startsWith('if(')) {
        if (!txt.endsWith(':')) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Kurang Titik Dua (:)',
            message: `Pernyataan "if" di baris ${cur.lineNo} harus diakhiri titik dua (:).`,
            suggestion: 'Contoh yang benar: if ada_kristal():',
          });
        }
        const cond = txt.slice(2, -1).trim();
        usedCondition = true;
        idx++;
        const branches: { line: number; cond: string; body: Stmt[] }[] = [
          { line: cur.lineNo, cond, body: parseIndentedChild(cur.lineNo, expectedIndent, 'if') },
        ];
        let elseBody: Stmt[] = [];

        while (idx < lines.length && lines[idx].indent === expectedIndent) {
          const next = lines[idx];
          if (next.text.startsWith('elif ')) {
            if (!next.text.endsWith(':')) {
              throw new ParseError({
                line: next.lineNo,
                kind: 'syntax',
                title: 'Kurang Titik Dua (:)',
                message: `Baris "elif" (${next.lineNo}) harus diakhiri titik dua (:).`,
                suggestion: 'Contoh yang benar: elif ada_musuh():',
              });
            }
            const eCond = next.text.slice(4, -1).trim();
            idx++;
            branches.push({
              line: next.lineNo,
              cond: eCond,
              body: parseIndentedChild(next.lineNo, expectedIndent, 'elif'),
            });
          } else if (/^else\s*:/.test(next.text)) {
            if (!next.text.endsWith(':')) {
              throw new ParseError({
                line: next.lineNo,
                kind: 'syntax',
                title: 'Kurang Titik Dua (:)',
                message: `Baris "else" (${next.lineNo}) harus berupa "else:".`,
                suggestion: 'Tulis tepat: else:',
              });
            }
            idx++;
            elseBody = parseIndentedChild(next.lineNo, expectedIndent, 'else');
            break;
          } else {
            break;
          }
        }

        body.push({ kind: 'if', line: cur.lineNo, branches, elseBody });
        continue;
      }

      // Assignment (=, +=, -=) — avoid matching ==, !=, <=, >=
      const assignMatch = txt.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*(\+=|-=|=(?!=))\s*(.+)$/);
      if (assignMatch) {
        body.push({
          kind: 'assign',
          line: cur.lineNo,
          name: assignMatch[1],
          op: assignMatch[2] as '=' | '+=' | '-=',
          expr: assignMatch[3].trim(),
        });
        idx++;
        continue;
      }

      // Expression statement
      body.push({ kind: 'expr', line: cur.lineNo, expr: txt });
      idx++;
    }
    return body;
  };

  const parseIndentedChild = (parentLine: number, parentIndent: number, keyword: string): Stmt[] => {
    if (idx >= lines.length || lines[idx].indent <= parentIndent) {
      throw new ParseError({
        line: parentLine,
        kind: 'indent',
        title: `Blok "${keyword}" Masih Kosong`,
        message: `Di bawah baris ${parentLine} (${keyword}) belum ada perintah yang diberi spasi menjorok ke dalam.`,
        suggestion: 'Tambahkan minimal 1 baris di bawahnya dengan 2 spasi di awal.',
      });
    }
    return parseBlock(lines[idx].indent);
  };

  const stmts = parseBlock(0);
  if (idx < lines.length) {
    throw new ParseError({
      line: lines[idx].lineNo,
      kind: 'syntax',
      title: 'Blok elif/else Tanpa if',
      message: `Baris ${lines[idx].lineNo} ("${lines[idx].text}") tidak punya pasangan "if" di atasnya.`,
      suggestion: 'Pastikan "elif" atau "else:" berada tepat sejajar di bawah blok "if".',
    });
  }

  return { stmts, usedLoop, usedCondition, usedFunction };
}

/* ===========================
   Safe Expression Tokenizer & Recursive-Descent Evaluator
   =========================== */

type Tok =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'id'; v: string }
  | { t: 'op'; v: string }
  | { t: 'lp' }
  | { t: 'rp' }
  | { t: 'comma' };

function tokenizeExpr(expr: string, line: number): Tok[] {
  const tokens: Tok[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ t: 'lp' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ t: 'rp' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ t: 'comma' });
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      let str = '';
      i++;
      while (i < expr.length && expr[i] !== q) {
        str += expr[i++];
      }
      if (i >= expr.length) {
        throw new ParseError({
          line,
          kind: 'syntax',
          title: 'Tanda Kutip Belum Ditutup',
          message: `Teks di baris ${line} lupa ditutup dengan tanda kutip (${q}).`,
          suggestion: `Tutup teks dengan ${q}, contoh: "Halo!"`,
        });
      }
      i++;
      tokens.push({ t: 'str', v: str });
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      tokens.push({ t: 'num', v: Number(numStr) });
      continue;
    }
    const two = expr.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '//'].includes(two)) {
      tokens.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if (['+', '-', '*', '/', '%', '<', '>'].includes(ch)) {
      tokens.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        id += expr[i++];
      }
      tokens.push({ t: 'id', v: id });
      continue;
    }
    throw new ParseError({
      line,
      kind: 'syntax',
      title: 'Simbol Tidak Dikenal',
      message: `Simbol "${ch}" di baris ${line} tidak dimengerti oleh Familiar.`,
      suggestion: 'Hapus karakter asing dan periksa penulisan kode Python-mu.',
    });
  }
  return tokens;
}

/* ===========================
   Main Execution Engine
   =========================== */

const MAX_ACTIONS = 250;
const MAX_OPS = 2500;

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
  const vars: Record<string, string | number | boolean> = {};
  const functions: Record<string, Stmt[]> = {};
  const consoleLogs: string[] = [];
  const steps: TraceStep[] = [];
  let ops = 0;
  let actions = 0;
  let runtimeError: FriendlyCodeError | undefined;
  let currentLine = 1;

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
      variables: { ...vars },
      consoleLogs: [...consoleLogs],
      state: cloneState(state),
    });
  };

  const frontPos = () => {
    const d = DIR_DELTA[state.familiar.dir];
    return { x: state.familiar.x + d.dx, y: state.familiar.y + d.dy };
  };

  const evalCall = (name: string, args: unknown[], line: number): unknown => {
    // Sensors
    if (name === 'ada_tembok') {
      const f = frontPos();
      return isBlockedTile(grid, state, f.x, f.y);
    }
    if (name === 'ada_kristal') {
      return state.crystals.some(
        (c) => !c.collected && c.x === state.familiar.x && c.y === state.familiar.y
      );
    }
    if (name === 'ada_musuh') {
      const f = frontPos();
      return state.enemies.some((e) => e.alive && e.x === f.x && e.y === f.y);
    }
    if (name === 'ada_saklar') {
      return state.switches.some(
        (sw) => !sw.activated && sw.x === state.familiar.x && sw.y === state.familiar.y
      );
    }
    if (name === 'ada_jebakan') {
      const f = frontPos();
      if (f.x < 0 || f.y < 0 || f.x >= grid.width || f.y >= grid.height) return false;
      return grid.tiles[f.y][f.x] === 'trap';
    }
    if (name === 'di_portal') {
      return state.familiar.x === grid.portal.x && state.familiar.y === grid.portal.y;
    }
    if (name === 'jumlah_kristal') {
      return state.collectedCount;
    }

    // Actions
    if (name === 'maju') {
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
      // Stepping onto an alive enemy hurts!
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
      state.familiar.dir = LEFT_TURN[state.familiar.dir];
      pushStep(line, `Belok kiri → ${dirLabel(state.familiar.dir)}`, 'turn', {
        x: state.familiar.x,
        y: state.familiar.y,
      });
      return null;
    }

    if (name === 'belok_kanan') {
      state.familiar.dir = RIGHT_TURN[state.familiar.dir];
      pushStep(line, `Belok kanan → ${dirLabel(state.familiar.dir)}`, 'turn', {
        x: state.familiar.x,
        y: state.familiar.y,
      });
      return null;
    }

    if (name === 'ambil') {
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
      pushStep(line, 'Menunggu 1 giliran', 'wait', {
        x: state.familiar.x,
        y: state.familiar.y,
      });
      return null;
    }

    if (name === 'cetak' || name === 'print') {
      const msg = args.map((a) => String(a)).join(' ');
      consoleLogs.push(msg);
      pushStep(line, `Konsol: ${msg}`, 'print');
      return null;
    }

    if (name === 'len' && args.length === 1) {
      return String(args[0]).length;
    }

    // User-defined function
    if (functions[name]) {
      execBlock(functions[name]);
      return null;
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

  const evalExpr = (raw: string, line: number): unknown => {
    const tokens = tokenizeExpr(raw, line);
    let p = 0;

    const peek = () => tokens[p];
    const next = () => tokens[p++];

    const parseOr = (): unknown => {
      let left = parseAnd();
      while (peek()?.t === 'id' && (peek() as { t: 'id'; v: string }).v === 'or') {
        next();
        const right = parseAnd();
        left = Boolean(left) || Boolean(right);
      }
      return left;
    };

    const parseAnd = (): unknown => {
      let left = parseNot();
      while (peek()?.t === 'id' && (peek() as { t: 'id'; v: string }).v === 'and') {
        next();
        const right = parseNot();
        left = Boolean(left) && Boolean(right);
      }
      return left;
    };

    const parseNot = (): unknown => {
      if (peek()?.t === 'id' && (peek() as { t: 'id'; v: string }).v === 'not') {
        next();
        return !Boolean(parseNot());
      }
      return parseCompare();
    };

    const parseCompare = (): unknown => {
      let left = parseAdd();
      const tk = peek();
      if (tk?.t === 'op' && ['==', '!=', '<', '<=', '>', '>='].includes(tk.v)) {
        next();
        const right = parseAdd();
        switch (tk.v) {
          case '==': return left === right;
          case '!=': return left !== right;
          case '<': return Number(left) < Number(right);
          case '<=': return Number(left) <= Number(right);
          case '>': return Number(left) > Number(right);
          case '>=': return Number(left) >= Number(right);
        }
      }
      return left;
    };

    const parseAdd = (): unknown => {
      let left = parseMul();
      while (peek()?.t === 'op' && ['+', '-'].includes((peek() as { t: 'op'; v: string }).v)) {
        const op = (next() as { t: 'op'; v: string }).v;
        const right = parseMul();
        if (op === '+') {
          if (typeof left === 'string' || typeof right === 'string') {
            left = String(left) + String(right);
          } else {
            left = Number(left) + Number(right);
          }
        } else {
          left = Number(left) - Number(right);
        }
      }
      return left;
    };

    const parseMul = (): unknown => {
      let left = parseUnary();
      while (peek()?.t === 'op' && ['*', '/', '//', '%'].includes((peek() as { t: 'op'; v: string }).v)) {
        const op = (next() as { t: 'op'; v: string }).v;
        const right = parseUnary();
        if (op === '*') left = Number(left) * Number(right);
        else if (op === '/') left = Number(left) / (Number(right) || 1);
        else if (op === '//') left = Math.floor(Number(left) / (Number(right) || 1));
        else left = Number(left) % (Number(right) || 1);
      }
      return left;
    };

    const parseUnary = (): unknown => {
      if (peek()?.t === 'op' && (peek() as { t: 'op'; v: string }).v === '-') {
        next();
        return -Number(parseUnary());
      }
      return parsePrimary();
    };

    const parsePrimary = (): unknown => {
      const tk = peek();
      if (!tk) {
        throw new ParseError({
          line,
          kind: 'syntax',
          title: 'Ekspresi Belum Lengkap',
          message: `Ekspresi di baris ${line} terpotong atau kosong.`,
          suggestion: 'Periksa kembali tanda kurung dan operator di baris tersebut.',
        });
      }
      if (tk.t === 'num') {
        next();
        return tk.v;
      }
      if (tk.t === 'str') {
        next();
        return tk.v;
      }
      if (tk.t === 'lp') {
        next();
        const val = parseOr();
        if (peek()?.t !== 'rp') {
          throw new ParseError({
            line,
            kind: 'syntax',
            title: 'Kurang Kurung Tutup )',
            message: `Tanda "(" di baris ${line} belum punya pasangan ")".`,
            suggestion: 'Tambahkan tanda ")" untuk menutup ekspresi.',
          });
        }
        next();
        return val;
      }
      if (tk.t === 'id') {
        next();
        if (tk.v === 'True') return true;
        if (tk.v === 'False') return false;
        if (tk.v === 'None') return null;

        if (peek()?.t === 'lp') {
          next();
          const args: unknown[] = [];
          while (peek() && peek()?.t !== 'rp') {
            args.push(parseOr());
            if (peek()?.t === 'comma') next();
          }
          if (peek()?.t !== 'rp') {
            throw new ParseError({
              line,
              kind: 'syntax',
              title: 'Kurang Kurung Tutup )',
              message: `Pemanggilan "${tk.v}(" di baris ${line} lupa ditutup dengan ")".`,
              suggestion: `Tulis lengkap: ${tk.v}()`,
            });
          }
          next();
          return evalCall(tk.v, args, line);
        }

        if (tk.v in vars) return vars[tk.v];

        const hint = suggestTypo(tk.v);
        if (hint) {
          throw new ParseError({
            line,
            kind: 'syntax',
            title: `Lupa Tanda Kurung () atau Salah Eja?`,
            message: `Baris ${line} menulis "${tk.v}" tanpa tanda kurung atau belum didefinisikan sebagai variabel.`,
            suggestion: `Kalau itu perintah/sensor Familiar, tulis "${hint}()".`,
          });
        }
        throw new ParseError({
          line,
          kind: 'runtime',
          title: `Variabel "${tk.v}" Belum Ada`,
          message: `Familiar belum mengenal variabel "${tk.v}" di baris ${line}.`,
          suggestion: `Buat dulu di baris sebelumnya, contoh: ${tk.v} = 0`,
        });
      }
      throw new ParseError({
        line,
        kind: 'syntax',
        title: 'Ekspresi Tidak Valid',
        message: `Ada penulisan yang tidak dikenali di baris ${line}.`,
        suggestion: 'Cek kembali ejaan perintah atau tanda baca.',
      });
    };

    return parseOr();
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

  const execBlock = (stmts: Stmt[]) => {
    for (const stmt of stmts) {
      if (state.reachedPortal) return;
      currentLine = stmt.line;
      bumpOp(stmt.line);

      if (stmt.kind === 'pass') continue;
      if (stmt.kind === 'def') {
        functions[stmt.name] = stmt.body;
        continue;
      }
      if (stmt.kind === 'expr') {
        evalExpr(stmt.expr, stmt.line);
        continue;
      }
      if (stmt.kind === 'assign') {
        const val = evalExpr(stmt.expr, stmt.line);
        if (stmt.op === '=') {
          vars[stmt.name] = val as string | number | boolean;
        } else if (stmt.op === '+=') {
          vars[stmt.name] = Number(vars[stmt.name] ?? 0) + Number(val);
        } else {
          vars[stmt.name] = Number(vars[stmt.name] ?? 0) - Number(val);
        }
        continue;
      }
      if (stmt.kind === 'for') {
        const count = Math.max(0, Math.min(50, Number(evalExpr(stmt.countExpr, stmt.line))));
        for (let i = 0; i < count; i++) {
          if (state.reachedPortal) return;
          vars[stmt.varName] = i;
          execBlock(stmt.body);
        }
        continue;
      }
      if (stmt.kind === 'while') {
        while (Boolean(evalExpr(stmt.cond, stmt.line))) {
          if (state.reachedPortal) return;
          bumpOp(stmt.line);
          execBlock(stmt.body);
        }
        continue;
      }
      if (stmt.kind === 'if') {
        let matched = false;
        for (const br of stmt.branches) {
          if (Boolean(evalExpr(br.cond, br.line))) {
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

    // Friendly diagnostic why quest isn't cleared yet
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

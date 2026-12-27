import { describe, expect, it } from 'vitest';
import { MAIN_QUESTS } from '../data/quests';
import { compileBlocksToPython } from '../engine/blockCompiler';
import { executePythonQuest } from '../engine/pythonInterpreter';

const q1 = MAIN_QUESTS[0];
const q2 = MAIN_QUESTS[1];
const q3 = MAIN_QUESTS[2];
const q6 = MAIN_QUESTS[5];
const q7 = MAIN_QUESTS[6];

function run(code: string, grid = q1.grid) {
  return executePythonQuest(code, grid);
}

function lastLogs(code: string, grid = q1.grid): string[] {
  const res = run(code, grid);
  const last = res.steps[res.steps.length - 1];
  return last?.consoleLogs ?? [];
}

describe('Block Compiler & Python Interpreter', () => {
  it('compiles nested repeat and if_else blocks with accurate line mapping', () => {
    const { code, lineToBlockId } = compileBlocksToPython([
      {
        id: 'loop1',
        type: 'repeat',
        count: 3,
        children: [
          {
            id: 'if1',
            type: 'if_else',
            condition: 'ada_tembok()',
            children: [{ id: 'tr1', type: 'turn_right' }],
            elseChildren: [{ id: 'mv1', type: 'move' }],
          },
        ],
      },
    ]);

    expect(code).toContain('for i in range(3):');
    expect(code).toContain('if ada_tembok():');
    expect(code).toContain('else:');
    expect(lineToBlockId[1]).toBe('loop1');
    expect(lineToBlockId[3]).toBe('tr1');
    expect(lineToBlockId[5]).toBe('mv1');
  });

  it('verifies ALL 8 Chapter 1 quests are solvable with 3 stars via referenceCode', () => {
    for (const quest of MAIN_QUESTS) {
      const res = executePythonQuest(quest.referenceCode, quest.grid);
      expect(res.ok, `${quest.id} failed to run: ${res.error?.message}`).toBe(true);
      expect(res.victory, `${quest.id} did not reach victory: ${res.failureReason}`).toBe(true);
      expect(
        res.effectiveLines,
        `${quest.id} exceeded parLines (${res.effectiveLines} > ${quest.parLines})`
      ).toBeLessThanOrEqual(quest.parLines);
    }
  });

  it('verifies referenceBlocks compile and solve Q1-Q7 accurately', () => {
    for (const quest of MAIN_QUESTS) {
      if (!quest.referenceBlocks) continue;
      const compiled = compileBlocksToPython(quest.referenceBlocks);
      const res = executePythonQuest(compiled.code, quest.grid, compiled.lineToBlockId);
      expect(res.ok, `${quest.id} block code failed: ${res.error?.message}`).toBe(true);
      expect(res.victory, `${quest.id} block code did not win: ${res.failureReason}`).toBe(true);
    }
  });

  /* ---- Authentic Python Error Semantics ---- */

  it('returns friendly Indonesian error when colon is missing', () => {
    const res = run('for i in range(5)\n  maju()', q3.grid);
    expect(res.ok).toBe(false);
    expect(res.error?.title).toContain('Titik Dua');
  });

  it('catches indentation mismatch, unclosed string, unclosed paren, and trailing junk', () => {
    expect(run('maju()\n  maju()').error?.kind).toBe('indent');
    expect(run('cetak("halo)').error?.title).toContain('Kutip');
    expect(run('cetak(1 + 2').error?.title).toContain('Kurung Tutup');
    expect(run('x = 1 2').error?.kind).toBe('syntax');
    expect(run('else:\n  maju()').error?.kind).toBe('syntax');
  });

  it('returns friendly typo hint for unknown command and bare command without parens', () => {
    const typo = run('mjuu()');
    expect(typo.ok).toBe(false);
    expect(typo.error?.suggestion).toContain('maju()');

    const bare = run('maju');
    expect(bare.ok).toBe(false);
    expect(bare.error?.kind).toBe('syntax');
    expect(bare.error?.suggestion).toContain('maju()');
  });

  it('raises NameError on undefined variable read and on += / -= / *= before definition', () => {
    const readRes = run('cetak(belum_ada)');
    expect(readRes.ok).toBe(false);
    expect(readRes.error?.title).toContain('NameError');

    for (const op of ['+=', '-=', '*=']) {
      const augRes = run(`skor ${op} 1`);
      expect(augRes.ok, `expected NameError for ${op}`).toBe(false);
      expect(augRes.error?.title).toContain('NameError');
    }
  });

  it('raises friendly limit error on range(100) and range(51) instead of silent clamping', () => {
    const r100 = run('for i in range(100):\n  tunggu()');
    expect(r100.ok).toBe(false);
    expect(r100.error?.kind).toBe('limit');
    expect(r100.error?.message).toContain('100');

    const r51 = run('for i in range(51):\n  tunggu()');
    expect(r51.ok).toBe(false);
    expect(r51.error?.kind).toBe('limit');
    expect(r51.error?.message).toContain('51');
  });

  it('handles range(0), range(-5), range(start, stop), and negative step accurately', () => {
    expect(lastLogs('for i in range(0):\n  cetak(i)\ncetak("ok")')).toEqual(['ok']);
    expect(lastLogs('for i in range(-5):\n  cetak(i)\ncetak("ok")')).toEqual(['ok']);
    expect(lastLogs('xs = []\nfor i in range(1, 5):\n  xs.append(i)\ncetak(xs)')).toEqual(['[1, 2, 3, 4]']);
    expect(lastLogs('xs = []\nfor i in range(6, 0, -2):\n  xs.append(i)\ncetak(xs)')).toEqual(['[6, 4, 2]']);
  });

  it('rejects range() with step 0 or non-integer arguments', () => {
    expect(run('for i in range(0, 5, 0):\n  tunggu()').error?.title).toContain('ValueError');
    expect(run('for i in range("5"):\n  tunggu()').error?.title).toContain('TypeError');
    expect(run('for i in range(2.5):\n  tunggu()').error?.title).toContain('TypeError');
  });

  it('raises ZeroDivisionError for /, //, and % by zero', () => {
    for (const op of ['/', '//', '%']) {
      const res = run(`x = 10 ${op} 0`);
      expect(res.ok).toBe(false);
      expect(res.error?.title).toContain('ZeroDivisionError');
    }
    expect(lastLogs('cetak(7 // 2, -7 // 2, -1 % 5)')).toEqual(['3 -4 4']);
  });

  it('enforces strict + operator types and supports str() and list concat', () => {
    const bad = run('x = "skor: " + 5');
    expect(bad.ok).toBe(false);
    expect(bad.error?.title).toContain('TypeError');

    expect(lastLogs('cetak("skor: " + str(5))')).toEqual(['skor: 5']);
    expect(lastLogs('cetak([1, 2] + [3, 4])')).toEqual(['[1, 2, 3, 4]']);
    expect(lastLogs('cetak("ha" * 3, [0] * 3)')).toEqual(['hahaha [0, 0, 0]']);
  });

  it('does not coerce strings to numbers in == comparisons', () => {
    expect(lastLogs('cetak("1" == 1, 1 == 1.0, True == 1, None == False)')).toEqual([
      'False True True False',
    ]);
  });

  it('short-circuits and / or and supports chained comparisons', () => {
    expect(
      lastLogs('xs = []\nif len(xs) > 0 and xs[0] == 1:\n  cetak("ya")\nelse:\n  cetak("aman")')
    ).toEqual(['aman']);
    expect(lastLogs('cetak(0 or "default", "ada" or "cadangan")')).toEqual(['default ada']);
    expect(lastLogs('x = 5\ncetak(1 < x < 10, 1 < x < 4)')).toEqual(['True False']);
  });

  it('follows authentic Python truthiness and formatting in print / cetak', () => {
    expect(
      lastLogs(
        'cetak(bool([]), bool({}), bool(""), bool(0), bool(None), bool([0]), bool({"a": 1}))'
      )
    ).toEqual(['False False False False False True True']);
    expect(lastLogs('print(True, False, None, [1, "a"], {"k": 2})')).toEqual([
      "True False None [1, 'a'] {'k': 2}",
    ]);
  });

  /* ---- Lists & Dictionaries (Chapter 2 Foundation) ---- */

  it('supports list indexing, negative indexing, mutation, methods, in, and iteration', () => {
    const code = `
tas = ["api", "es"]
tas.append("petir")
tas[0] = "bara"
terakhir = tas.pop()
cetak(tas[-1], terakhir, len(tas), "bara" in tas, "api" not in tas)
gabung = ""
for item in tas:
  gabung += item + "-"
cetak(gabung)
`;
    expect(lastLogs(code)).toEqual([
      'es petir 2 True True',
      'bara-es-',
    ]);
  });

  it('raises IndexError when accessing out-of-range or empty list index', () => {
    expect(run('xs = [1, 2]\ncetak(xs[5])').error?.title).toContain('IndexError');
    expect(run('xs = []\nxs.pop()').error?.title).toContain('IndexError');
  });

  it('supports list insert, remove, count, reverse, and clear', () => {
    const code = `
a = [1, 3, 1]
a.insert(1, 2)
a.reverse()
cetak(a, a.count(1))
a.remove(2)
cetak(a)
a.clear()
cetak(a, len(a))
`;
    expect(lastLogs(code)).toEqual([
      '[1, 3, 2, 1] 2',
      '[1, 3, 1]',
      '[] 0',
    ]);
  });

  it('supports dict lookup, mutation, augmented assign, methods, in, and iteration', () => {
    const code = `
skor = {"kristal": 1, "emas": 10}
skor["kristal"] += 2
skor["slime"] = 5
cetak(skor["kristal"], skor.get("nada", 0), "emas" in skor, len(skor))
kunci = []
for k in skor:
  kunci.append(k)
cetak(kunci, skor.values())
`;
    expect(lastLogs(code)).toEqual([
      '3 0 True 3',
      "['kristal', 'emas', 'slime'] [3, 10, 5]",
    ]);
  });

  it('raises KeyError on missing dict key and TypeError on unhashable dict key', () => {
    expect(run('d = {"a": 1}\ncetak(d["b"])').error?.title).toContain('KeyError');
    expect(run('d = {"a": 1}\nd["b"] += 1').error?.title).toContain('KeyError');
    expect(run('d = {[1, 2]: "x"}').error?.title).toContain('TypeError');
  });

  /* ---- Parameterized Functions, Scope & Control Flow ---- */

  it('supports parameterized functions, return values, and local scope isolation', () => {
    const code = `
x = 99
def tambah(a, b):
  x = a + b
  return x
cetak(tambah(4, 6), x)
`;
    expect(lastLogs(code)).toEqual(['10 99']);
  });

  it('drives Familiar movement via parameterized def function', () => {
    const code = `
def langkah(n):
  for i in range(n):
    maju()
langkah(3)
belok_kiri()
langkah(2)
`;
    const res = run(code, q1.grid);
    expect(res.ok).toBe(true);
    expect(res.victory).toBe(true);
  });

  it('catches wrong arg count, recursion depth limit, and return outside def', () => {
    expect(run('def halo(a, b):\n  cetak(a)\nhalo(1)').error?.title).toContain('TypeError');
    expect(run('def rek():\n  rek()\nrek()').error?.title).toContain('RecursionError');
    expect(run('return 5').error?.title).toContain('return');
  });

  it('supports break and continue in loops and rejects them outside loops', () => {
    const code = `
hasil = []
for i in range(6):
  if i == 1:
    continue
  if i == 4:
    break
  hasil.append(i)
cetak(hasil)
`;
    expect(lastLogs(code)).toEqual(['[0, 2, 3]']);
    expect(run('break').error?.title).toContain('break/continue');
    expect(run('continue').error?.title).toContain('break/continue');
  });

  it('supports built-ins abs, min, max, sum, int, float, list, and string methods', () => {
    const code = `
cetak(abs(-7), min([4, 2, 9]), max(4, 9, 2), sum([1, 2, 3]))
cetak(int("42") + 1, float("1.5") * 2, list("ab"))
cetak("  Halo Rune  ".strip().lower(), "abc".upper())
`;
    expect(lastLogs(code)).toEqual([
      '7 2 9 6',
      "43 3 ['a', 'b']",
      'halo rune ABC',
    ]);
  });

  /* ---- Arena Safety & Mechanics ---- */

  it('stops infinite while loop cleanly', () => {
    const res = run('while True:\n  tunggu()');
    expect(res.ok).toBe(false);
    expect(res.error?.kind).toBe('limit');
  });

  it('catches wall bump, slime collision, and switch gate unlock accurately', () => {
    const bump = run('belok_kiri()\nbelok_kiri()\nmaju()');
    expect(bump.ok).toBe(false);
    expect(bump.error?.title).toContain('Menabrak');

    const slimeHit = run('for i in range(5):\n  maju()', q6.grid);
    expect(slimeHit.ok).toBe(false);
    expect(slimeHit.error?.title).toContain('Slime');

    const q7Blocked = run('while not di_portal():\n  maju()', q7.grid);
    expect(q7Blocked.ok).toBe(false);
    expect(q7Blocked.error?.title).toContain('Menabrak');

    const q2Missing = run('maju()\nmaju()\nmaju()\nbelok_kiri()\nmaju()\nbelok_kanan()\nmaju()', q2.grid);
    expect(q2Missing.ok).toBe(true);
    expect(q2Missing.victory).toBe(false);
    expect(q2Missing.failureReason).toContain('Kristal');
  });
});

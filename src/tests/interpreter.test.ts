import { describe, expect, it } from 'vitest';
import { MAIN_QUESTS } from '../data/quests';
import { compileBlocksToPython } from '../engine/blockCompiler';
import { executePythonQuest } from '../engine/pythonInterpreter';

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

  it('returns friendly Indonesian error when colon is missing', () => {
    const q = MAIN_QUESTS[2];
    const res = executePythonQuest('for i in range(5)\n  maju()', q.grid);
    expect(res.ok).toBe(false);
    expect(res.error?.title).toContain('Titik Dua');
  });

  it('returns friendly typo hint for unknown command', () => {
    const q = MAIN_QUESTS[0];
    const res = executePythonQuest('mjuu()', q.grid);
    expect(res.ok).toBe(false);
    expect(res.error?.suggestion).toContain('maju()');
  });

  it('stops infinite while loop cleanly', () => {
    const q = MAIN_QUESTS[0];
    const res = executePythonQuest('while True:\n  tunggu()', q.grid);
    expect(res.ok).toBe(false);
    expect(res.error?.kind).toBe('limit');
  });

  it('catches wall bump with friendly message', () => {
    const q = MAIN_QUESTS[0];
    const res = executePythonQuest('belok_kiri()\nbelok_kiri()\nmaju()', q.grid);
    expect(res.ok).toBe(false);
    expect(res.error?.title).toContain('Menabrak');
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
});

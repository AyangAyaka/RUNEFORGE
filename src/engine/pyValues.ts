/**
 * Runtime value types and Python-authentic formatting / equality helpers
 * for the RUNEFORGE safe local AST interpreter.
 */

export interface PyList {
  kind: 'list';
  items: PyValue[];
}

export interface PyDictEntry {
  key: PyValue;
  value: PyValue;
}

export interface PyDict {
  kind: 'dict';
  entries: PyDictEntry[];
}

export type PyValue = number | string | boolean | null | PyList | PyDict;

export type EnvFrame = Record<string, PyValue>;

export function makePyList(items: PyValue[] = []): PyList {
  return { kind: 'list', items };
}

export function makePyDict(entries: PyDictEntry[] = []): PyDict {
  return { kind: 'dict', entries };
}

export function isPyList(v: PyValue): v is PyList {
  return typeof v === 'object' && v !== null && v.kind === 'list';
}

export function isPyDict(v: PyValue): v is PyDict {
  return typeof v === 'object' && v !== null && v.kind === 'dict';
}

export function isHashable(v: PyValue): boolean {
  return v === null || typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string';
}

export function pyTypeName(v: PyValue): string {
  if (v === null) return 'NoneType';
  if (typeof v === 'boolean') return 'bool';
  if (typeof v === 'number') return Number.isInteger(v) ? 'int' : 'float';
  if (typeof v === 'string') return 'str';
  return v.kind;
}

export function pyTruthy(v: PyValue): boolean {
  if (v === null) return false;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.length > 0;
  if (v.kind === 'list') return v.items.length > 0;
  return v.entries.length > 0;
}

export function pyRepr(v: PyValue, seen = new WeakSet<object>()): string {
  if (v === null) return 'None';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'number') return Object.is(v, -0) ? '0' : String(v);
  if (typeof v === 'string') {
    const escaped = v
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/\n/g, '\\n')
      .replace(/\t/g, '\\t');
    return `'${escaped}'`;
  }
  if (seen.has(v)) {
    return v.kind === 'list' ? '[...]' : '{...}';
  }
  seen.add(v);
  let out: string;
  if (v.kind === 'list') {
    out = `[${v.items.map((item) => pyRepr(item, seen)).join(', ')}]`;
  } else {
    out = `{${v.entries
      .map((entry) => `${pyRepr(entry.key, seen)}: ${pyRepr(entry.value, seen)}`)
      .join(', ')}}`;
  }
  seen.delete(v);
  return out;
}

export function pyStr(v: PyValue): string {
  if (typeof v === 'string') return v;
  return pyRepr(v);
}

/** Strict Python equality: no string-number coercion, deep comparison for lists & dicts. */
export function pyEquals(a: PyValue, b: PyValue, depth = 0): boolean {
  if (depth > 32) return false;
  if (a === null || b === null) return a === b;
  if (typeof a === 'string' || typeof b === 'string') {
    return typeof a === 'string' && typeof b === 'string' && a === b;
  }
  if (
    (typeof a === 'number' || typeof a === 'boolean') &&
    (typeof b === 'number' || typeof b === 'boolean')
  ) {
    return Number(a) === Number(b);
  }
  if (isPyList(a) && isPyList(b)) {
    if (a.items.length !== b.items.length) return false;
    for (let i = 0; i < a.items.length; i++) {
      if (!pyEquals(a.items[i], b.items[i], depth + 1)) return false;
    }
    return true;
  }
  if (isPyDict(a) && isPyDict(b)) {
    if (a.entries.length !== b.entries.length) return false;
    for (const entry of a.entries) {
      const idx = pyDictGetIndex(b, entry.key);
      if (idx === -1) return false;
      if (!pyEquals(entry.value, b.entries[idx].value, depth + 1)) return false;
    }
    return true;
  }
  return false;
}

export function pyDictGetIndex(dict: PyDict, key: PyValue): number {
  for (let i = 0; i < dict.entries.length; i++) {
    if (pyEquals(dict.entries[i].key, key)) return i;
  }
  return -1;
}

export function pyFormatInspector(v: PyValue): string | number | boolean {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') return v;
  if (v === null) return 'None';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  return pyRepr(v);
}

export function snapshotEnv(
  globalFrame: EnvFrame,
  localFrame?: EnvFrame
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(globalFrame)) {
    out[k] = pyFormatInspector(v);
  }
  if (localFrame && localFrame !== globalFrame) {
    for (const [k, v] of Object.entries(localFrame)) {
      out[k] = pyFormatInspector(v);
    }
  }
  return out;
}

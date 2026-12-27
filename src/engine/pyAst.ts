/**
 * Statement & Expression AST Parser for the RUNEFORGE Python subset.
 * Pure local parser (zero eval / Function) with friendly Bahasa Indonesia errors.
 */

import { FriendlyCodeError } from '../types/game';

export class ParseError extends Error {
  constructor(public info: FriendlyCodeError) {
    super(info.message);
  }
}

export type CompareOp = '==' | '!=' | '<' | '<=' | '>' | '>=' | 'in' | 'not in';
export type AddMulOp = '+' | '-' | '*' | '/' | '//' | '%';
export type AssignOp = '=' | '+=' | '-=' | '*=';

export type ExprNode =
  | { kind: 'num'; value: number; line: number }
  | { kind: 'str'; value: string; line: number }
  | { kind: 'bool'; value: boolean; line: number }
  | { kind: 'none'; line: number }
  | { kind: 'ident'; name: string; line: number }
  | { kind: 'list'; elements: ExprNode[]; line: number }
  | { kind: 'dict'; entries: { key: ExprNode; value: ExprNode }[]; line: number }
  | { kind: 'unary'; op: '+' | '-' | 'not'; operand: ExprNode; line: number }
  | { kind: 'binary'; op: AddMulOp | 'and' | 'or'; left: ExprNode; right: ExprNode; line: number }
  | { kind: 'compare'; left: ExprNode; ops: CompareOp[]; comparators: ExprNode[]; line: number }
  | { kind: 'call'; callee: ExprNode; args: ExprNode[]; line: number }
  | { kind: 'index'; target: ExprNode; index: ExprNode; line: number }
  | { kind: 'attr'; target: ExprNode; attr: string; line: number };

export type AssignTarget =
  | { kind: 'ident'; name: string }
  | { kind: 'index'; target: ExprNode; index: ExprNode };

export type StmtNode =
  | { kind: 'expr'; line: number; expr: ExprNode }
  | { kind: 'assign'; line: number; target: AssignTarget; op: AssignOp; value: ExprNode }
  | { kind: 'pass'; line: number }
  | { kind: 'break'; line: number }
  | { kind: 'continue'; line: number }
  | { kind: 'return'; line: number; value: ExprNode | null }
  | { kind: 'for'; line: number; varName: string; iterable: ExprNode; body: StmtNode[] }
  | { kind: 'while'; line: number; cond: ExprNode; body: StmtNode[] }
  | {
      kind: 'if';
      line: number;
      branches: { line: number; cond: ExprNode; body: StmtNode[] }[];
      elseBody: StmtNode[];
    }
  | { kind: 'def'; line: number; name: string; params: string[]; body: StmtNode[] };

export interface ParsedProgram {
  stmts: StmtNode[];
  usedLoop: boolean;
  usedCondition: boolean;
  usedFunction: boolean;
}

interface SourceLine {
  lineNo: number;
  indent: number;
  text: string;
}

export function stripInlineComment(raw: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\\' && (inSingle || inDouble)) {
      i++;
      continue;
    }
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble) {
      return raw.slice(0, i);
    }
  }
  return raw;
}

export function countEffectiveLines(code: string): number {
  return code
    .split(/\r?\n/)
    .map((l) => stripInlineComment(l).trim())
    .filter((l) => l.length > 0 && l !== 'pass').length;
}

/* ===========================
   Expression Tokenizer & Recursive-Descent Parser
   =========================== */

type Tok =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'id'; v: string }
  | { t: 'op'; v: string }
  | { t: 'lp' }
  | { t: 'rp' }
  | { t: 'lb' }
  | { t: 'rb' }
  | { t: 'lc' }
  | { t: 'rc' }
  | { t: 'comma' }
  | { t: 'colon' }
  | { t: 'dot' };

export function tokenizeExpr(expr: string, line: number): Tok[] {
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
    if (ch === '[') {
      tokens.push({ t: 'lb' });
      i++;
      continue;
    }
    if (ch === ']') {
      tokens.push({ t: 'rb' });
      i++;
      continue;
    }
    if (ch === '{') {
      tokens.push({ t: 'lc' });
      i++;
      continue;
    }
    if (ch === '}') {
      tokens.push({ t: 'rc' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ t: 'comma' });
      i++;
      continue;
    }
    if (ch === ':') {
      tokens.push({ t: 'colon' });
      i++;
      continue;
    }
    if (ch === '.') {
      tokens.push({ t: 'dot' });
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const q = ch;
      let str = '';
      i++;
      while (i < expr.length && expr[i] !== q) {
        if (expr[i] === '\\' && i + 1 < expr.length) {
          const esc = expr[i + 1];
          if (esc === 'n') str += '\n';
          else if (esc === 't') str += '\t';
          else if (esc === 'r') str += '\r';
          else if (esc === '\\') str += '\\';
          else if (esc === '"') str += '"';
          else if (esc === "'") str += "'";
          else str += `\\${esc}`;
          i += 2;
        } else {
          str += expr[i++];
        }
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
      let dotCount = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') {
          dotCount++;
          if (dotCount > 1) {
            throw new ParseError({
              line,
              kind: 'syntax',
              title: 'Format Angka Tidak Valid',
              message: `Angka di baris ${line} memiliki lebih dari satu titik desimal.`,
              suggestion: 'Contoh angka desimal yang benar: 3.14',
            });
          }
        }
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

function tokenLabel(tk: Tok): string {
  switch (tk.t) {
    case 'num':
      return String(tk.v);
    case 'str':
      return `"${tk.v}"`;
    case 'id':
    case 'op':
      return tk.v;
    case 'lp':
      return '(';
    case 'rp':
      return ')';
    case 'lb':
      return '[';
    case 'rb':
      return ']';
    case 'lc':
      return '{';
    case 'rc':
      return '}';
    case 'comma':
      return ',';
    case 'colon':
      return ':';
    case 'dot':
      return '.';
  }
}

export function parseExpression(raw: string, line: number): ExprNode {
  const tokens = tokenizeExpr(raw, line);
  let p = 0;

  const peek = (offset = 0): Tok | undefined => tokens[p + offset];
  const consume = (): Tok => tokens[p++];

  const parseOr = (): ExprNode => {
    let left = parseAnd();
    while (peek()?.t === 'id' && (peek() as { t: 'id'; v: string }).v === 'or') {
      consume();
      const right = parseAnd();
      left = { kind: 'binary', op: 'or', left, right, line };
    }
    return left;
  };

  const parseAnd = (): ExprNode => {
    let left = parseNot();
    while (peek()?.t === 'id' && (peek() as { t: 'id'; v: string }).v === 'and') {
      consume();
      const right = parseNot();
      left = { kind: 'binary', op: 'and', left, right, line };
    }
    return left;
  };

  const parseNot = (): ExprNode => {
    if (peek()?.t === 'id' && (peek() as { t: 'id'; v: string }).v === 'not') {
      consume();
      return { kind: 'unary', op: 'not', operand: parseNot(), line };
    }
    return parseCompare();
  };

  const peekCompareOp = (): { op: CompareOp; width: number } | null => {
    const tk = peek();
    if (!tk) return null;
    if (tk.t === 'op' && ['==', '!=', '<', '<=', '>', '>='].includes(tk.v)) {
      return { op: tk.v as CompareOp, width: 1 };
    }
    if (tk.t === 'id' && tk.v === 'in') {
      return { op: 'in', width: 1 };
    }
    if (tk.t === 'id' && tk.v === 'not') {
      const nextTk = peek(1);
      if (nextTk?.t === 'id' && nextTk.v === 'in') {
        return { op: 'not in', width: 2 };
      }
    }
    return null;
  };

  const parseCompare = (): ExprNode => {
    const left = parseAdd();
    const ops: CompareOp[] = [];
    const comparators: ExprNode[] = [];
    let cmp = peekCompareOp();
    while (cmp) {
      for (let k = 0; k < cmp.width; k++) consume();
      ops.push(cmp.op);
      comparators.push(parseAdd());
      cmp = peekCompareOp();
    }
    if (ops.length === 0) return left;
    return { kind: 'compare', left, ops, comparators, line };
  };

  const parseAdd = (): ExprNode => {
    let left = parseMul();
    while (peek()?.t === 'op' && ['+', '-'].includes((peek() as { t: 'op'; v: string }).v)) {
      const op = (consume() as { t: 'op'; v: '+' | '-' }).v;
      const right = parseMul();
      left = { kind: 'binary', op, left, right, line };
    }
    return left;
  };

  const parseMul = (): ExprNode => {
    let left = parseUnary();
    while (
      peek()?.t === 'op' &&
      ['*', '/', '//', '%'].includes((peek() as { t: 'op'; v: string }).v)
    ) {
      const op = (consume() as { t: 'op'; v: '*' | '/' | '//' | '%' }).v;
      const right = parseUnary();
      left = { kind: 'binary', op, left, right, line };
    }
    return left;
  };

  const parseUnary = (): ExprNode => {
    const tk = peek();
    if (tk?.t === 'op' && (tk.v === '-' || tk.v === '+')) {
      consume();
      return { kind: 'unary', op: tk.v, operand: parseUnary(), line };
    }
    return parsePostfix();
  };

  const parsePostfix = (): ExprNode => {
    let node = parsePrimary();
    while (true) {
      const tk = peek();
      if (!tk) break;
      if (tk.t === 'lp') {
        consume();
        const args: ExprNode[] = [];
        while (peek() && peek()?.t !== 'rp') {
          args.push(parseOr());
          if (peek()?.t === 'comma') {
            consume();
          } else if (peek()?.t !== 'rp') {
            break;
          }
        }
        if (peek()?.t !== 'rp') {
          const hintName = node.kind === 'ident' ? `${node.name}()` : 'fungsi(...)';
          throw new ParseError({
            line,
            kind: 'syntax',
            title: 'Kurang Kurung Tutup )',
            message: `Pemanggilan fungsi di baris ${line} lupa ditutup dengan ")".`,
            suggestion: `Tulis lengkap dengan kurung tutup, contoh: ${hintName}`,
          });
        }
        consume();
        node = { kind: 'call', callee: node, args, line };
        continue;
      }
      if (tk.t === 'lb') {
        consume();
        if (peek()?.t === 'rb') {
          throw new ParseError({
            line,
            kind: 'syntax',
            title: 'Indeks Kosong',
            message: `Kurung siku [] di baris ${line} belum berisi indeks atau kunci.`,
            suggestion: 'Contoh yang benar: data[0] atau tas["kristal"]',
          });
        }
        const index = parseOr();
        if (peek()?.t !== 'rb') {
          throw new ParseError({
            line,
            kind: 'syntax',
            title: 'Kurang Kurung Siku Tutup ]',
            message: `Tanda "[" di baris ${line} belum punya pasangan "]".`,
            suggestion: 'Tambahkan tanda "]" untuk menutup akses list/dict.',
          });
        }
        consume();
        node = { kind: 'index', target: node, index, line };
        continue;
      }
      if (tk.t === 'dot') {
        consume();
        const attrTk = peek();
        if (attrTk?.t !== 'id') {
          throw new ParseError({
            line,
            kind: 'syntax',
            title: 'Nama Metode Tidak Valid',
            message: `Setelah tanda titik (.) di baris ${line} harus berupa nama metode.`,
            suggestion: 'Contoh yang benar: daftar.append(1)',
          });
        }
        consume();
        node = { kind: 'attr', target: node, attr: attrTk.v, line };
        continue;
      }
      break;
    }
    return node;
  };

  const parsePrimary = (): ExprNode => {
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
      consume();
      return { kind: 'num', value: tk.v, line };
    }
    if (tk.t === 'str') {
      consume();
      return { kind: 'str', value: tk.v, line };
    }
    if (tk.t === 'lp') {
      consume();
      const inner = parseOr();
      if (peek()?.t !== 'rp') {
        throw new ParseError({
          line,
          kind: 'syntax',
          title: 'Kurang Kurung Tutup )',
          message: `Tanda "(" di baris ${line} belum punya pasangan ")".`,
          suggestion: 'Tambahkan tanda ")" untuk menutup ekspresi.',
        });
      }
      consume();
      return inner;
    }
    if (tk.t === 'lb') {
      consume();
      const elements: ExprNode[] = [];
      while (peek() && peek()?.t !== 'rb') {
        elements.push(parseOr());
        if (peek()?.t === 'comma') {
          consume();
        } else if (peek()?.t !== 'rb') {
          break;
        }
      }
      if (peek()?.t !== 'rb') {
        throw new ParseError({
          line,
          kind: 'syntax',
          title: 'Kurang Kurung Siku Tutup ]',
          message: `List di baris ${line} belum ditutup dengan "]".`,
          suggestion: 'Contoh list yang benar: [1, 2, 3]',
        });
      }
      consume();
      return { kind: 'list', elements, line };
    }
    if (tk.t === 'lc') {
      consume();
      const entries: { key: ExprNode; value: ExprNode }[] = [];
      while (peek() && peek()?.t !== 'rc') {
        const key = parseOr();
        if (peek()?.t !== 'colon') {
          throw new ParseError({
            line,
            kind: 'syntax',
            title: 'Kurang Titik Dua (:) di Dict',
            message: `Pasangan kunci dan nilai di dalam dictionary baris ${line} harus dipisahkan ":".`,
            suggestion: 'Contoh dict yang benar: {"nama": "Ignis", "hp": 3}',
          });
        }
        consume();
        const value = parseOr();
        entries.push({ key, value });
        if (peek()?.t === 'comma') {
          consume();
        } else if (peek()?.t !== 'rc') {
          break;
        }
      }
      if (peek()?.t !== 'rc') {
        throw new ParseError({
          line,
          kind: 'syntax',
          title: 'Kurang Kurung Kurawal Tutup }',
          message: `Dictionary di baris ${line} belum ditutup dengan "}".`,
          suggestion: 'Contoh dict yang benar: {"kristal": 3}',
        });
      }
      consume();
      return { kind: 'dict', entries, line };
    }
    if (tk.t === 'id') {
      consume();
      if (tk.v === 'True') return { kind: 'bool', value: true, line };
      if (tk.v === 'False') return { kind: 'bool', value: false, line };
      if (tk.v === 'None') return { kind: 'none', line };
      return { kind: 'ident', name: tk.v, line };
    }
    throw new ParseError({
      line,
      kind: 'syntax',
      title: 'Ekspresi Tidak Valid',
      message: `Ada penulisan "${tokenLabel(tk)}" yang tidak dikenali di baris ${line}.`,
      suggestion: 'Cek kembali ejaan perintah atau tanda baca.',
    });
  };

  const result = parseOr();
  if (p < tokens.length) {
    const leftover = tokens[p];
    throw new ParseError({
      line,
      kind: 'syntax',
      title: 'Sintaks Tidak Terduga',
      message: `Terdapat "${tokenLabel(leftover)}" yang tidak terduga di baris ${line}.`,
      suggestion: 'Periksa kembali apakah ada tanda kurung, koma, atau operator yang kurang/berlebih.',
    });
  }
  return result;
}

/* ===========================
   Top-Level Assignment Splitter
   =========================== */

function splitTopLevelAssignment(
  txt: string
): { lhs: string; op: AssignOp; rhs: string } | null {
  let paren = 0;
  let bracket = 0;
  let brace = 0;
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (ch === '\\' && (inSingle || inDouble)) {
      i++;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }
    if (inSingle || inDouble) continue;

    if (ch === '(') paren++;
    else if (ch === ')') paren = Math.max(0, paren - 1);
    else if (ch === '[') bracket++;
    else if (ch === ']') bracket = Math.max(0, bracket - 1);
    else if (ch === '{') brace++;
    else if (ch === '}') brace = Math.max(0, brace - 1);

    if (paren !== 0 || bracket !== 0 || brace !== 0) continue;

    const two = txt.slice(i, i + 2);
    if (two === '==' || two === '!=' || two === '<=' || two === '>=') {
      i++;
      continue;
    }
    if (two === '+=' || two === '-=' || two === '*=') {
      return {
        lhs: txt.slice(0, i).trim(),
        op: two as AssignOp,
        rhs: txt.slice(i + 2).trim(),
      };
    }
    if (ch === '=') {
      return {
        lhs: txt.slice(0, i).trim(),
        op: '=',
        rhs: txt.slice(i + 1).trim(),
      };
    }
  }
  return null;
}

/* ===========================
   Statement Block Parser
   =========================== */

export function parseProgram(code: string): ParsedProgram {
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

  const parseBlock = (expectedIndent: number): StmtNode[] => {
    const body: StmtNode[] = [];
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

      // elif/else belong to an enclosing `if`
      if (/^(elif\b|else\b)/.test(txt)) {
        break;
      }

      if (txt === 'pass') {
        body.push({ kind: 'pass', line: cur.lineNo });
        idx++;
        continue;
      }

      if (txt === 'break') {
        body.push({ kind: 'break', line: cur.lineNo });
        idx++;
        continue;
      }

      if (txt === 'continue') {
        body.push({ kind: 'continue', line: cur.lineNo });
        idx++;
        continue;
      }

      if (txt === 'return' || txt.startsWith('return ')) {
        const valRaw = txt === 'return' ? '' : txt.slice(6).trim();
        body.push({
          kind: 'return',
          line: cur.lineNo,
          value: valRaw ? parseExpression(valRaw, cur.lineNo) : null,
        });
        idx++;
        continue;
      }

      // def func(p1, p2):
      if (txt.startsWith('def ')) {
        if (!txt.endsWith(':')) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Kurang Titik Dua (:)',
            message: `Baris fungsi "${txt}" belum diakhiri tanda titik dua (:).`,
            suggestion: 'Tambahkan ":" di akhir baris, contoh: def bereskan():',
          });
        }
        const m = txt.match(/^def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)\s*:$/);
        if (!m) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Format Fungsi Belum Tepat',
            message: `Penulisan fungsi di baris ${cur.lineNo} belum valid.`,
            suggestion: 'Gunakan format: def nama_fungsi(): atau def langkah(jumlah):',
          });
        }
        const rawParams = m[2].trim();
        const params: string[] = [];
        if (rawParams.length > 0) {
          for (const part of rawParams.split(',')) {
            const pName = part.trim();
            if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(pName)) {
              throw new ParseError({
                line: cur.lineNo,
                kind: 'syntax',
                title: 'Nama Parameter Tidak Valid',
                message: `Parameter "${pName}" pada fungsi "${m[1]}" di baris ${cur.lineNo} tidak valid.`,
                suggestion: 'Gunakan huruf, angka, atau garis bawah (_) tanpa spasi.',
              });
            }
            if (params.includes(pName)) {
              throw new ParseError({
                line: cur.lineNo,
                kind: 'syntax',
                title: 'Parameter Ganda',
                message: `Parameter "${pName}" ditulis lebih dari sekali di baris ${cur.lineNo}.`,
                suggestion: 'Beri nama berbeda untuk setiap parameter fungsi.',
              });
            }
            params.push(pName);
          }
        }
        usedFunction = true;
        idx++;
        const fnBody = parseIndentedChild(cur.lineNo, expectedIndent, 'def');
        body.push({ kind: 'def', line: cur.lineNo, name: m[1], params, body: fnBody });
        continue;
      }

      // for x in iterable:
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
        const m = txt.match(/^for\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+in\s+(.+)\s*:$/);
        if (!m) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Format Loop for Belum Tepat',
            message: `Baris ${cur.lineNo} belum mengikuti format "for variabel in koleksi:".`,
            suggestion: 'Contoh yang benar: for i in range(4): atau for item in daftar:',
          });
        }
        const iterable = parseExpression(m[2].trim(), cur.lineNo);
        usedLoop = true;
        idx++;
        const loopBody = parseIndentedChild(cur.lineNo, expectedIndent, 'for');
        body.push({
          kind: 'for',
          line: cur.lineNo,
          varName: m[1],
          iterable,
          body: loopBody,
        });
        continue;
      }

      // while cond:
      if (txt.startsWith('while ') || txt.startsWith('while(')) {
        if (!txt.endsWith(':')) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Kurang Titik Dua (:)',
            message: `Perulangan "while" di baris ${cur.lineNo} harus diakhiri titik dua (:).`,
            suggestion: 'Contoh yang benar: while not di_portal():',
          });
        }
        const condRaw = txt.slice(5, -1).trim();
        if (!condRaw) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Kondisi while Kosong',
            message: `Baris ${cur.lineNo} membutuhkan kondisi setelah kata "while".`,
            suggestion: 'Contoh: while not di_portal():',
          });
        }
        const cond = parseExpression(condRaw, cur.lineNo);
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
        const condRaw = txt.slice(2, -1).trim();
        const cond = parseExpression(condRaw, cur.lineNo);
        usedCondition = true;
        idx++;
        const branches: { line: number; cond: ExprNode; body: StmtNode[] }[] = [
          { line: cur.lineNo, cond, body: parseIndentedChild(cur.lineNo, expectedIndent, 'if') },
        ];
        let elseBody: StmtNode[] = [];

        while (idx < lines.length && lines[idx].indent === expectedIndent) {
          const next = lines[idx];
          if (next.text.startsWith('elif ') || next.text.startsWith('elif(')) {
            if (!next.text.endsWith(':')) {
              throw new ParseError({
                line: next.lineNo,
                kind: 'syntax',
                title: 'Kurang Titik Dua (:)',
                message: `Baris "elif" (${next.lineNo}) harus diakhiri titik dua (:).`,
                suggestion: 'Contoh yang benar: elif ada_musuh():',
              });
            }
            const eCond = parseExpression(next.text.slice(4, -1).trim(), next.lineNo);
            idx++;
            branches.push({
              line: next.lineNo,
              cond: eCond,
              body: parseIndentedChild(next.lineNo, expectedIndent, 'elif'),
            });
          } else if (/^else\b/.test(next.text)) {
            if (!/^else\s*:$/.test(next.text)) {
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

      // Assignment (=, +=, -=, *=) including subscript assignment target[idx] = expr
      const assign = splitTopLevelAssignment(txt);
      if (assign) {
        if (!assign.lhs || !assign.rhs) {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Penugasan Variabel Belum Lengkap',
            message: `Baris ${cur.lineNo} ("${txt}") belum lengkap di sisi kiri atau kanan "${assign.op}".`,
            suggestion: 'Contoh yang benar: hitung = 0',
          });
        }
        const lhsNode = parseExpression(assign.lhs, cur.lineNo);
        let target: AssignTarget;
        if (lhsNode.kind === 'ident') {
          if (['True', 'False', 'None'].includes(lhsNode.name)) {
            throw new ParseError({
              line: cur.lineNo,
              kind: 'syntax',
              title: 'Tidak Bisa Mengubah Kata Kunci',
              message: `"${lhsNode.name}" di baris ${cur.lineNo} adalah nilai bawaan Python.`,
              suggestion: 'Gunakan nama variabel lain, misalnya: status = True',
            });
          }
          target = { kind: 'ident', name: lhsNode.name };
        } else if (lhsNode.kind === 'index') {
          target = { kind: 'index', target: lhsNode.target, index: lhsNode.index };
        } else {
          throw new ParseError({
            line: cur.lineNo,
            kind: 'syntax',
            title: 'Target Penugasan Tidak Valid',
            message: `Sisi kiri "${assign.op}" di baris ${cur.lineNo} tidak bisa diberi nilai.`,
            suggestion: 'Contoh yang benar: skor = 10 atau tas[0] = "kristal"',
          });
        }
        const value = parseExpression(assign.rhs, cur.lineNo);
        body.push({ kind: 'assign', line: cur.lineNo, target, op: assign.op, value });
        idx++;
        continue;
      }

      // Expression statement
      body.push({ kind: 'expr', line: cur.lineNo, expr: parseExpression(txt, cur.lineNo) });
      idx++;
    }
    return body;
  };

  const parseIndentedChild = (
    parentLine: number,
    parentIndent: number,
    keyword: string
  ): StmtNode[] => {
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

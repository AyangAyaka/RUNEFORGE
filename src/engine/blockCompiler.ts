import { RuneBlock } from '../types/game';

export interface CompiledBlocks {
  code: string;
  lineToBlockId: Record<number, string>;
}

export function compileBlocksToPython(blocks: RuneBlock[]): CompiledBlocks {
  const lines: string[] = [];
  const lineToBlockId: Record<number, string> = {};

  const pushLine = (text: string, blockId: string) => {
    lines.push(text);
    lineToBlockId[lines.length] = blockId;
  };

  const emit = (list: RuneBlock[], indent: number) => {
    const pad = '  '.repeat(indent);
    for (const block of list) {
      switch (block.type) {
        case 'move':
          pushLine(`${pad}maju()`, block.id);
          break;
        case 'turn_left':
          pushLine(`${pad}belok_kiri()`, block.id);
          break;
        case 'turn_right':
          pushLine(`${pad}belok_kanan()`, block.id);
          break;
        case 'collect':
          pushLine(`${pad}ambil()`, block.id);
          break;
        case 'attack':
          pushLine(`${pad}serang()`, block.id);
          break;
        case 'activate':
          pushLine(`${pad}aktifkan()`, block.id);
          break;
        case 'wait':
          pushLine(`${pad}tunggu()`, block.id);
          break;
        case 'set_var': {
          const name = (block.varName || 'hitung').replace(/[^a-zA-Z0-9_]/g, '') || 'hitung';
          const val = (block.value ?? '0').trim() || '0';
          pushLine(`${pad}${name} = ${val}`, block.id);
          break;
        }
        case 'inc_var': {
          const name = (block.varName || 'hitung').replace(/[^a-zA-Z0-9_]/g, '') || 'hitung';
          const val = (block.value ?? '1').trim() || '1';
          pushLine(`${pad}${name} += ${val}`, block.id);
          break;
        }
        case 'print': {
          const val = (block.value ?? '"Halo!"').trim() || '"Halo!"';
          pushLine(`${pad}cetak(${val})`, block.id);
          break;
        }
        case 'repeat': {
          const count = Math.max(1, Math.min(20, Number(block.count ?? 2) || 2));
          pushLine(`${pad}for i in range(${count}):`, block.id);
          if (block.children && block.children.length > 0) {
            emit(block.children, indent + 1);
          } else {
            pushLine(`${pad}  pass`, block.id);
          }
          break;
        }
        case 'while': {
          const cond = block.condition || 'not di_portal()';
          pushLine(`${pad}while ${cond}:`, block.id);
          if (block.children && block.children.length > 0) {
            emit(block.children, indent + 1);
          } else {
            pushLine(`${pad}  pass`, block.id);
          }
          break;
        }
        case 'if': {
          const cond = block.condition || 'ada_kristal()';
          pushLine(`${pad}if ${cond}:`, block.id);
          if (block.children && block.children.length > 0) {
            emit(block.children, indent + 1);
          } else {
            pushLine(`${pad}  pass`, block.id);
          }
          break;
        }
        case 'if_else': {
          const cond = block.condition || 'ada_tembok()';
          pushLine(`${pad}if ${cond}:`, block.id);
          if (block.children && block.children.length > 0) {
            emit(block.children, indent + 1);
          } else {
            pushLine(`${pad}  pass`, block.id);
          }
          pushLine(`${pad}else:`, block.id);
          if (block.elseChildren && block.elseChildren.length > 0) {
            emit(block.elseChildren, indent + 1);
          } else {
            pushLine(`${pad}  pass`, block.id);
          }
          break;
        }
      }
    }
  };

  emit(blocks, 0);
  return {
    code: lines.join('\n'),
    lineToBlockId,
  };
}

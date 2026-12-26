import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CornerDownRight,
  Plus,
  Trash2,
} from 'lucide-react';
import { BlockType, ConditionExpr, RuneBlock } from '../types/game';

interface RuneBlockEditorProps {
  blocks: RuneBlock[];
  allowedBlocks: BlockType[];
  activeBlockId?: string;
  onChange: (next: RuneBlock[]) => void;
}

const CONDITION_OPTIONS: { value: ConditionExpr; label: string }[] = [
  { value: 'not di_portal()', label: 'belum di portal' },
  { value: 'ada_kristal()', label: 'ada kristal' },
  { value: 'ada_tembok()', label: 'ada tembok di depan' },
  { value: 'not ada_tembok()', label: 'jalan depan bebas' },
  { value: 'ada_musuh()', label: 'ada slime di depan' },
  { value: 'ada_saklar()', label: 'ada saklar' },
  { value: 'ada_jebakan()', label: 'ada jebakan' },
  { value: 'di_portal()', label: 'sudah di portal' },
];

const BLOCK_META: Record<
  BlockType,
  { label: string; color: string; bg: string; border: string; category: string; isContainer?: boolean }
> = {
  move: { label: 'Maju', color: '#9ec0d1', bg: '#1c242e', border: '#557687', category: 'Gerak' },
  turn_left: { label: 'Belok Kiri', color: '#9eb4cc', bg: '#1b222e', border: '#526b87', category: 'Gerak' },
  turn_right: { label: 'Belok Kanan', color: '#9eb4cc', bg: '#1b222e', border: '#526b87', category: 'Gerak' },
  collect: { label: 'Ambil Kristal', color: '#97c2a0', bg: '#1b2921', border: '#4f7859', category: 'Aksi' },
  attack: { label: 'Serang Slime', color: '#d49494', bg: '#2e1b1d', border: '#854545', category: 'Aksi' },
  activate: { label: 'Aktifkan Saklar', color: '#dec07c', bg: '#2b2416', border: '#8f743b', category: 'Aksi' },
  wait: { label: 'Tunggu', color: '#b8b5ab', bg: '#23252e', border: '#64687a', category: 'Aksi' },
  repeat: { label: 'Ulangi N× (for)', color: '#bfa6d6', bg: '#241c2e', border: '#6f5687', category: 'Kontrol', isContainer: true },
  while: { label: 'Selama (while)', color: '#b6a4d4', bg: '#211a2b', border: '#665485', category: 'Kontrol', isContainer: true },
  if: { label: 'Jika (if)', color: '#d6a478', bg: '#2e2118', border: '#8c5e3a', category: 'Kontrol', isContainer: true },
  if_else: { label: 'Jika / Selain (if/else)', color: '#d6a478', bg: '#2e2118', border: '#8c5e3a', category: 'Kontrol', isContainer: true },
  set_var: { label: 'Set Variabel', color: '#8ebbc7', bg: '#19272b', border: '#4c7480', category: 'Data' },
  inc_var: { label: 'Tambah Variabel', color: '#8ebbc7', bg: '#19272b', border: '#4c7480', category: 'Data' },
  print: { label: 'Cetak Konsol', color: '#cf9fb3', bg: '#2b1e26', border: '#7d5265', category: 'Data' },
};

let seq = 1000;
function createBlock(type: BlockType): RuneBlock {
  const id = `rb_${Date.now()}_${seq++}`;
  if (type === 'repeat') return { id, type, count: 3, children: [] };
  if (type === 'while') return { id, type, condition: 'not di_portal()', children: [] };
  if (type === 'if') return { id, type, condition: 'ada_kristal()', children: [] };
  if (type === 'if_else') return { id, type, condition: 'ada_tembok()', children: [], elseChildren: [] };
  if (type === 'set_var') return { id, type, varName: 'terkumpul', value: '0' };
  if (type === 'inc_var') return { id, type, varName: 'terkumpul', value: '1' };
  if (type === 'print') return { id, type, value: '"Halo!"' };
  return { id, type };
}

function appendToContainer(
  list: RuneBlock[],
  targetId: string,
  branch: 'children' | 'elseChildren',
  newBlock: RuneBlock
): RuneBlock[] {
  return list.map((b) => {
    if (b.id === targetId) {
      const existing = b[branch] ?? [];
      return { ...b, [branch]: [...existing, newBlock] };
    }
    return {
      ...b,
      children: b.children ? appendToContainer(b.children, targetId, branch, newBlock) : b.children,
      elseChildren: b.elseChildren
        ? appendToContainer(b.elseChildren, targetId, branch, newBlock)
        : b.elseChildren,
    };
  });
}

function updateBlockById(
  list: RuneBlock[],
  targetId: string,
  updater: (b: RuneBlock) => RuneBlock
): RuneBlock[] {
  return list.map((b) => {
    if (b.id === targetId) return updater(b);
    return {
      ...b,
      children: b.children ? updateBlockById(b.children, targetId, updater) : b.children,
      elseChildren: b.elseChildren
        ? updateBlockById(b.elseChildren, targetId, updater)
        : b.elseChildren,
    };
  });
}

function removeOrMove(
  list: RuneBlock[],
  targetId: string,
  action: 'delete' | 'up' | 'down'
): RuneBlock[] {
  const idx = list.findIndex((b) => b.id === targetId);
  if (idx !== -1) {
    const copy = [...list];
    if (action === 'delete') {
      copy.splice(idx, 1);
      return copy;
    }
    if (action === 'up' && idx > 0) {
      [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
      return copy;
    }
    if (action === 'down' && idx < copy.length - 1) {
      [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
      return copy;
    }
    return copy;
  }
  return list.map((b) => ({
    ...b,
    children: b.children ? removeOrMove(b.children, targetId, action) : b.children,
    elseChildren: b.elseChildren ? removeOrMove(b.elseChildren, targetId, action) : b.elseChildren,
  }));
}

export const RuneBlockEditor: React.FC<RuneBlockEditorProps> = ({
  blocks,
  allowedBlocks,
  activeBlockId,
  onChange,
}) => {
  // Selected container target so clicking a palette block adds directly INSIDE it!
  const [target, setTarget] = useState<{ id: string; branch: 'children' | 'elseChildren'; label: string } | null>(null);

  const handleAdd = (type: BlockType) => {
    const nb = createBlock(type);
    if (target) {
      onChange(appendToContainer(blocks, target.id, target.branch, nb));
    } else {
      onChange([...blocks, nb]);
    }
  };

  const renderList = (list: RuneBlock[], depth: number) => {
    if (list.length === 0) {
      return (
        <div
          style={{
            fontSize: 12,
            color: '#9c9689',
            fontStyle: 'italic',
            padding: '6px 10px',
            border: '1px dashed rgba(179,142,70,0.35)',
            borderRadius: 3,
          }}
        >
          (Kosong — pilih wadah ini lalu klik Rune di atas)
        </div>
      );
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {list.map((b, i) => {
          const meta = BLOCK_META[b.type];
          const isActive = activeBlockId === b.id;
          const isTargeted = target?.id === b.id && target.branch === 'children';
          const isElseTargeted = target?.id === b.id && target.branch === 'elseChildren';

          return (
            <div
              key={b.id}
              className={isActive ? 'block-active-glow' : undefined}
              style={{
                background: meta.bg,
                border: `1.5px solid ${isActive ? '#d4b26a' : meta.border}`,
                borderRadius: 3,
                padding: '7px 9px',
                boxShadow: 'inset 0 1px 0 rgba(255,248,230,0.06), 0 2px 0 rgba(0,0,0,0.45)',
              }}
            >
              {/* Block Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span className="font-display" style={{ fontWeight: 700, fontSize: 11.5, color: meta.color }}>
                  {meta.label}
                </span>

                {b.type === 'repeat' && (
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={b.count ?? 3}
                    onChange={(e) =>
                      onChange(
                        updateBlockById(blocks, b.id, (prev) => ({
                          ...prev,
                          count: Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                        }))
                      )
                    }
                    style={{
                      width: 50,
                      padding: '2px 5px',
                      borderRadius: 2,
                      background: '#0e1017',
                      border: '1px solid #6f5687',
                      color: '#ece4d3',
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  />
                )}

                {(b.type === 'while' || b.type === 'if' || b.type === 'if_else') && (
                  <select
                    value={b.condition || 'ada_kristal()'}
                    onChange={(e) =>
                      onChange(
                        updateBlockById(blocks, b.id, (prev) => ({
                          ...prev,
                          condition: e.target.value as ConditionExpr,
                        }))
                      )
                    }
                    style={{
                      padding: '2px 6px',
                      borderRadius: 2,
                      background: '#0e1017',
                      border: `1px solid ${meta.border}`,
                      color: '#ece4d3',
                      fontSize: 11.5,
                    }}
                  >
                    {CONDITION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}

                {(b.type === 'set_var' || b.type === 'inc_var') && (
                  <>
                    <input
                      value={b.varName ?? 'terkumpul'}
                      onChange={(e) =>
                        onChange(
                          updateBlockById(blocks, b.id, (prev) => ({ ...prev, varName: e.target.value }))
                        )
                      }
                      style={{
                        width: 82,
                        padding: '2px 5px',
                        borderRadius: 2,
                        background: '#0e1017',
                        border: '1px solid #4c7480',
                        color: '#ece4d3',
                        fontSize: 11.5,
                        fontFamily: 'var(--font-code)',
                      }}
                    />
                    <span style={{ fontSize: 11, color: '#b8b0a1' }}>
                      {b.type === 'set_var' ? '=' : '+='}
                    </span>
                    <input
                      value={b.value ?? '0'}
                      onChange={(e) =>
                        onChange(
                          updateBlockById(blocks, b.id, (prev) => ({ ...prev, value: e.target.value }))
                        )
                      }
                      style={{
                        width: 48,
                        padding: '2px 5px',
                        borderRadius: 2,
                        background: '#0e1017',
                        border: '1px solid #4c7480',
                        color: '#ece4d3',
                        fontSize: 11.5,
                        fontFamily: 'var(--font-code)',
                      }}
                    />
                  </>
                )}

                {b.type === 'print' && (
                  <input
                    value={b.value ?? '"Halo!"'}
                    onChange={(e) =>
                      onChange(
                        updateBlockById(blocks, b.id, (prev) => ({ ...prev, value: e.target.value }))
                      )
                    }
                    style={{
                      width: 110,
                      padding: '2px 5px',
                      borderRadius: 2,
                      background: '#0e1017',
                      border: '1px solid #7d5265',
                      color: '#ece4d3',
                      fontSize: 11.5,
                      fontFamily: 'var(--font-code)',
                    }}
                  />
                )}

                <div style={{ marginLeft: 'auto', display: 'flex', gap: 3 }}>
                  <button
                    type="button"
                    className="rpg-btn rpg-btn-sm"
                    style={{ padding: '2px 5px' }}
                    disabled={i === 0}
                    onClick={() => onChange(removeOrMove(blocks, b.id, 'up'))}
                    title="Geser Atas"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    className="rpg-btn rpg-btn-sm"
                    style={{ padding: '2px 5px' }}
                    disabled={i === list.length - 1}
                    onClick={() => onChange(removeOrMove(blocks, b.id, 'down'))}
                    title="Geser Bawah"
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    className="rpg-btn rpg-btn-danger rpg-btn-sm"
                    style={{ padding: '2px 5px' }}
                    onClick={() => {
                      if (target?.id === b.id) setTarget(null);
                      onChange(removeOrMove(blocks, b.id, 'delete'));
                    }}
                    title="Hapus Blok"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {/* Nested Children */}
              {meta.isContainer && (
                <div style={{ marginTop: 7, paddingLeft: 12, borderLeft: `2px solid ${meta.border}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontSize: 11.5, color: '#c4bdb0', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <CornerDownRight size={11} /> Di dalam {meta.label}:
                    </span>
                    <button
                      type="button"
                      className={`rpg-btn rpg-btn-sm ${isTargeted ? 'rpg-btn-gold' : ''}`}
                      style={{ padding: '2px 7px', fontSize: 10 }}
                      onClick={() =>
                        setTarget(isTargeted ? null : { id: b.id, branch: 'children', label: meta.label })
                      }
                    >
                      <Plus size={11} /> {isTargeted ? 'Sedang Aktif' : 'Tambah ke Sini'}
                    </button>
                  </div>
                  {renderList(b.children ?? [], depth + 1)}

                  {b.type === 'if_else' && (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span className="font-display" style={{ fontSize: 10.5, color: '#d6a478', fontWeight: 700 }}>
                          Selain itu (else):
                        </span>
                        <button
                          type="button"
                          className={`rpg-btn rpg-btn-sm ${isElseTargeted ? 'rpg-btn-gold' : ''}`}
                          style={{ padding: '2px 7px', fontSize: 10.5 }}
                          onClick={() =>
                            setTarget(
                              isElseTargeted ? null : { id: b.id, branch: 'elseChildren', label: 'Selain itu (else)' }
                            )
                          }
                        >
                          <Plus size={11} /> {isElseTargeted ? 'Sedang Aktif' : 'Tambah ke Else'}
                        </button>
                      </div>
                      {renderList(b.elseChildren ?? [], depth + 1)}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, gap: 10 }}>
      {/* Palette */}
      <div
        className="rpg-panel-subtle"
        style={{ padding: '8px 10px', flexShrink: 0 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span className="font-display" style={{ fontSize: 10.5, fontWeight: 700, color: '#d4b26a' }}>
            PALET RUNE-BLOCK {target ? `→ Memasukkan ke: ${target.label}` : '→ Ke Urutan Utama'}
          </span>
          {target && (
            <button
              type="button"
              className="rpg-btn rpg-btn-sm"
              style={{ padding: '2px 7px', fontSize: 10 }}
              onClick={() => setTarget(null)}
            >
              Ke Utama
            </button>
          )}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {allowedBlocks.map((type) => {
            const meta = BLOCK_META[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => handleAdd(type)}
                className="font-display"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '4px 9px',
                  borderRadius: 3,
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: meta.bg,
                  color: meta.color,
                  border: `1.5px solid ${meta.border}`,
                  boxShadow: 'inset 0 1px 0 rgba(255,248,230,0.06)',
                }}
              >
                <Plus size={11} /> {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sequence Stack */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: 10,
          background: '#0f1118',
          borderRadius: 3,
          border: '1.5px solid rgba(179,142,70,0.38)',
        }}
      >
        {blocks.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#9c9689', fontSize: 14, padding: '28px 12px' }}>
            Klik salah satu <strong className="font-display" style={{ color: '#d4b26a', fontSize: 12 }}>Rune-Block</strong> di atas untuk menyusun mantra Familiar!
          </div>
        ) : (
          renderList(blocks, 0)
        )}
      </div>
    </div>
  );
};

import React, { useRef } from 'react';
import { Copy, RotateCcw } from 'lucide-react';

interface PythonCodeEditorProps {
  code: string;
  readOnly?: boolean;
  activeLine?: number;
  errorLine?: number;
  onChange?: (val: string) => void;
  onSyncFromBlocks?: () => void;
  onResetStarter?: () => void;
}

const QUICK_SNIPPETS = [
  'maju()',
  'belok_kiri()',
  'belok_kanan()',
  'ambil()',
  'serang()',
  'aktifkan()',
  'for i in range(4):\n  ',
  'while not di_portal():\n  ',
  'if ada_kristal():\n  ',
  'if ada_musuh():\n  ',
  'if ada_tembok():\n  ',
  'else:\n  ',
  'cetak()',
];

export const PythonCodeEditor: React.FC<PythonCodeEditorProps> = ({
  code,
  readOnly = false,
  activeLine,
  errorLine,
  onChange,
  onSyncFromBlocks,
  onResetStarter,
}) => {
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const lines = code.split('\n');

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly || !onChange) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = code.slice(0, start) + '  ' + code.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2;
      });
    }
  };

  const insertSnippet = (snip: string) => {
    if (readOnly || !onChange) return;
    const el = taRef.current;
    if (!el) {
      onChange(code + (code.endsWith('\n') || !code ? '' : '\n') + snip);
      return;
    }
    const start = el.selectionStart ?? code.length;
    const end = el.selectionEnd ?? code.length;
    const prefix = code.slice(0, start);
    const suffix = code.slice(end);
    const needsNewline = prefix.length > 0 && !prefix.endsWith('\n') && !prefix.endsWith(' ');
    const inserted = (needsNewline ? '\n' : '') + snip;
    onChange(prefix + inserted + suffix);
    requestAnimationFrame(() => {
      el.focus();
      const pos = prefix.length + inserted.length;
      el.selectionStart = el.selectionEnd = pos;
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, gap: 8 }}>
      {/* Header bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
        <span className="font-display" style={{ fontSize: 10.5, fontWeight: 700, color: readOnly ? '#8cb4c9' : '#d4b26a' }}>
          {readOnly ? 'PRATINJAU PYTHON (OTOMATIS DARI BLOK)' : 'EDITOR PYTHON FAMILIAR (.py)'}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          {onSyncFromBlocks && (
            <button type="button" className="rpg-btn rpg-btn-sm" onClick={onSyncFromBlocks} style={{ padding: '3px 8px', fontSize: 11 }}>
              <Copy size={11} /> Salin dari Blok
            </button>
          )}
          {onResetStarter && !readOnly && (
            <button type="button" className="rpg-btn rpg-btn-sm" onClick={onResetStarter} style={{ padding: '3px 8px', fontSize: 11 }}>
              <RotateCcw size={11} /> Reset Awal
            </button>
          )}
        </div>
      </div>

      {/* Main Editor Shell */}
      <div className="code-editor-shell" style={{ flex: 1, minHeight: 160 }}>
        <div className="code-gutter">
          {lines.map((_, idx) => {
            const lineNo = idx + 1;
            const cls =
              errorLine === lineNo
                ? 'code-gutter-line error'
                : activeLine === lineNo
                ? 'code-gutter-line active'
                : 'code-gutter-line';
            return (
              <div key={lineNo} className={cls}>
                {lineNo}
              </div>
            );
          })}
        </div>
        <div className="code-area-wrap">
          <div className="code-highlights">
            {lines.map((_, idx) => {
              const lineNo = idx + 1;
              const cls =
                errorLine === lineNo
                  ? 'code-highlight-row error'
                  : activeLine === lineNo
                  ? 'code-highlight-row active'
                  : 'code-highlight-row';
              return <div key={lineNo} className={cls} />;
            })}
          </div>
          <textarea
            ref={taRef}
            className="code-textarea"
            value={code}
            readOnly={readOnly}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            onChange={(e) => onChange?.(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="# Tulis perintah Python untuk Familiar..."
          />
        </div>
      </div>

      {/* Quick-insert pills (great QoL for beginners!) */}
      {!readOnly && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flexShrink: 0 }}>
          <div style={{ fontSize: 11, color: '#9e978b', lineHeight: 1.35 }}>
            Sintaks <span className="font-code" style={{ color: '#e0d8c8' }}>for / while / if / def / print()</span> = Python asli •{' '}
            <span className="font-code" style={{ color: '#8cb4c9' }}>maju() / ambil() / sensor</span> = API Familiar RUNEFORGE
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {QUICK_SNIPPETS.map((sn) => (
              <button
                key={sn}
                type="button"
                onClick={() => insertSnippet(sn)}
                className="font-code"
                style={{
                  padding: '3px 7px',
                  borderRadius: 3,
                  fontSize: 11,
                  cursor: 'pointer',
                  background: '#181c26',
                  border: '1px solid rgba(140,180,201,0.35)',
                  color: '#9cbcc9',
                }}
              >
                +{sn.trim()}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

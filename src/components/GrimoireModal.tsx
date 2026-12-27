import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Copy } from 'lucide-react';
import { GRIMOIRE_ENTRIES } from '../data/grimoire';
import { SaveData } from '../types/game';
import { GuiIcon, RpgCloseButton } from './RpgUi';

interface GrimoireModalProps {
  save: SaveData;
  onClose: () => void;
  onMarkRead: (entryId: string) => void;
  onNotify: (title: string) => void;
}

export const GrimoireModal: React.FC<GrimoireModalProps> = ({
  save,
  onClose,
  onMarkRead,
  onNotify,
}) => {
  const [selectedId, setSelectedId] = useState(GRIMOIRE_ENTRIES[0].id);
  const entry = GRIMOIRE_ENTRIES.find((e) => e.id === selectedId) ?? GRIMOIRE_ENTRIES[0];
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const checkScrollHint = useCallback(() => {
    const el = contentRef.current;
    if (!el) return;
    setHasMoreBelow(el.scrollTop + el.clientHeight < el.scrollHeight - 12);
  }, []);

  useEffect(() => {
    onMarkRead(GRIMOIRE_ENTRIES[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
    const raf = requestAnimationFrame(checkScrollHint);
    window.addEventListener('resize', checkScrollHint);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', checkScrollHint);
    };
  }, [selectedId, checkScrollHint]);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    onMarkRead(id);
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(entry.codeExample).catch(() => {});
    onNotify('Contoh kode disalin!');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ zIndex: 55 }}>
      <div
        className="rpg-panel anim-pop"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(920px, 95vw)',
          height: 'min(84vh, 660px)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '14px 18px',
            borderBottom: '2px solid rgba(212,166,74,0.4)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <GuiIcon name="potion" size={28} />
            <div>
              <h2 className="font-display" style={{ fontSize: 18, color: '#f0cf7b' }}>
                GRIMOIRE PANDUAN KODE
              </h2>
              <div style={{ fontSize: 11, color: '#b7b3a8' }}>
                Dibaca: {save.readGrimoireIds.length}/{GRIMOIRE_ENTRIES.length} bab
              </div>
            </div>
          </div>
          <RpgCloseButton onClick={onClose} size={34} />
        </div>

        <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '250px 1fr' }}>
          {/* Sidebar TOC */}
          <div
            className="rpg-scroll"
            style={{
              borderRight: '1.5px solid rgba(212,166,74,0.3)',
              padding: 12,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            {GRIMOIRE_ENTRIES.map((item) => {
              const active = item.id === entry.id;
              const read = save.readGrimoireIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  style={{
                    textAlign: 'left',
                    padding: '9px 11px',
                    borderRadius: 7,
                    cursor: 'pointer',
                    border: active ? '1.5px solid #b38e46' : '1px solid rgba(179,142,70,0.22)',
                    background: active ? 'rgba(179,142,70,0.16)' : 'rgba(14,16,23,0.72)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="font-display" style={{ fontSize: 9.5, color: '#8cb4c9', fontWeight: 700 }}>{item.badge}</span>
                    {read && <CheckCircle2 size={12} color="#7eb38a" />}
                  </div>
                  <div className="font-display" style={{ fontSize: 12.5, fontWeight: 700, color: '#ece4d3', marginTop: 2 }}>
                    {item.title}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Parchment Page Content */}
          <div style={{ position: 'relative', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <div
              ref={contentRef}
              onScroll={checkScrollHint}
              className="rpg-scroll"
              style={{ flex: 1, padding: 20, paddingBottom: 34, overflowY: 'auto' }}
            >
            <div className="rpg-parchment" style={{ padding: 22 }}>
              <span
                style={{
                  display: 'inline-block',
                  padding: '2px 10px',
                  borderRadius: 999,
                  background: '#7c4a1e',
                  color: '#fef3c7',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {entry.badge} • {entry.category.toUpperCase()}
              </span>
              <h3 style={{ fontSize: 22, fontWeight: 800, color: '#2b1b0e', marginTop: 8 }}>
                {entry.title}
              </h3>
              <p style={{ fontSize: 14, fontWeight: 600, color: '#5c3c1e', marginTop: 4 }}>
                {entry.summary}
              </p>

              <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {entry.explanation.map((p, idx) => (
                  <p key={idx} style={{ fontSize: 13.5, lineHeight: 1.6, color: '#2d2113' }}>
                    {p}
                  </p>
                ))}
              </div>

              {/* Code Example Box */}
              <div style={{ marginTop: 16, background: '#141725', borderRadius: 8, padding: 14, border: '2px solid #593b1a' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span className="font-display" style={{ fontSize: 10.5, color: '#d4b26a', fontWeight: 700 }}>
                    CONTOH PYTHON
                  </span>
                  <button className="rpg-btn rpg-btn-sm" style={{ padding: '2px 8px', fontSize: 10.5 }} onClick={handleCopy}>
                    <Copy size={11} /> Salin
                  </button>
                </div>
                <pre className="font-code" style={{ fontSize: 13, color: '#97c2a0', lineHeight: 1.55, overflowX: 'auto' }}>
                  {entry.codeExample}
                </pre>
              </div>

              <div
                style={{
                  marginTop: 14,
                  padding: '10px 12px',
                  borderRadius: 6,
                  background: 'rgba(124, 74, 30, 0.14)',
                  borderLeft: '3px solid #9e6b3b',
                  fontSize: 12.5,
                  color: '#3d2814',
                }}
              >
                <strong>💡 Tips Penyihir:</strong> {entry.tip}
              </div>
            </div>
            </div>

            {hasMoreBelow && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 10,
                  bottom: 0,
                  height: 62,
                  background:
                    'linear-gradient(180deg, rgba(14,16,22,0) 0%, rgba(11,12,17,0.92) 78%, rgba(11,12,17,0.98) 100%)',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  paddingBottom: 8,
                  pointerEvents: 'none',
                }}
              >
                <button
                  type="button"
                  onClick={() => contentRef.current?.scrollBy({ top: 220, behavior: 'smooth' })}
                  className="font-display"
                  style={{
                    pointerEvents: 'auto',
                    cursor: 'pointer',
                    padding: '4px 12px',
                    borderRadius: 999,
                    fontSize: 10.5,
                    fontWeight: 700,
                    color: '#f0cf7b',
                    background: 'rgba(20, 22, 30, 0.94)',
                    border: '1px solid rgba(179, 142, 70, 0.65)',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.65)',
                  }}
                >
                  ↓ Gulir ke bawah untuk contoh kode & tips
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

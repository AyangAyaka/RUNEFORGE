import React from 'react';
import { Award, Info, Sparkles, XCircle } from 'lucide-react';
import { ToastMessage } from '../types/game';
import { GuiIcon } from './RpgUi';

interface ToastLayerProps {
  toasts: ToastMessage[];
  topOffset?: number;
  onDismiss: (id: string) => void;
}

export const ToastLayer: React.FC<ToastLayerProps> = ({
  toasts,
  topOffset = 14,
  onDismiss,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: topOffset,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 100,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        maxWidth: 380,
        width: 'calc(100vw - 32px)',
        pointerEvents: 'none',
      }}
    >
      {toasts.map((t) => {
        const colors: Record<ToastMessage['kind'], { border: string; icon: React.ReactNode }> = {
          info: { border: '#58c9e8', icon: <Info size={18} color="#58c9e8" /> },
          success: { border: '#4cc979', icon: <Sparkles size={18} color="#4cc979" /> },
          achievement: { border: '#f0cf7b', icon: <GuiIcon name="chest" size={22} /> },
          level: { border: '#ac8ec4', icon: <Award size={18} color="#ac8ec4" /> },
          gold: { border: '#b38e46', icon: <GuiIcon name="coins" size={20} /> },
          error: { border: '#c96f6f', icon: <XCircle size={18} color="#c96f6f" /> },
        };
        const cfg = colors[t.kind];
        return (
          <div
            key={t.id}
            className="rpg-panel-hud anim-toast"
            onClick={() => onDismiss(t.id)}
            style={{
              pointerEvents: 'auto',
              cursor: 'pointer',
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 10,
              boxShadow: `0 0 0 1px ${cfg.border}, 0 10px 26px rgba(0,0,0,0.68)`,
            }}
          >
            <div style={{ marginTop: 2, flexShrink: 0 }}>{cfg.icon}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: '#f3ede0', display: 'flex', alignItems: 'center', gap: 6 }}>
                {t.kind === 'achievement' && <GuiIcon name="star" size={14} />}
                <span>{t.title}</span>
              </div>
              {t.body && (
                <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2, lineHeight: 1.4 }}>
                  {t.body}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

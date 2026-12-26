import React from 'react';

export const GUI = {
  background: '/assets/gui/background.png',
  closeBtn: '/assets/gui/close-btn.png',
  backBtn: '/assets/gui/back-btn.png',
  settingsBtn: '/assets/gui/settings-btn.png',
  divider: '/assets/gui/devider.png',
  barFrame: '/assets/gui/hp-bar.png',
  barHpFill: '/assets/gui/hp-bar-fill.png',
  barManaFill: '/assets/gui/mana-bar-fill.png',
  barStaminaFill: '/assets/gui/stamina-bar-fill.png',
  slotMedBg: '/assets/gui/inventory-slot-medium.png',
  slotMedFrame: '/assets/gui/inventory-slot-medium-frame.png',
  slotSmallBg: '/assets/gui/inventory-slot-small.png',
  slotSmallFrame: '/assets/gui/inventory-slot-small-frame.png',
  icons: {
    coins: '/assets/gui/coins-icon.png',
    star: '/assets/gui/star-icon.png',
    papyrus: '/assets/gui/papyrus-icon.png',
    chest: '/assets/gui/chest-icon.png',
    sack: '/assets/gui/sack-icon.png',
    potion: '/assets/gui/potion-icon.png',
    sword: '/assets/gui/sword-icon.png',
    shield: '/assets/gui/shield-icon.png',
    key: '/assets/gui/key-icon.png',
    heart: '/assets/gui/heart-icon.png',
  },
} as const;

export type GuiIconName = keyof typeof GUI.icons;

export const GuiIcon: React.FC<{
  name: GuiIconName;
  size?: number;
  dimmed?: boolean;
  alt?: string;
  style?: React.CSSProperties;
}> = ({ name, size = 18, dimmed = false, alt = '', style }) => (
  <img
    src={GUI.icons[name]}
    alt={alt}
    width={size}
    height={size}
    draggable={false}
    style={{
      width: size,
      height: size,
      objectFit: 'contain',
      display: 'inline-block',
      flexShrink: 0,
      userSelect: 'none',
      filter: dimmed
        ? 'grayscale(1) brightness(0.45) contrast(0.9)'
        : 'drop-shadow(0 1px 2px rgba(0,0,0,0.65))',
      ...style,
    }}
  />
);

export const RpgCloseButton: React.FC<{
  onClick: () => void;
  size?: number;
  title?: string;
}> = ({ onClick, size = 34, title = 'Tutup' }) => (
  <button
    type="button"
    className="rpg-icon-btn"
    onClick={onClick}
    aria-label={title}
    title={title}
    style={{ width: size, height: size }}
  >
    <img
      src={GUI.closeBtn}
      alt={title}
      draggable={false}
      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
    />
  </button>
);

export const RpgKitButton: React.FC<{
  kind: 'back' | 'settings';
  onClick: () => void;
  size?: number;
  title?: string;
}> = ({ kind, onClick, size = 34, title }) => (
  <button
    type="button"
    className="rpg-icon-btn"
    onClick={onClick}
    aria-label={title || kind}
    title={title}
    style={{ width: size, height: size }}
  >
    <img
      src={kind === 'back' ? GUI.backBtn : GUI.settingsBtn}
      alt={title || kind}
      draggable={false}
      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
    />
  </button>
);

export const RpgDivider: React.FC<{
  width?: number | string;
  style?: React.CSSProperties;
}> = ({ width = 260, style }) => (
  <div style={{ display: 'flex', justifyContent: 'center', ...style }}>
    <img
      src={GUI.divider}
      alt=""
      draggable={false}
      style={{
        width,
        maxWidth: '92%',
        height: 'auto',
        objectFit: 'contain',
        filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.65))',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    />
  </div>
);

export const RpgProgressBar: React.FC<{
  variant: 'hp' | 'mana' | 'stamina';
  pct: number;
  height?: number;
  label?: string;
  style?: React.CSSProperties;
}> = ({ variant, pct, height = 22, label, style }) => {
  const clamped = Math.max(0, Math.min(100, pct));
  const fillSrc =
    variant === 'hp'
      ? GUI.barHpFill
      : variant === 'mana'
      ? GUI.barManaFill
      : GUI.barStaminaFill;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height,
        userSelect: 'none',
        ...style,
      }}
    >
      {/* Stone track frame */}
      <img
        src={GUI.barFrame}
        alt=""
        draggable={false}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'fill',
          pointerEvents: 'none',
        }}
      />
      {/* Clipped liquid fill inside frame inner opening */}
      <div
        style={{
          position: 'absolute',
          left: '7.5%',
          right: '7.5%',
          top: '21%',
          bottom: '21%',
          overflow: 'hidden',
          borderRadius: 3,
        }}
      >
        <div
          style={{
            width: `${clamped}%`,
            height: '100%',
            overflow: 'hidden',
            transition: 'width 0.35s ease',
          }}
        >
          <img
            src={fillSrc}
            alt=""
            draggable={false}
            style={{
              width: clamped > 0 ? `${(100 / Math.max(clamped, 1)) * 100}%` : '100%',
              height: '100%',
              objectFit: 'fill',
              display: 'block',
            }}
          />
        </div>
      </div>
      {label && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: Math.max(9.5, Math.round(height * 0.48)),
            fontWeight: 800,
            color: '#fff8e7',
            textShadow: '0 1px 3px #000, 0 0 6px #000',
            pointerEvents: 'none',
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
};

export const RpgPortraitFrame: React.FC<{
  size: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ size, children, style }) => (
  <div
    style={{
      position: 'relative',
      width: size,
      height: size,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      ...style,
    }}
  >
    <img
      src={GUI.slotMedBg}
      alt=""
      draggable={false}
      style={{ position: 'absolute', inset: '5%', width: '90%', height: '90%', objectFit: 'fill', pointerEvents: 'none' }}
    />
    <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </div>
    <img
      src={GUI.slotMedFrame}
      alt=""
      draggable={false}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill', pointerEvents: 'none', zIndex: 2 }}
    />
  </div>
);

export const RpgSmallSlot: React.FC<{
  size?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ size = 40, children, style }) => (
  <div
    style={{
      position: 'relative',
      width: size,
      height: size,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      ...style,
    }}
  >
    <img
      src={GUI.slotSmallBg}
      alt=""
      draggable={false}
      style={{ position: 'absolute', inset: '8%', width: '84%', height: '84%', objectFit: 'fill', pointerEvents: 'none' }}
    />
    <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </div>
    <img
      src={GUI.slotSmallFrame}
      alt=""
      draggable={false}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill', pointerEvents: 'none', zIndex: 2 }}
    />
  </div>
);

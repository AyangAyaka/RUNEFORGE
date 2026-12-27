import React, { useEffect, useRef, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { SHOP_ITEMS } from '../data/customization';
import { drawFamiliarSprite, drawHeroSprite } from '../engine/pixelSprites';
import { SaveData, ShopItem } from '../types/game';
import { GuiIcon, RpgCloseButton, RpgSmallSlot } from './RpgUi';

interface ShopWardrobeModalProps {
  save: SaveData;
  onClose: () => void;
  onBuyItem: (item: ShopItem) => void;
  onEquipItem: (item: ShopItem) => void;
}

export const ShopWardrobeModal: React.FC<ShopWardrobeModalProps> = ({
  save,
  onClose,
  onBuyItem,
  onEquipItem,
}) => {
  const [tab, setTab] = useState<'robe' | 'hat' | 'familiar_skin'>('robe');
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const items = SHOP_ITEMS.filter((i) => i.category === tab);

  useEffect(() => {
    const c = previewRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const draw = (ms: number) => {
      const t = ms / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, c.width, c.height);

      ctx.fillStyle = 'rgba(212,166,74,0.2)';
      ctx.beginPath();
      ctx.ellipse(75, 148, 36, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(158, 150, 24, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      drawHeroSprite(ctx, 32, 58, 86, save.appearance, 'S', t * 2);
      drawFamiliarSprite(ctx, 130, 88, 56, save.familiarId, save.familiarSkinId, 'S', t);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [save.appearance, save.familiarId, save.familiarSkinId]);

  const isEquipped = (item: ShopItem) => {
    if (item.category === 'robe') return save.appearance.robeId === item.id;
    if (item.category === 'hat') return save.appearance.hatId === item.id;
    return save.familiarSkinId === item.id;
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="rpg-panel anim-pop"
        onClick={(e) => e.stopPropagation()}
        style={{ width: 'min(860px, 95vw)', maxHeight: '88vh', display: 'flex', flexDirection: 'column', padding: 20 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <GuiIcon name="sack" size={30} />
            <div>
              <h2 className="font-display" style={{ fontSize: 19, color: '#f0cf7b' }}>
                TOKO PIP & LEMARI KOSTUM
              </h2>
              <div style={{ fontSize: 12, color: '#f0cf7b', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ color: '#8cb4c9' }}>Lv.{save.level}</span>
                <span style={{ color: '#64748b' }}>•</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <GuiIcon name="coins" size={15} /> Gold: {save.gold}
                </span>
              </div>
            </div>
          </div>
          <RpgCloseButton onClick={onClose} size={34} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 18, minHeight: 0, flex: 1 }}>
          {/* Live Character Preview */}
          <div className="rpg-panel-subtle" style={{ padding: 14, textAlign: 'center', alignSelf: 'start' }}>
            <canvas ref={previewRef} width={210} height={175} className="pixelated" style={{ width: '100%' }} />
            <div style={{ fontSize: 14, fontWeight: 800, color: '#fff8e7', marginTop: 6 }}>{save.playerName}</div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
              Semua kostum bersifat kosmetik & bisa diganti kapan saja!
            </div>
          </div>

          {/* Shop Grid */}
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, gap: 10 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {(
                [
                  { id: 'robe', label: 'Jubah Penyihir' },
                  { id: 'hat', label: 'Aksesoris Kepala' },
                  { id: 'familiar_skin', label: 'Skin Familiar' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  className={`rpg-btn rpg-btn-sm ${tab === t.id ? 'rpg-btn-gold' : ''}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div
              style={{
                overflowY: 'auto',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                gap: 10,
                paddingRight: 4,
              }}
            >
              {items.map((item) => {
                const owned = save.ownedItemIds.includes(item.id);
                const equipped = isEquipped(item);
                const meetsLevel = save.level >= item.minLevel;
                const canAfford = save.gold >= item.price;

                return (
                  <div
                    key={item.id}
                    className={`rpg-panel-subtle ${
                      equipped
                        ? 'slot-glow-emerald'
                        : !owned && !meetsLevel
                        ? ''
                        : item.rarity === 'epic'
                        ? 'slot-glow-epic'
                        : item.rarity === 'rare'
                        ? 'slot-glow-arcane'
                        : ''
                    }`}
                    style={{
                      padding: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      opacity: owned || meetsLevel ? 1 : 0.94,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                      <RpgSmallSlot size={38}>
                        <span
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: 4,
                            background: item.previewColor === 'transparent' ? '#272c46' : item.previewColor,
                            border: `2px solid ${item.accentColor === 'transparent' ? '#64748b' : item.accentColor}`,
                          }}
                        />
                      </RpgSmallSlot>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {item.minLevel > 1 && (
                          <span
                            className="rpg-badge"
                            style={{
                              fontSize: 10,
                              color: meetsLevel ? '#b7ecc2' : '#ffd0d0',
                              borderColor: meetsLevel ? 'rgba(138,199,152,0.72)' : 'rgba(232,138,138,0.8)',
                              background: meetsLevel ? 'rgba(34,78,50,0.9)' : 'rgba(112,34,38,0.92)',
                            }}
                          >
                            {!meetsLevel && <Lock size={10} />} Lv.{item.minLevel}+
                          </span>
                        )}
                        {item.price === 0 && (
                          <span
                            className="rpg-badge"
                            style={{
                              fontSize: 9.5,
                              color: '#cce5f2',
                              borderColor: 'rgba(140,180,201,0.62)',
                              background: 'rgba(34,62,78,0.88)',
                            }}
                          >
                            BAWAAN
                          </span>
                        )}
                        <span className="rpg-badge" style={{ fontSize: 10, textTransform: 'uppercase' }}>
                          {item.rarity}
                        </span>
                      </div>
                    </div>
                    <strong className="font-display" style={{ fontSize: 13, color: '#ece4d3' }}>{item.name}</strong>
                    <div
                      style={{
                        fontSize: 13,
                        color: owned || meetsLevel ? '#b8b0a1' : '#9c9486',
                        lineHeight: 1.4,
                        flex: 1,
                      }}
                    >
                      {item.description}
                    </div>

                    {owned ? (
                      <button
                        className={`rpg-btn rpg-btn-sm ${equipped ? 'rpg-btn-emerald' : ''}`}
                        disabled={equipped}
                        onClick={() => onEquipItem(item)}
                      >
                        {equipped ? (
                          <>
                            <Check size={13} /> Dipakai
                          </>
                        ) : (
                          'Pakai'
                        )}
                      </button>
                    ) : !meetsLevel ? (
                      <button
                        className="rpg-btn rpg-btn-sm"
                        disabled
                        style={{
                          fontSize: 11,
                          opacity: 0.85,
                          color: '#e5dac7',
                        }}
                      >
                        <Lock size={12} color="#ffb3b3" /> Butuh Lv.{item.minLevel} ({item.price}G)
                      </button>
                    ) : (
                      <button
                        className="rpg-btn rpg-btn-gold rpg-btn-sm"
                        disabled={!canAfford}
                        onClick={() => onBuyItem(item)}
                        style={{ fontSize: 11.5 }}
                      >
                        <GuiIcon name="coins" size={15} dimmed={!canAfford} />{' '}
                        {canAfford ? `Beli (${item.price}G)` : `${item.price}G (Gold Kurang)`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

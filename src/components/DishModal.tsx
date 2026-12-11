'use client';

import React, { useState, useEffect } from 'react';
import { X, Plus, Minus, Flame, Sparkles, Crown, ShoppingBag } from 'lucide-react';
import type { MenuItem } from '@/lib/types';
import { FoodImage } from './FoodImage';

const QUICK_NOTES = [
  'ไม่เผ็ด',
  'เผ็ดน้อย',
  'เผ็ดจัดจ้าน',
  'ไม่ใส่ผัก/ต้นหอม',
  'ไม่ใส่ผงชูรส',
  'แยกน้ำราด',
  'เพิ่มไข่ดาว (+20)',
];

interface DishModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onAdd: (item: MenuItem, qty: number, note: string) => void;
}

export function DishModal({ item, onClose, onAdd }: DishModalProps) {
  const [qty, setQty] = useState(1);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customNote, setCustomNote] = useState('');

  useEffect(() => {
    if (item) {
      setQty(1);
      setSelectedTags([]);
      setCustomNote('');
    }
  }, [item]);

  if (!item) return null;

  const unitPrice = Number(item.special_price ?? item.price);
  const total = unitPrice * qty;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleConfirm = () => {
    const combinedNote = [...selectedTags, customNote.trim()].filter(Boolean).join(', ');
    onAdd(item, qty, combinedNote);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl animate-slide-up"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Full-bleed dish photo */}
        <div className="relative h-60 sm:h-64 w-full overflow-hidden">
          <FoodImage src={item.image_url} alt={item.name} className="w-full h-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/50 text-white backdrop-blur-md flex items-center justify-center hover:bg-black/70 transition"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {item.badges?.includes('signature') && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-400/95 text-stone-950 font-display">
                  <Crown className="w-3 h-3" /> Signature
                </span>
              )}
              {item.badges?.includes('hot') && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/95 text-white font-display">
                  <Flame className="w-3 h-3" /> ขายดี
                </span>
              )}
              {item.badges?.includes('new') && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/95 text-white font-display">
                  <Sparkles className="w-3 h-3" /> ใหม่
                </span>
              )}
            </div>
            {item.spicy_level ? (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/55 text-amber-200 backdrop-blur-sm">
                {'🌶️'.repeat(item.spicy_level)}
              </span>
            ) : null}
          </div>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 space-y-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display font-bold text-xl leading-snug">{item.name}</h2>
              <div className="text-right shrink-0">
                {item.special_price ? (
                  <>
                    <div className="text-xs line-through opacity-50">฿{item.price}</div>
                    <div className="font-display font-bold text-xl" style={{ color: 'var(--primary)' }}>
                      ฿{item.special_price}
                    </div>
                  </>
                ) : (
                  <div className="font-display font-bold text-xl" style={{ color: 'var(--primary)' }}>
                    ฿{item.price}
                  </div>
                )}
              </div>
            </div>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {item.description}
            </p>
          </div>

          {/* Quick Customization */}
          <div>
            <label className="block text-xs font-semibold font-display mb-2.5 uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              ปรับแต่งรสชาติ / ตัวเลือกเพิ่มเติม
            </label>
            <div className="flex flex-wrap gap-2">
              {QUICK_NOTES.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className="px-3 py-1.5 rounded-full text-xs font-medium transition-all border font-display"
                    style={{
                      background: active ? 'var(--primary)' : 'var(--bg-subtle)',
                      color: active ? 'var(--primary-fg)' : 'var(--text)',
                      borderColor: active ? 'var(--primary)' : 'var(--border)',
                    }}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Note */}
          <div>
            <label className="block text-xs font-semibold font-display mb-1.5" style={{ color: 'var(--text-muted)' }}>
              หมายเหตุถึงเชฟ (ไม่บังคับ)
            </label>
            <input
              type="text"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="เช่น ไม่ใส่ถั่วลิสง, แพ้อาหาร, ขอช้อนส้อม..."
              className="w-full px-4 py-2.5 rounded-xl text-sm outline-none border transition"
              style={{
                background: 'var(--bg)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>

          {/* Quantity + Add Button */}
          <div className="flex items-center gap-3 pt-2 pb-safe">
            <div
              className="flex items-center gap-2 rounded-full px-2 py-1.5 border"
              style={{ borderColor: 'var(--border)', background: 'var(--bg-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ background: 'var(--bg-card)' }}
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-7 text-center font-display font-bold text-base">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(99, q + 1))}
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ background: 'var(--bg-card)' }}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleConfirm}
              className="btn-luxe btn-luxe-primary flex-1 py-3.5 px-5 text-sm sm:text-base shadow-md"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>เพิ่มลงตะกร้า · ฿{total.toLocaleString()}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

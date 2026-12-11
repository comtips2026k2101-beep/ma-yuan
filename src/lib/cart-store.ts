'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MenuItem } from './types';

export interface CartLine {
  key: string;
  item_id: string;
  name: string;
  price: number;
  image_url: string;
  qty: number;
  note: string;
}

interface CartStore {
  lines: CartLine[];
  trackedOrders: string[];
  activeOrderNumber: string | null;
  addItem: (item: MenuItem, qty?: number, note?: string) => void;
  updateQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  clearCart: () => void;
  addTrackedOrder: (orderNumber: string) => void;
  setActiveOrderNumber: (orderNumber: string | null) => void;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set) => ({
      lines: [],
      trackedOrders: [],
      activeOrderNumber: null,

      addItem: (item, qty = 1, note = '') =>
        set((state) => {
          const cleanNote = note.trim();
          const key = `${item.id}::${cleanNote}`;
          const unitPrice = Number(item.special_price ?? item.price);
          const existing = state.lines.find((l) => l.key === key);
          if (existing) {
            return {
              lines: state.lines.map((l) =>
                l.key === key ? { ...l, qty: Math.min(99, l.qty + qty) } : l
              ),
            };
          }
          return {
            lines: [
              ...state.lines,
              {
                key,
                item_id: item.id,
                name: item.name,
                price: unitPrice,
                image_url: item.image_url,
                qty: Math.min(99, qty),
                note: cleanNote,
              },
            ],
          };
        }),

      updateQty: (key, qty) =>
        set((state) => ({
          lines:
            qty <= 0
              ? state.lines.filter((l) => l.key !== key)
              : state.lines.map((l) =>
                  l.key === key ? { ...l, qty: Math.min(99, qty) } : l
                ),
        })),

      removeLine: (key) =>
        set((state) => ({
          lines: state.lines.filter((l) => l.key !== key),
        })),

      clearCart: () => set({ lines: [] }),

      addTrackedOrder: (orderNumber) =>
        set((state) => ({
          trackedOrders: [
            orderNumber,
            ...state.trackedOrders.filter((n) => n !== orderNumber),
          ].slice(0, 15),
          activeOrderNumber: orderNumber,
        })),

      setActiveOrderNumber: (orderNumber) => set({ activeOrderNumber: orderNumber }),
    }),
    {
      name: 'mayuan-cart-v1',
    }
  )
);

export function playNotificationChime(kind: 'success' | 'alert' | 'new_order' = 'success') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes =
      kind === 'success'
        ? [523.25, 659.25, 783.99]
        : kind === 'new_order'
        ? [659.25, 880, 659.25, 880]
        : [392, 311.13];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.13);
      gain.gain.setValueAtTime(0.001, now + idx * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.13 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.13 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.28);
    });
  } catch {
    // Audio playback blocked before interaction
  }
}

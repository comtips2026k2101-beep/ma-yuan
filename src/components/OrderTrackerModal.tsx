'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  Clock,
  ChefHat,
  Sparkles,
  Search,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import type { OrderRecord } from '@/lib/types';
import { playNotificationChime, useCartStore } from '@/lib/cart-store';

interface OrderTrackerModalProps {
  open: boolean;
  onClose: () => void;
  initialOrder?: OrderRecord | null;
}

const STEPS = [
  { key: 'new', label: 'ส่งออเดอร์แล้ว' },
  { key: 'accepted', label: 'ร้านรับออเดอร์' },
  { key: 'preparing', label: 'กำลังปรุงอาหาร' },
  { key: 'ready', label: 'พร้อมเสิร์ฟ/จัดส่ง' },
];

function stepIndex(status: OrderRecord['status']) {
  if (status === 'new') return 0;
  if (status === 'accepted') return 1;
  if (status === 'preparing') return 2;
  if (status === 'ready' || status === 'completed') return 3;
  return -1;
}

export function OrderTrackerModal({ open, onClose, initialOrder }: OrderTrackerModalProps) {
  const { trackedOrders, activeOrderNumber, setActiveOrderNumber, addTrackedOrder } = useCartStore();
  const [order, setOrder] = useState<OrderRecord | null>(initialOrder ?? null);
  const [lookupInput, setLookupInput] = useState('');
  const [loading, setLoading] = useState(false);
  const lastStatusRef = useRef<string | null>(initialOrder?.status ?? null);

  const currentNumber = activeOrderNumber || initialOrder?.order_number || trackedOrders[0] || null;

  useEffect(() => {
    if (initialOrder) {
      setOrder(initialOrder);
      lastStatusRef.current = initialOrder.status;
    }
  }, [initialOrder]);

  useEffect(() => {
    if (!open || !currentNumber) return;

    let cancelled = false;
    const fetchOrder = async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(currentNumber)}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const json = await res.json();
        if (cancelled || !json.order) return;
        const nextOrder: OrderRecord = json.order;

        if (lastStatusRef.current && lastStatusRef.current !== nextOrder.status) {
          if (nextOrder.status === 'accepted') {
            playNotificationChime('success');
            toast.success('ขอบคุณที่อุดหนุน โปรดรออาหารสักครู่นะครับ', { duration: 8000 });
          } else if (nextOrder.status === 'cancelled') {
            playNotificationChime('alert');
            toast.error(nextOrder.customer_message || 'ขออภัยคุณลูกค้า', { duration: 8000 });
          } else if (nextOrder.status === 'ready') {
            playNotificationChime('success');
            toast.success(nextOrder.customer_message || 'อาหารพร้อมแล้วครับ!', { duration: 8000 });
          }
        }
        lastStatusRef.current = nextOrder.status;
        setOrder(nextOrder);
      } finally {
        if (!silent && !cancelled) setLoading(false);
      }
    };

    fetchOrder(false);
    const timer = setInterval(() => fetchOrder(true), 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [open, currentNumber]);

  if (!open) return null;

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = lookupInput.trim();
    if (!num) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(num)}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.order) {
        toast.error('ไม่พบหมายเลขออเดอร์นี้');
        return;
      }
      addTrackedOrder(json.order.order_number);
      setOrder(json.order);
      lastStatusRef.current = json.order.status;
      setLookupInput('');
    } finally {
      setLoading(false);
    }
  };

  const activeIdx = order ? stepIndex(order.status) : -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-5 animate-slide-up"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-lg">ติดตามสถานะออเดอร์สด</h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              อัปเดตอัตโนมัติทุก 3 วินาทีทันทีที่ทางร้านกดยืนยัน
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ background: 'var(--bg-subtle)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Recent Order Selector */}
        {trackedOrders.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {trackedOrders.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  setActiveOrderNumber(num);
                  lastStatusRef.current = null;
                }}
                className="px-3 py-1.5 rounded-full text-xs font-semibold font-display shrink-0 border"
                style={{
                  background: currentNumber === num ? 'var(--primary)' : 'var(--bg-subtle)',
                  color: currentNumber === num ? 'var(--primary-fg)' : 'var(--text)',
                  borderColor: currentNumber === num ? 'var(--primary)' : 'var(--border)',
                }}
              >
                {num}
              </button>
            ))}
          </div>
        )}

        {/* Order Live Card */}
        {order ? (
          <div className="space-y-4">
            {/* Hero Status Banner */}
            {order.status === 'new' && (
              <div
                className="rounded-2xl p-4 border flex items-center gap-3.5"
                style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
              >
                <div className="relative w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ background: 'var(--accent)', color: '#1A1206' }}>
                  <span className="absolute inset-0 rounded-full animate-pulse-ring" style={{ background: 'var(--accent)' }} />
                  <Clock className="w-5 h-5 relative z-10" />
                </div>
                <div>
                  <div className="font-display font-bold text-sm">
                    กำลังรอทางร้านกดรับออเดอร์...
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    ระบบแจ้งเตือนทางร้านเรียบร้อยแล้ว โปรดรอการยืนยันสักครู่
                  </p>
                </div>
              </div>
            )}

            {order.status === 'accepted' && (
              <div className="rounded-2xl p-5 bg-emerald-600 text-white shadow-lg">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-7 h-7 shrink-0 mt-0.5 text-emerald-100" />
                  <div>
                    <div className="text-xs uppercase tracking-wider font-semibold text-emerald-100">
                      ทางร้านรับออเดอร์แล้ว
                    </div>
                    <div className="font-display font-bold text-lg mt-0.5 leading-snug">
                      &ldquo;ขอบคุณที่อุดหนุน โปรดรออาหารสักครู่นะครับ&rdquo;
                    </div>
                  </div>
                </div>
              </div>
            )}

            {order.status === 'preparing' && (
              <div className="rounded-2xl p-5 bg-amber-500 text-stone-950 shadow-lg">
                <div className="flex items-start gap-3">
                  <ChefHat className="w-7 h-7 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs uppercase tracking-wider font-bold opacity-80">
                      กำลังปรุงอาหาร
                    </div>
                    <div className="font-display font-bold text-base mt-0.5">
                      {order.customer_message || 'เชฟกำลังปรุงอาหารสดใหม่ให้คุณอยู่ครับ'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {(order.status === 'ready' || order.status === 'completed') && (
              <div className="rounded-2xl p-5 bg-emerald-700 text-white shadow-lg">
                <div className="flex items-start gap-3">
                  <Sparkles className="w-7 h-7 shrink-0 mt-0.5 text-amber-300" />
                  <div>
                    <div className="text-xs uppercase tracking-wider font-semibold text-emerald-100">
                      {order.status === 'completed' ? 'ออเดอร์เสร็จสิ้น' : 'อาหารพร้อมแล้ว!'}
                    </div>
                    <div className="font-display font-bold text-base mt-0.5">
                      {order.customer_message || 'อาหารพร้อมแล้วครับ'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {order.status === 'cancelled' && (
              <div className="rounded-2xl p-5 bg-rose-600 text-white shadow-lg">
                <div className="flex items-start gap-3">
                  <XCircle className="w-7 h-7 shrink-0 mt-0.5 text-rose-100" />
                  <div>
                    <div className="text-xs uppercase tracking-wider font-semibold text-rose-100">
                      ออเดอร์ถูกยกเลิก
                    </div>
                    <div className="font-display font-bold text-lg mt-0.5 leading-snug">
                      &ldquo;{order.customer_message || 'ขออภัยคุณลูกค้า'}&rdquo;
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Progress Steps */}
            {order.status !== 'cancelled' && (
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {STEPS.map((s, idx) => {
                  const done = idx <= activeIdx;
                  return (
                    <div key={s.key} className="text-center">
                      <div
                        className="h-1.5 rounded-full mb-1.5 transition-all"
                        style={{
                          background: done ? 'var(--primary)' : 'var(--border)',
                        }}
                      />
                      <span
                        className="text-[11px] font-display font-medium"
                        style={{ color: done ? 'var(--text)' : 'var(--text-muted)' }}
                      >
                        {s.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Order Details */}
            <div
              className="rounded-2xl p-4 border space-y-2.5 text-sm"
              style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
                <span className="font-display font-bold">{order.order_number}</span>
                <span className="text-xs flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                  {order.order_type === 'pickup' ? 'รับที่ร้าน' : 'จัดส่ง'}
                </span>
              </div>
              <div className="space-y-1.5">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2 text-xs sm:text-sm">
                    <div>
                      <span className="font-medium">{item.name}</span>{' '}
                      <span style={{ color: 'var(--text-muted)' }}>× {item.qty}</span>
                      {item.note && (
                        <div className="text-[11px]" style={{ color: 'var(--accent)' }}>
                          📝 {item.note}
                        </div>
                      )}
                    </div>
                    <span className="font-semibold shrink-0">
                      ฿{(item.price * item.qty).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
              <div
                className="flex justify-between pt-2 border-t font-display font-bold text-base"
                style={{ borderColor: 'var(--border)' }}
              >
                <span>ยอดรวม</span>
                <span style={{ color: 'var(--primary)' }}>฿{order.total.toLocaleString()}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            ยังไม่มีออเดอร์ล่าสุด ลองสั่งอาหารหรือค้นหาด้วยหมายเลขออเดอร์ด้านล่างครับ
          </div>
        )}

        {/* Search by Order Number */}
        <form onSubmit={handleLookup} className="flex gap-2 pt-2 pb-safe">
          <input
            type="text"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="ค้นหาด้วยเลขที่ออเดอร์ เช่น MY-20261211-001"
            className="flex-1 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm border outline-none"
            style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
          <button
            type="submit"
            className="btn-luxe btn-luxe-primary px-4 py-2.5 text-xs sm:text-sm"
          >
            <Search className="w-4 h-4" />
            <span>ค้นหา</span>
          </button>
        </form>
      </div>
    </div>
  );
}

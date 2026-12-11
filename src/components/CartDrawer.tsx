'use client';

import React, { useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  Store,
  Bike,
  Tag,
  Loader2,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { useCartStore } from '@/lib/cart-store';
import type { OrderRecord, PromotionRecord } from '@/lib/types';
import { FoodImage } from './FoodImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  promotions: PromotionRecord[];
  onOrderCreated: (order: OrderRecord) => void;
}

export function CartDrawer({
  open,
  onClose,
  promotions,
  onOrderCreated,
}: CartDrawerProps) {
  const { lines, updateQty, removeLine, clearCart, addTrackedOrder } = useCartStore();
  const [orderType, setOrderType] = useState<'pickup' | 'delivery'>('pickup');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [pickupTime, setPickupTime] = useState('เร็วที่สุด');
  const [note, setNote] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);

  const matchedPromo = promotions.find(
    (p) =>
      p.is_active &&
      couponCode.trim() &&
      p.code.toUpperCase() === couponCode.trim().toUpperCase() &&
      subtotal >= (p.min_total ?? 0)
  );

  const discount = matchedPromo
    ? Math.min(
        subtotal,
        matchedPromo.discount_type === 'percent'
          ? Math.floor(subtotal * (matchedPromo.discount_value / 100))
          : matchedPromo.discount_value
      )
    : 0;

  const total = Math.max(0, subtotal - discount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0) {
      toast.error('กรุณาเลือกอาหารลงตะกร้าก่อนสั่งครับ');
      return;
    }
    if (customerName.trim().length < 2) {
      toast.error('กรุณากรอกชื่อผู้สั่ง');
      return;
    }
    const cleanPhone = customerPhone.replace(/[-\s]/g, '');
    if (!/^0\d{8,9}$/.test(cleanPhone)) {
      toast.error('กรุณากรอกเบอร์โทรศัพท์ 9-10 หลัก (ขึ้นต้นด้วย 0)');
      return;
    }
    if (orderType === 'delivery' && customerAddress.trim().length < 5) {
      toast.error('กรุณากรอกที่อยู่สำหรับจัดส่งให้ชัดเจน');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: cleanPhone,
          customer_address: orderType === 'delivery' ? customerAddress.trim() : undefined,
          order_type: orderType,
          pickup_time: pickupTime,
          note: note.trim() || undefined,
          coupon_code: matchedPromo ? matchedPromo.code : undefined,
          items: lines.map((l) => ({
            item_id: l.item_id,
            qty: l.qty,
            note: l.note || undefined,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'สั่งอาหารไม่สำเร็จ กรุณาลองใหม่');
        setSubmitting(false);
        return;
      }
      clearCart();
      addTrackedOrder(json.order.order_number);
      toast.success(`ส่งออเดอร์ ${json.order.order_number} ถึงร้านแล้ว!`);
      onClose();
      onOrderCreated(json.order);
    } catch {
      toast.error('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full flex flex-col animate-slide-up"
        style={{
          background: 'var(--bg)',
          borderLeft: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 flex items-center justify-between border-b shrink-0"
          style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center"
              style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
            >
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base">ตะกร้าอาหารของคุณ</h2>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {lines.reduce((s, l) => s + l.qty, 0)} รายการ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดตะกร้า"
            className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ background: 'var(--bg-subtle)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {lines.length === 0 ? (
            <div className="py-16 text-center">
              <div
                className="w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-4"
                style={{ background: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
              >
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className="font-display font-semibold text-base">ยังไม่มีอาหารในตะกร้า</p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                เลือกเมนูจานโปรดกว่า 56 รายการแล้วกดเพิ่มลงตะกร้าได้เลยครับ
              </p>
              <button
                type="button"
                onClick={onClose}
                className="btn-luxe btn-luxe-primary mt-5 px-6 py-2.5 text-sm"
              >
                เลือกดูเมนูอาหาร
              </button>
            </div>
          ) : (
            <>
              {/* Cart Items */}
              <div className="space-y-3">
                {lines.map((line) => (
                  <div
                    key={line.key}
                    className="rounded-2xl p-3 flex gap-3 border"
                    style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
                  >
                    <FoodImage
                      src={line.image_url}
                      alt={line.name}
                      className="w-16 h-16 rounded-xl shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-display font-semibold text-sm leading-snug line-clamp-2">
                          {line.name}
                        </h4>
                        <button
                          type="button"
                          onClick={() => removeLine(line.key)}
                          className="p-1 opacity-55 hover:opacity-100 text-rose-500"
                          aria-label="ลบรายการ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {line.note && (
                        <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--accent)' }}>
                          📝 {line.note}
                        </p>
                      )}
                      <div className="mt-2 flex items-center justify-between">
                        <span className="font-display font-bold text-sm" style={{ color: 'var(--primary)' }}>
                          ฿{(line.price * line.qty).toLocaleString()}
                        </span>
                        <div
                          className="flex items-center gap-1.5 rounded-full px-1.5 py-0.5 border"
                          style={{ borderColor: 'var(--border)', background: 'var(--bg-subtle)' }}
                        >
                          <button
                            type="button"
                            onClick={() => updateQty(line.key, line.qty - 1)}
                            className="w-6 h-6 rounded-full flex items-center justify-center"
                            style={{ background: 'var(--bg-card)' }}
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-5 text-center text-xs font-bold font-display">
                            {line.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(line.key, line.qty + 1)}
                            className="w-6 h-6 rounded-full flex items-center justify-center"
                            style={{ background: 'var(--bg-card)' }}
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon */}
              <div
                className="rounded-2xl p-3.5 border space-y-2.5"
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold font-display">
                  <Tag className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>โค้ดส่วนลด</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="กรอกโค้ด เช่น WELCOME10"
                    className="flex-1 px-3 py-2 rounded-xl text-xs border outline-none uppercase"
                    style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
                {promotions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {promotions.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setCouponCode(p.code)}
                        className="text-[11px] px-2.5 py-1 rounded-full font-display font-medium border"
                        style={{
                          background: couponCode.toUpperCase() === p.code ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                          borderColor: couponCode.toUpperCase() === p.code ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        {p.code} ({p.discount_type === 'percent' ? `-${p.discount_value}%` : `-฿${p.discount_value}`})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Customer Details Form */}
              <form id="checkout-form" onSubmit={handleSubmit} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOrderType('pickup')}
                    className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold font-display border transition"
                    style={{
                      background: orderType === 'pickup' ? 'var(--primary)' : 'var(--bg-card)',
                      color: orderType === 'pickup' ? 'var(--primary-fg)' : 'var(--text)',
                      borderColor: orderType === 'pickup' ? 'var(--primary)' : 'var(--border)',
                    }}
                  >
                    <Store className="w-4 h-4" /> รับที่ร้าน
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderType('delivery')}
                    className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold font-display border transition"
                    style={{
                      background: orderType === 'delivery' ? 'var(--primary)' : 'var(--bg-card)',
                      color: orderType === 'delivery' ? 'var(--primary-fg)' : 'var(--text)',
                      borderColor: orderType === 'delivery' ? 'var(--primary)' : 'var(--border)',
                    }}
                  >
                    <Bike className="w-4 h-4" /> จัดส่งถึงที่
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold font-display mb-1">
                    ชื่อผู้สั่ง <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="เช่น คุณสมชาย"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold font-display mb-1">
                    เบอร์โทรศัพท์ <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="0812345678"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>

                {orderType === 'delivery' && (
                  <div>
                    <label className="block text-xs font-semibold font-display mb-1">
                      ที่อยู่จัดส่ง <span className="text-rose-500">*</span>
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="บ้านเลขที่ / คอนโด / อาคาร / จุดสังเกต"
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none resize-none"
                      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold font-display mb-1">เวลาที่ต้องการ</label>
                    <select
                      value={pickupTime}
                      onChange={(e) => setPickupTime(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      <option value="เร็วที่สุด">เร็วที่สุด (15-25 นาที)</option>
                      <option value="อีก 30 นาที">อีก 30 นาที</option>
                      <option value="อีก 1 ชั่วโมง">อีก 1 ชั่วโมง</option>
                      <option value="ช่วงเที่ยง (12:00 น.)">ช่วงเที่ยง (12:00 น.)</option>
                      <option value="ช่วงเย็น (18:00 น.)">ช่วงเย็น (18:00 น.)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold font-display mb-1">หมายเหตุรวม</label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="ขอช้อนส้อม / ไม่รับพริกน้ำปลา"
                      className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                      style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    />
                  </div>
                </div>
              </form>
            </>
          )}
        </div>

        {/* Sticky Footer Summary */}
        {lines.length > 0 && (
          <div
            className="p-5 border-t space-y-3 shrink-0 pb-safe"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
          >
            <div className="space-y-1 text-sm">
              <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                <span>ค่าอาหาร</span>
                <span>฿{subtotal.toLocaleString()}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>ส่วนลด ({matchedPromo?.code})</span>
                  <span>-฿{discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between font-display font-bold text-lg pt-1">
                <span>ยอดชำระทั้งหมด</span>
                <span style={{ color: 'var(--primary)' }}>฿{total.toLocaleString()}</span>
              </div>
            </div>

            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="btn-luxe btn-luxe-primary w-full py-3.5 text-sm sm:text-base shadow-lg disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังส่งออเดอร์ถึงร้าน...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>ยืนยันสั่งอาหาร · ฿{total.toLocaleString()}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

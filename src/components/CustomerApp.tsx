'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  ShoppingBag,
  Plus,
  Flame,
  Sparkles,
  Crown,
  MapPin,
  Clock,
  Phone,
  Star,
  Home as HomeIcon,
  UtensilsCrossed,
  ClipboardList,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  ChevronRight,
  Copy,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  MenuCategory,
  MenuItem,
  OrderRecord,
  PromotionRecord,
  ReviewRecord,
  ShopSettings,
} from '@/lib/types';
import { playNotificationChime, useCartStore } from '@/lib/cart-store';
import { ThemeControls } from './ThemeControls';
import { PwaManager } from './PwaManager';
import { FoodImage } from './FoodImage';
import { DishModal } from './DishModal';
import { CartDrawer } from './CartDrawer';
import { OrderTrackerModal } from './OrderTrackerModal';
import { FloatingContactWidget } from './FloatingContactWidget';

interface CustomerAppProps {
  settings: ShopSettings;
  shopStatus: { isOpen: boolean; label: string };
  categories: MenuCategory[];
  items: MenuItem[];
  promotions: PromotionRecord[];
  reviews: ReviewRecord[];
}

export function CustomerApp({
  settings,
  shopStatus,
  categories,
  items,
  promotions,
  reviews,
}: CustomerAppProps) {
  const { lines, addItem, activeOrderNumber, trackedOrders } = useCartStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'hot' | 'new' | 'signature'>('all');
  const [search, setSearch] = useState('');
  const [activeDish, setActiveDish] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [latestOrder, setLatestOrder] = useState<OrderRecord | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const lastPolledStatusRef = useRef<string | null>(null);

  useEffect(() => {
    setHydrated(true);
  }, []);

  // Background live polling for active order so customer gets instant notification when Admin accepts/rejects
  useEffect(() => {
    const orderNum = activeOrderNumber || trackedOrders[0];
    if (!orderNum) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(orderNum)}`, {
          cache: 'no-store',
        });
        if (!res.ok || cancelled) return;
        const json = await res.json();
        const ord: OrderRecord | undefined = json.order;
        if (!ord) return;

        if (lastPolledStatusRef.current && lastPolledStatusRef.current !== ord.status) {
          if (ord.status === 'accepted') {
            playNotificationChime('success');
            toast.success('ขอบคุณที่อุดหนุน โปรดรออาหารสักครู่นะครับ', { duration: 10000 });
            setTrackerOpen(true);
          } else if (ord.status === 'cancelled') {
            playNotificationChime('alert');
            toast.error(ord.customer_message || 'ขออภัยคุณลูกค้า', { duration: 10000 });
            setTrackerOpen(true);
          } else if (ord.status === 'ready') {
            playNotificationChime('success');
            toast.success(ord.customer_message || 'อาหารพร้อมแล้วครับ!', { duration: 8000 });
          }
        }
        lastPolledStatusRef.current = ord.status;
        setLatestOrder(ord);
      } catch {}
    };

    poll();
    const interval = setInterval(poll, 4000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeOrderNumber, trackedOrders]);

  const cartCount = hydrated ? lines.reduce((sum, l) => sum + l.qty, 0) : 0;
  const cartTotal = hydrated ? lines.reduce((sum, l) => sum + l.price * l.qty, 0) : 0;

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const signatureItems = useMemo(
    () => items.filter((i) => i.badges?.includes('signature')).slice(0, 4),
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'all' && item.category_id !== selectedCategory) return false;
      if (badgeFilter !== 'all' && !item.badges?.includes(badgeFilter)) return false;
      if (q) {
        const hay = `${item.name} ${item.description} ${categoryMap.get(item.category_id)?.name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedCategory, badgeFilter, search, categoryMap]);

  const handleQuickAdd = (item: MenuItem, e: React.MouseEvent) => {
    e.stopPropagation();
    addItem(item, 1, '');
    toast.success(`เพิ่ม "${item.name}" ลงตะกร้าแล้ว`);
  };

  const handleModalAdd = (item: MenuItem, qty: number, note: string) => {
    addItem(item, qty, note);
    toast.success(`เพิ่ม "${item.name}" ×${qty} ลงตะกร้าแล้ว`);
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    toast.success(`คัดลอกโค้ด ${code} แล้ว`);
  };

  return (
    <div className="min-h-screen flex flex-col pb-28 sm:pb-16">
      {/* STICKY GLASS TOP HEADER */}
      <header className="sticky top-0 z-40 glass-bar border-b pt-safe">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <a href="#top" className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center font-serif-brand font-bold text-sm tracking-wide shadow-sm shrink-0"
              style={{
                background: 'linear-gradient(135deg, var(--hero-from), var(--hero-via))',
                color: '#F2D492',
                border: '1px solid rgba(242,212,146,0.35)',
              }}
            >
              MY
            </div>
            <div className="min-w-0">
              <div className="font-serif-brand font-bold text-lg leading-none tracking-tight truncate">
                {settings.shop_name}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${shopStatus.isOpen ? 'bg-emerald-500' : 'bg-amber-500'}`}
                />
                <span className="truncate">{shopStatus.label}</span>
              </div>
            </div>
          </a>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeControls />

            {hydrated && (latestOrder || trackedOrders.length > 0) && (
              <button
                type="button"
                onClick={() => setTrackerOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-xs font-semibold font-display border transition"
                style={{
                  background: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                  color: 'var(--text)',
                }}
              >
                <ClipboardList className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>ติดตามออเดอร์</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="hidden sm:inline-flex relative items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-semibold font-display btn-luxe-primary"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>ตะกร้า</span>
              {cartCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 text-[10px] rounded-full bg-white/20 font-bold">
                  {cartCount}
                </span>
              )}
            </button>

            <Link
              href="/admin"
              className="h-9 px-3 rounded-full flex items-center gap-1 text-xs font-semibold font-display border transition"
              style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border)',
                color: 'var(--text-muted)',
              }}
              title="เข้าสู่ระบบหลังบ้าน Admin"
            >
              <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--primary)' }} />
              <span className="hidden md:inline">Admin</span>
            </Link>
          </div>
        </div>
      </header>

      {/* PWA INSTALL PROMPT */}
      <PwaManager />

      {/* LIVE ORDER STATUS BANNER (if customer placed an order) */}
      {hydrated && latestOrder && latestOrder.status !== 'completed' && (
        <div className="max-w-6xl mx-auto w-full px-4 pt-3">
          <button
            type="button"
            onClick={() => setTrackerOpen(true)}
            className="w-full rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left transition shadow-sm"
            style={{
              background:
                latestOrder.status === 'accepted'
                  ? '#059669'
                  : latestOrder.status === 'cancelled'
                  ? '#E11D48'
                  : 'var(--bg-card)',
              color:
                latestOrder.status === 'accepted' || latestOrder.status === 'cancelled'
                  ? '#FFFFFF'
                  : 'var(--text)',
              border:
                latestOrder.status === 'accepted' || latestOrder.status === 'cancelled'
                  ? 'none'
                  : '1px solid var(--accent)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              {latestOrder.status === 'accepted' ? (
                <CheckCircle2 className="w-6 h-6 shrink-0" />
              ) : latestOrder.status === 'cancelled' ? (
                <XCircle className="w-6 h-6 shrink-0" />
              ) : (
                <Clock className="w-5 h-5 shrink-0 animate-pulse" style={{ color: 'var(--accent)' }} />
              )}
              <div className="min-w-0">
                <div className="text-[11px] opacity-85 font-display font-medium">
                  ออเดอร์ {latestOrder.order_number}
                </div>
                <div className="font-display font-bold text-sm truncate">
                  {latestOrder.status === 'accepted'
                    ? 'ขอบคุณที่อุดหนุน โปรดรออาหารสักครู่นะครับ'
                    : latestOrder.status === 'cancelled'
                    ? latestOrder.customer_message || 'ขออภัยคุณลูกค้า'
                    : latestOrder.customer_message || 'กำลังรอทางร้านกดรับออเดอร์...'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0 opacity-80" />
          </button>
        </div>
      )}

      {/* LUXURY EDITORIAL HERO */}
      <section id="top" className="max-w-6xl mx-auto w-full px-4 pt-4 sm:pt-6">
        <div
          className="relative overflow-hidden rounded-3xl p-6 sm:p-10 md:p-12 text-white"
          style={{
            background:
              'linear-gradient(135deg, var(--hero-from) 0%, var(--hero-via) 55%, var(--hero-to) 100%)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          {/* Decorative gold ambient glow */}
          <div
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl opacity-25"
            style={{ background: 'var(--accent)' }}
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full blur-3xl opacity-15"
            style={{ background: '#FFFFFF' }}
          />

          <div className="relative z-10 grid md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold tracking-widest uppercase border border-white/20 bg-white/10 backdrop-blur-sm text-amber-200">
                <Crown className="w-3.5 h-3.5" />
                <span>Fine Thai Kitchen · {items.length} เมนูคัดสรร</span>
              </div>

              <h1 className="font-display font-bold text-3xl sm:text-4xl md:text-5xl leading-[1.15] tracking-tight">
                {settings.shop_tagline}
              </h1>

              <p className="text-sm sm:text-base text-white/80 max-w-xl leading-relaxed">
                {settings.shop_description}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="#menu"
                  className="btn-luxe btn-luxe-accent px-6 py-3 text-sm shadow-lg"
                >
                  <UtensilsCrossed className="w-4 h-4" />
                  <span>สั่งอาหารเลย ({items.length} เมนู)</span>
                </a>
                <button
                  type="button"
                  onClick={() => setTrackerOpen(true)}
                  className="btn-luxe px-5 py-3 text-sm bg-white/12 hover:bg-white/20 text-white border border-white/20 backdrop-blur-sm"
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>เช็กสถานะออเดอร์</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-2 text-xs text-white/75">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-amber-300" />
                  {settings.address}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-300" />
                  เปิดทุกวัน {settings.open_time} – {settings.close_time} น.
                </span>
                {settings.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-amber-300" />
                    {settings.phone}
                  </span>
                )}
              </div>
            </div>

            {/* Signature Mini Showcase */}
            <div className="hidden md:grid md:col-span-5 grid-cols-2 gap-3">
              {signatureItems.map((dish) => (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => setActiveDish(dish)}
                  className="group relative rounded-2xl overflow-hidden text-left border border-white/15 bg-black/25 hover:border-amber-300/60 transition"
                >
                  <div className="h-28 w-full overflow-hidden">
                    <FoodImage
                      src={dish.image_url}
                      alt={dish.name}
                      className="w-full h-full group-hover:scale-105 transition duration-500"
                    />
                  </div>
                  <div className="p-2.5">
                    <div className="text-xs font-display font-semibold text-white line-clamp-1">
                      {dish.name}
                    </div>
                    <div className="text-xs font-bold text-amber-300 mt-0.5">
                      ฿{dish.special_price ?? dish.price}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PROMOTIONS HORIZONTAL STRIP */}
      {promotions.length > 0 && (
        <section className="max-w-6xl mx-auto w-full px-4 pt-6">
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {promotions.map((promo) => (
              <div
                key={promo.id}
                className="luxury-card shrink-0 w-72 sm:w-80 rounded-2xl p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-display font-bold truncate" style={{ color: 'var(--primary)' }}>
                    ✨ {promo.title}
                  </div>
                  <p className="text-[11px] mt-0.5 line-clamp-1" style={{ color: 'var(--text-muted)' }}>
                    {promo.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyCode(promo.code)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold font-display border"
                  style={{
                    background: 'var(--accent-soft)',
                    borderColor: 'var(--accent)',
                    color: 'var(--text)',
                  }}
                >
                  <Copy className="w-3 h-3" />
                  <span>{promo.code}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* MENU SECTION */}
      <section id="menu" className="max-w-6xl mx-auto w-full px-4 pt-8 flex-1">
        {/* Heading + Search */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
          <div>
            <span
              className="text-[11px] font-semibold uppercase tracking-[0.18em] font-display"
              style={{ color: 'var(--accent)' }}
            >
              CURATED MENU
            </span>
            <h2 className="font-display font-bold text-2xl sm:text-3xl mt-0.5">
              เมนูอาหารทั้งหมด
            </h2>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
              แสดง {filteredItems.length} จาก {items.length} รายการ · กดที่จานเพื่อปรับแต่งรสชาติหรือกด + เพิ่มลงตะกร้าทันที
            </p>
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-80">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่ออาหาร เช่น กะเพรา, ปู, ชาไทย..."
              className="w-full pl-10 pr-4 py-2.5 rounded-full text-sm border outline-none transition"
              style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>
        </div>

        {/* Sticky Category & Badge Filters */}
        <div
          className="sticky top-16 z-30 -mx-4 px-4 py-3 mb-5 glass-bar border-y"
        >
          {/* Categories Rail */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className="shrink-0 px-4 py-2 rounded-full text-xs font-semibold font-display transition border"
              style={{
                background: selectedCategory === 'all' ? 'var(--primary)' : 'var(--bg-card)',
                color: selectedCategory === 'all' ? 'var(--primary-fg)' : 'var(--text)',
                borderColor: selectedCategory === 'all' ? 'var(--primary)' : 'var(--border)',
              }}
            >
              ทั้งหมด ({items.length})
            </button>
            {categories.map((cat) => {
              const count = items.filter((i) => i.category_id === cat.id).length;
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className="shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold font-display transition border flex items-center gap-1.5"
                  style={{
                    background: active ? 'var(--primary)' : 'var(--bg-card)',
                    color: active ? 'var(--primary-fg)' : 'var(--text)',
                    borderColor: active ? 'var(--primary)' : 'var(--border)',
                  }}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.name}</span>
                  <span className="opacity-70 text-[11px]">({count})</span>
                </button>
              );
            })}
          </div>

          {/* Quick Badge Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
            {[
              { id: 'all', label: 'ทุกจาน' },
              { id: 'signature', label: '👑 เชฟแนะนำ' },
              { id: 'hot', label: '🔥 ขายดี' },
              { id: 'new', label: '✨ เมนูใหม่' },
            ].map((f) => {
              const active = badgeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setBadgeFilter(f.id as typeof badgeFilter)}
                  className="shrink-0 px-3 py-1 rounded-full text-[11px] font-medium font-display transition"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--text)' : 'var(--text-muted)',
                    border: active ? '1px solid var(--accent)' : '1px solid transparent',
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* MENU GRID */}
        {filteredItems.length === 0 ? (
          <div
            className="rounded-3xl p-12 text-center border"
            style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
          >
            <p className="font-display font-semibold text-base">ไม่พบเมนูที่ค้นหา</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              ลองเปลี่ยนคำค้นหาหรือเลือกดูหมวดหมู่อื่นครับ
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('all');
                setBadgeFilter('all');
              }}
              className="btn-luxe btn-luxe-primary mt-4 px-5 py-2 text-xs"
            >
              แสดงเมนูทั้งหมด
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {filteredItems.map((item) => {
              const cat = categoryMap.get(item.category_id);
              const displayPrice = item.special_price ?? item.price;
              const qtyInCart = hydrated
                ? lines
                    .filter((l) => l.item_id === item.id)
                    .reduce((s, l) => s + l.qty, 0)
                : 0;

              return (
                <article
                  key={item.id}
                  onClick={() => setActiveDish(item)}
                  className="luxury-card group cursor-pointer rounded-2xl overflow-hidden flex flex-col"
                >
                  {/* Food Image */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden">
                    <FoodImage
                      src={item.image_url}
                      alt={item.name}
                      className="w-full h-full group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-70" />

                    {/* Badges top-left */}
                    <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                      {item.badges?.includes('signature') && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/95 text-stone-950 font-display shadow-sm">
                          <Crown className="w-2.5 h-2.5" /> Chef
                        </span>
                      )}
                      {item.badges?.includes('hot') && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/95 text-white font-display shadow-sm">
                          <Flame className="w-2.5 h-2.5" /> ฮิต
                        </span>
                      )}
                      {item.badges?.includes('new') && (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/95 text-white font-display shadow-sm">
                          <Sparkles className="w-2.5 h-2.5" /> ใหม่
                        </span>
                      )}
                    </div>

                    {qtyInCart > 0 && (
                      <div
                        className="absolute top-2 right-2 min-w-6 h-6 px-1.5 rounded-full flex items-center justify-center text-[11px] font-bold font-display shadow-md"
                        style={{ background: 'var(--primary)', color: 'var(--primary-fg)' }}
                      >
                        {qtyInCart}
                      </div>
                    )}
                  </div>

                  {/* Card Body */}
                  <div className="p-3 sm:p-4 flex-1 flex flex-col">
                    <div className="text-[10px] font-medium mb-1 truncate" style={{ color: 'var(--accent)' }}>
                      {cat?.name ?? 'อาหารจานเดียว'}
                    </div>
                    <h3 className="font-display font-semibold text-sm sm:text-[15px] leading-snug line-clamp-2">
                      {item.name}
                    </h3>
                    <p
                      className="text-[11px] sm:text-xs mt-1 line-clamp-2 flex-1"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {item.description}
                    </p>

                    <div className="mt-3 pt-2.5 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                      <div className="flex items-baseline gap-1.5">
                        <span
                          className="font-display font-bold text-base sm:text-lg"
                          style={{ color: 'var(--primary)' }}
                        >
                          ฿{displayPrice}
                        </span>
                        {item.special_price && (
                          <span className="text-[11px] line-through opacity-50">
                            ฿{item.price}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleQuickAdd(item, e)}
                        aria-label={`เพิ่ม ${item.name} ลงตะกร้า`}
                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center btn-luxe-primary shadow-sm transition hover:scale-105"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* REVIEWS SECTION */}
      {reviews.length > 0 && (
        <section className="max-w-6xl mx-auto w-full px-4 pt-14">
          <div className="text-center mb-6">
            <span
              className="text-[11px] font-semibold uppercase tracking-[0.18em] font-display"
              style={{ color: 'var(--accent)' }}
            >
              GUEST EXPERIENCES
            </span>
            <h2 className="font-display font-bold text-2xl mt-1">เสียงตอบรับจากลูกค้า</h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            {reviews.map((rev) => (
              <div key={rev.id} className="luxury-card rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-0.5 text-amber-400 mb-2.5">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    &ldquo;{rev.text}&rdquo;
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t flex items-center justify-between text-xs" style={{ borderColor: 'var(--border)' }}>
                  <span className="font-display font-semibold">{rev.customer_name}</span>
                  {rev.dish_name && (
                    <span style={{ color: 'var(--accent)' }}>{rev.dish_name}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* MINIMAL LUXURY FOOTER */}
      <footer
        className="mt-14 border-t py-8 px-4 text-center text-xs"
        style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
      >
        <div className="max-w-6xl mx-auto space-y-1.5">
          <div className="font-serif-brand font-bold text-base" style={{ color: 'var(--text)' }}>
            {settings.shop_name}
          </div>
          <p>{settings.address} · เปิดบริการ {settings.open_time} – {settings.close_time} น.</p>
          <p className="opacity-70">© {new Date().getFullYear()} {settings.shop_name}. Crafted for Mobile & Web.</p>
        </div>
      </footer>

      {/* FLOATING CART PILL (when cart has items) */}
      {cartCount > 0 && (
        <div className="fixed left-4 right-4 bottom-20 sm:bottom-6 z-40 max-w-md mx-auto pointer-events-none">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="pointer-events-auto w-full rounded-full py-3.5 px-5 flex items-center justify-between shadow-2xl btn-luxe-primary animate-slide-up"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold font-display">
                {cartCount}
              </span>
              <span className="font-display font-semibold text-sm">ดูตะกร้า & สั่งอาหาร</span>
            </div>
            <span className="font-display font-bold text-base">
              ฿{cartTotal.toLocaleString()} →
            </span>
          </button>
        </div>
      )}

      {/* MOBILE NATIVE-FEEL BOTTOM NAVIGATION BAR */}
      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 z-40 glass-bar border-t pb-safe"
      >
        <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
          <a
            href="#top"
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-display font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            <HomeIcon className="w-5 h-5" />
            <span>หน้าแรก</span>
          </a>
          <a
            href="#menu"
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-display font-medium"
            style={{ color: 'var(--primary)' }}
          >
            <UtensilsCrossed className="w-5 h-5" />
            <span>เมนู ({items.length})</span>
          </a>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-display font-medium"
            style={{ color: cartCount > 0 ? 'var(--primary)' : 'var(--text-muted)' }}
          >
            <div className="relative">
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span
                  className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center"
                  style={{ background: 'var(--accent)', color: '#1A1206' }}
                >
                  {cartCount}
                </span>
              )}
            </div>
            <span>ตะกร้า</span>
          </button>
          <button
            type="button"
            onClick={() => setTrackerOpen(true)}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-display font-medium"
            style={{ color: latestOrder ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            <ClipboardList className="w-5 h-5" />
            <span>ออเดอร์</span>
          </button>
        </div>
      </nav>

      {/* MODALS & DRAWERS */}
      <DishModal
        item={activeDish}
        onClose={() => setActiveDish(null)}
        onAdd={handleModalAdd}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        promotions={promotions}
        onOrderCreated={(order) => {
          setLatestOrder(order);
          lastPolledStatusRef.current = order.status;
          setTrackerOpen(true);
        }}
      />

      <OrderTrackerModal
        open={trackerOpen}
        onClose={() => setTrackerOpen(false)}
        initialOrder={latestOrder}
      />

      {/* FLOATING BOTTOM-RIGHT CONTACT (AI CHATBOT + LINE) */}
      <FloatingContactWidget
        settings={settings}
        hasCartItems={cartCount > 0}
        onSelectDish={(dish) => setActiveDish(dish)}
      />
    </div>
  );
}

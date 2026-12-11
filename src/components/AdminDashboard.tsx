'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  UtensilsCrossed,
  Settings,
  Check,
  X,
  Plus,
  Pencil,
  Trash2,
  Camera,
  Upload,
  Volume2,
  VolumeX,
  RefreshCw,
  LogOut,
  ExternalLink,
  Search,
  ChefHat,
  CheckCircle2,
  Send,
  Loader2,
  Eye,
  EyeOff,
  Phone,
  MapPin,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  MenuBadge,
  MenuCategory,
  MenuItem,
  OrderRecord,
  OrderStatus,
  ShopSettings,
} from '@/lib/types';
import { playNotificationChime } from '@/lib/cart-store';
import { ThemeControls } from './ThemeControls';
import { FoodImage } from './FoodImage';

interface AdminDashboardProps {
  userEmail: string;
  initialOrders: OrderRecord[];
  initialCategories: MenuCategory[];
  initialItems: MenuItem[];
  initialSettings: ShopSettings;
  lineConfigured: boolean;
}

const STATUS_META: Record<
  OrderStatus,
  { label: string; bg: string; fg: string }
> = {
  new: { label: '🔔 ออเดอร์ใหม่ (รอรับ)', bg: '#FEF3C7', fg: '#92400E' },
  accepted: { label: '✅ รับออเดอร์แล้ว', bg: '#D1FAE5', fg: '#065F46' },
  preparing: { label: '👨‍🍳 กำลังปรุงอาหาร', bg: '#DBEAFE', fg: '#1E40AF' },
  ready: { label: '✨ พร้อมรับ/จัดส่ง', bg: '#EDE9FE', fg: '#5B21B6' },
  completed: { label: '🎉 เสร็จสิ้น', bg: '#E5E7EB', fg: '#374151' },
  cancelled: { label: '❌ ยกเลิกแล้ว', bg: '#FFE4E6', fg: '#9F1239' },
};

export function AdminDashboard({
  userEmail,
  initialOrders,
  initialCategories,
  initialItems,
  initialSettings,
  lineConfigured,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<'orders' | 'menu' | 'settings'>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [orderFilter, setOrderFilter] = useState<'new' | 'active' | 'done' | 'all'>('all');
  const [soundOn, setSoundOn] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [rejectModalOrder, setRejectModalOrder] = useState<OrderRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Menu state
  const [categories] = useState<MenuCategory[]>(initialCategories);
  const [items, setItems] = useState<MenuItem[]>(initialItems);
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCat, setMenuCat] = useState('all');
  const [uploadingItemId, setUploadingItemId] = useState<string | null>(null);

  // Add / Edit Menu Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formPrice, setFormPrice] = useState('99');
  const [formSpecialPrice, setFormSpecialPrice] = useState('');
  const [formCategory, setFormCategory] = useState(initialCategories[0]?.id ?? 'cat-signature');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formBadges, setFormBadges] = useState<MenuBadge[]>([]);
  const [formSpicy, setFormSpicy] = useState<0 | 1 | 2 | 3>(0);
  const [formAvailable, setFormAvailable] = useState(true);
  const [savingItem, setSavingItem] = useState(false);
  const [uploadingModalImg, setUploadingModalImg] = useState(false);

  // Settings state
  const [settings, setSettings] = useState<ShopSettings>(initialSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingLine, setTestingLine] = useState(false);

  const knownOrderIdsRef = useRef<Set<string>>(new Set(initialOrders.map((o) => o.id)));

  // Auto-poll live orders every 4 seconds
  const fetchOrders = async (silent = true) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch('/api/admin/orders', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      const next: OrderRecord[] = json.orders ?? [];

      const brandNew = next.filter(
        (o) => o.status === 'new' && !knownOrderIdsRef.current.has(o.id)
      );
      if (brandNew.length > 0) {
        if (soundOn) playNotificationChime('new_order');
        toast.info(
          `🔔 มีออเดอร์ใหม่เข้ามา ${brandNew.length} รายการ! (${brandNew[0].order_number})`,
          { duration: 8000 }
        );
      }
      knownOrderIdsRef.current = new Set(next.map((o) => o.id));
      setOrders(next);
    } finally {
      if (!silent) setRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = setInterval(() => fetchOrders(true), 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soundOn]);

  // Order actions
  const handleOrderAction = async (
    orderId: string,
    payload: { action?: 'accept' | 'reject'; status?: OrderStatus; reason?: string }
  ) => {
    setBusyOrderId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'อัปเดตออเดอร์ไม่สำเร็จ');
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? json.order : o)));

      if (payload.action === 'accept') {
        toast.success('รับออเดอร์แล้ว — แจ้งเตือนลูกค้า: "ขอบคุณที่อุดหนุน โปรดรออาหารสักครู่นะครับ"');
      } else if (payload.action === 'reject') {
        toast.warning('ยกเลิกออเดอร์แล้ว — แจ้งเตือนลูกค้า: "ขออภัยคุณลูกค้า"');
      } else {
        toast.success('อัปเดตสถานะออเดอร์เรียบร้อย');
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  // Upload image helper
  const uploadFile = async (file: File): Promise<string | null> => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      toast.error(json.error || 'อัปโหลดรูปไม่สำเร็จ');
      return null;
    }
    return json.url as string;
  };

  // Direct quick upload photo on a menu card
  const handleQuickImageUpload = async (item: MenuItem, file: File) => {
    setUploadingItemId(item.id);
    try {
      const url = await uploadFile(file);
      if (!url) return;
      const res = await fetch(`/api/admin/menu/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_url: url }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error('บันทึกรูปไม่สำเร็จ');
        return;
      }
      setItems((prev) => prev.map((i) => (i.id === item.id ? json.item : i)));
      toast.success(`อัปเดตรูปเมนู "${item.name}" เรียบร้อยแล้ว`);
    } finally {
      setUploadingItemId(null);
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormName('');
    setFormDesc('');
    setFormPrice('99');
    setFormSpecialPrice('');
    setFormCategory(categories[0]?.id ?? 'cat-signature');
    setFormImageUrl('');
    setFormBadges(['new']);
    setFormSpicy(0);
    setFormAvailable(true);
    setEditorOpen(true);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormDesc(item.description);
    setFormPrice(String(item.price));
    setFormSpecialPrice(item.special_price ? String(item.special_price) : '');
    setFormCategory(item.category_id);
    setFormImageUrl(item.image_url);
    setFormBadges(item.badges ?? []);
    setFormSpicy(item.spicy_level ?? 0);
    setFormAvailable(item.is_available);
    setEditorOpen(true);
  };

  const handleSaveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(formPrice);
    const specialNum = formSpecialPrice.trim() ? Number(formSpecialPrice) : null;
    if (!formName.trim() || !priceNum || priceNum <= 0) {
      toast.error('กรุณากรอกชื่ออาหารและราคาให้ถูกต้อง');
      return;
    }

    setSavingItem(true);
    try {
      const payload = {
        name: formName.trim(),
        description: formDesc.trim(),
        price: priceNum,
        special_price: specialNum && specialNum > 0 ? specialNum : null,
        category_id: formCategory,
        image_url: formImageUrl.trim(),
        badges: formBadges,
        spicy_level: formSpicy,
        is_available: formAvailable,
      };

      const url = editingItem ? `/api/admin/menu/${editingItem.id}` : '/api/admin/menu';
      const method = editingItem ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'บันทึกเมนูไม่สำเร็จ');
        return;
      }
      if (editingItem) {
        setItems((prev) => prev.map((i) => (i.id === editingItem.id ? json.item : i)));
        toast.success(`แก้ไข "${json.item.name}" เรียบร้อย`);
      } else {
        setItems((prev) => [json.item, ...prev]);
        toast.success(`เพิ่มเมนู "${json.item.name}" เรียบร้อย`);
      }
      setEditorOpen(false);
    } finally {
      setSavingItem(false);
    }
  };

  const handleToggleAvailable = async (item: MenuItem) => {
    const res = await fetch(`/api/admin/menu/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_available: !item.is_available }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? json.item : i)));
      toast.success(json.item.is_available ? `เปิดขาย "${item.name}" แล้ว` : `ปิดขาย "${item.name}" ชั่วคราว`);
    }
  };

  const handleDeleteItem = async (item: MenuItem) => {
    if (!window.confirm(`ต้องการลบเมนู "${item.name}" ใช่ไหมครับ?`)) return;
    const res = await fetch(`/api/admin/menu/${item.id}`, { method: 'DELETE' });
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      toast.success(`ลบเมนู "${item.name}" เรียบร้อย`);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setSettings(json.settings);
        toast.success('บันทึกการตั้งค่าร้านเรียบร้อยแล้ว');
      } else {
        toast.error('บันทึกไม่สำเร็จ');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestLine = async () => {
    setTestingLine(true);
    try {
      const res = await fetch('/api/admin/settings', { method: 'POST' });
      const json = await res.json();
      if (res.ok && json.ok) {
        toast.success('ส่งข้อความทดสอบเข้า LINE ของคุณเรียบร้อยแล้ว! เช็ก LINE ได้เลย');
      } else {
        toast.error(`ส่งเข้า LINE ไม่สำเร็จ: ${json.detail || json.error || 'ตรวจสอบ Token'}`);
      }
    } finally {
      setTestingLine(false);
    }
  };

  // Derived stats & filters
  const newOrderCount = orders.filter((o) => o.status === 'new').length;
  const activeOrderCount = orders.filter((o) =>
    ['accepted', 'preparing', 'ready'].includes(o.status)
  ).length;
  const todaySales = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === 'new') return o.status === 'new';
      if (orderFilter === 'active') return ['accepted', 'preparing', 'ready'].includes(o.status);
      if (orderFilter === 'done') return ['completed', 'cancelled'].includes(o.status);
      return true;
    });
  }, [orders, orderFilter]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return items.filter((i) => {
      if (menuCat !== 'all' && i.category_id !== menuCat) return false;
      if (q && !`${i.name} ${i.description}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, menuCat, menuSearch]);

  const toggleBadge = (b: MenuBadge) => {
    setFormBadges((prev) => (prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]));
  };

  return (
    <div className="min-h-screen pb-14">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 glass-bar border-b pt-safe">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center font-serif-brand font-bold text-sm shrink-0"
              style={{
                background: 'linear-gradient(135deg, var(--hero-from), var(--hero-via))',
                color: '#F2D492',
              }}
            >
              MY
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm sm:text-base leading-tight truncate">
                Ma YUAN Admin Console
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                {userEmail}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              title={soundOn ? 'ปิดเสียงเตือนออเดอร์ใหม่' : 'เปิดเสียงเตือนออเดอร์ใหม่'}
              className="h-9 w-9 rounded-full flex items-center justify-center border"
              style={{
                background: soundOn ? 'var(--primary-soft)' : 'var(--bg-card)',
                borderColor: soundOn ? 'var(--primary)' : 'var(--border)',
                color: soundOn ? 'var(--primary)' : 'var(--text-muted)',
              }}
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <ThemeControls />

            <Link
              href="/"
              className="h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-semibold font-display border"
              style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ดูหน้าร้าน</span>
            </Link>

            <form action="/admin/logout" method="post">
              <button
                type="submit"
                className="h-9 px-3 rounded-full flex items-center gap-1 text-xs font-semibold font-display border text-rose-500"
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ออก</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-5 space-y-6">
        {/* KPI Overview */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="luxury-card rounded-2xl p-4">
            <div className="text-xs font-display" style={{ color: 'var(--text-muted)' }}>
              🔔 ออเดอร์รอรับ
            </div>
            <div className="font-display font-bold text-2xl sm:text-3xl mt-1 text-amber-500">
              {newOrderCount}
            </div>
          </div>
          <div className="luxury-card rounded-2xl p-4">
            <div className="text-xs font-display" style={{ color: 'var(--text-muted)' }}>
              👨‍🍳 รับแล้ว / กำลังทำ
            </div>
            <div className="font-display font-bold text-2xl sm:text-3xl mt-1" style={{ color: 'var(--primary)' }}>
              {activeOrderCount}
            </div>
          </div>
          <div className="luxury-card rounded-2xl p-4">
            <div className="text-xs font-display" style={{ color: 'var(--text-muted)' }}>
              💰 ยอดขายสะสม
            </div>
            <div className="font-display font-bold text-2xl sm:text-3xl mt-1">
              ฿{todaySales.toLocaleString()}
            </div>
          </div>
          <div className="luxury-card rounded-2xl p-4">
            <div className="text-xs font-display" style={{ color: 'var(--text-muted)' }}>
              🍽️ เมนูทั้งหมด
            </div>
            <div className="font-display font-bold text-2xl sm:text-3xl mt-1" style={{ color: 'var(--accent)' }}>
              {items.length}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className="shrink-0 btn-luxe px-5 py-2.5 text-sm border"
            style={{
              background: tab === 'orders' ? 'var(--primary)' : 'var(--bg-card)',
              color: tab === 'orders' ? 'var(--primary-fg)' : 'var(--text)',
              borderColor: tab === 'orders' ? 'var(--primary)' : 'var(--border)',
            }}
          >
            <Bell className="w-4 h-4" />
            <span>ออเดอร์สด</span>
            {newOrderCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-400 text-stone-950">
                {newOrderCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('menu')}
            className="shrink-0 btn-luxe px-5 py-2.5 text-sm border"
            style={{
              background: tab === 'menu' ? 'var(--primary)' : 'var(--bg-card)',
              color: tab === 'menu' ? 'var(--primary-fg)' : 'var(--text)',
              borderColor: tab === 'menu' ? 'var(--primary)' : 'var(--border)',
            }}
          >
            <UtensilsCrossed className="w-4 h-4" />
            <span>จัดการเมนู &amp; อัปโหลดรูป ({items.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('settings')}
            className="shrink-0 btn-luxe px-5 py-2.5 text-sm border"
            style={{
              background: tab === 'settings' ? 'var(--primary)' : 'var(--bg-card)',
              color: tab === 'settings' ? 'var(--primary-fg)' : 'var(--text)',
              borderColor: tab === 'settings' ? 'var(--primary)' : 'var(--border)',
            }}
          >
            <Settings className="w-4 h-4" />
            <span>ตั้งค่าร้าน &amp; LINE</span>
          </button>
        </div>

        {/* ==================== TAB 1: LIVE ORDERS ==================== */}
        {tab === 'orders' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `ทั้งหมด (${orders.length})` },
                  { id: 'new', label: `🔔 รอรับ (${newOrderCount})` },
                  { id: 'active', label: `👨‍🍳 กำลังทำ (${activeOrderCount})` },
                  { id: 'done', label: 'เสร็จสิ้น/ยกเลิก' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOrderFilter(f.id as typeof orderFilter)}
                    className="px-3.5 py-1.5 rounded-full text-xs font-semibold font-display border transition"
                    style={{
                      background: orderFilter === f.id ? 'var(--primary-soft)' : 'var(--bg-card)',
                      borderColor: orderFilter === f.id ? 'var(--primary)' : 'var(--border)',
                      color: orderFilter === f.id ? 'var(--primary)' : 'var(--text)',
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => fetchOrders(false)}
                className="btn-luxe px-3.5 py-1.5 text-xs border"
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border)' }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>รีเฟรช</span>
              </button>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="luxury-card rounded-3xl p-12 text-center space-y-2">
                <Bell className="w-10 h-10 mx-auto opacity-30" />
                <p className="font-display font-semibold">ยังไม่มีออเดอร์ในหมวดนี้</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  ระบบตรวจสอบออเดอร์ใหม่ให้อัตโนมัติทุก 4 วินาที และแจ้งเข้า LINE ทันทีที่มีลูกค้าสั่ง
                </p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {filteredOrders.map((order) => {
                  const meta = STATUS_META[order.status];
                  const isBusy = busyOrderId === order.id;

                  return (
                    <div
                      key={order.id}
                      className="luxury-card rounded-3xl p-5 flex flex-col justify-between gap-4"
                      style={{
                        borderColor: order.status === 'new' ? 'var(--accent)' : 'var(--border)',
                        borderWidth: order.status === 'new' ? '2px' : '1px',
                      }}
                    >
                      <div className="space-y-3">
                        {/* Order Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-display font-bold text-lg">
                              {order.order_number}
                            </div>
                            <div className="text-xs flex items-center gap-1.5 mt-0.5" style={{ color: 'var(--text-muted)' }}>
                              <Clock className="w-3 h-3" />
                              <span>
                                {new Date(order.created_at).toLocaleString('th-TH', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  day: '2-digit',
                                  month: 'short',
                                })}
                              </span>
                              <span>·</span>
                              <span>{order.order_type === 'pickup' ? 'รับที่ร้าน' : 'จัดส่ง'}</span>
                              {order.pickup_time && <span>({order.pickup_time})</span>}
                            </div>
                          </div>
                          <span
                            className="px-3 py-1 rounded-full text-xs font-bold font-display shrink-0"
                            style={{ background: meta.bg, color: meta.fg }}
                          >
                            {meta.label}
                          </span>
                        </div>

                        {/* Customer Info */}
                        <div
                          className="rounded-2xl p-3 text-xs space-y-1"
                          style={{ background: 'var(--bg-subtle)' }}
                        >
                          <div className="font-display font-semibold text-sm flex items-center justify-between">
                            <span>👤 {order.customer_name}</span>
                            <a
                              href={`tel:${order.customer_phone}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold"
                              style={{ color: 'var(--primary)' }}
                            >
                              <Phone className="w-3 h-3" /> {order.customer_phone}
                            </a>
                          </div>
                          {order.customer_address && (
                            <div className="flex items-start gap-1.5" style={{ color: 'var(--text-muted)' }}>
                              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>{order.customer_address}</span>
                            </div>
                          )}
                          {order.note && (
                            <div style={{ color: 'var(--accent)' }}>📝 หมายเหตุ: {order.note}</div>
                          )}
                        </div>

                        {/* Items list */}
                        <div className="space-y-1.5 text-sm">
                          {order.items.map((line) => (
                            <div key={line.id} className="flex justify-between gap-2">
                              <div>
                                <span className="font-medium">{line.name}</span>{' '}
                                <span className="font-bold" style={{ color: 'var(--primary)' }}>
                                  ×{line.qty}
                                </span>
                                {line.note && (
                                  <div className="text-[11px]" style={{ color: 'var(--accent)' }}>
                                    — {line.note}
                                  </div>
                                )}
                              </div>
                              <span className="font-semibold shrink-0">
                                ฿{(line.price * line.qty).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Total */}
                        <div
                          className="pt-2.5 border-t flex items-center justify-between font-display font-bold text-base"
                          style={{ borderColor: 'var(--border)' }}
                        >
                          <span>ยอดสุทธิ {order.discount > 0 ? `(ลด ฿${order.discount})` : ''}</span>
                          <span style={{ color: 'var(--primary)' }}>
                            ฿{order.total.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* ACTION BUTTONS */}
                      <div className="pt-1">
                        {order.status === 'new' && (
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOrderAction(order.id, { action: 'accept' })}
                              className="btn-luxe py-3 px-4 text-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-md disabled:opacity-60"
                            >
                              {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                              <span>รับออเดอร์</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectModalOrder(order);
                                setRejectReason('');
                              }}
                              className="btn-luxe py-3 px-4 text-sm bg-rose-600 hover:bg-rose-700 text-white shadow-md disabled:opacity-60"
                            >
                              <X className="w-4 h-4" />
                              <span>ไม่รับ / ยกเลิก</span>
                            </button>
                          </div>
                        )}

                        {order.status === 'accepted' && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOrderAction(order.id, { status: 'preparing' })}
                              className="btn-luxe btn-luxe-primary flex-1 py-2.5 text-xs sm:text-sm"
                            >
                              <ChefHat className="w-4 h-4" /> เริ่มปรุงอาหาร
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOrderAction(order.id, { status: 'ready' })}
                              className="btn-luxe flex-1 py-2.5 text-xs sm:text-sm bg-emerald-600 text-white"
                            >
                              <CheckCircle2 className="w-4 h-4" /> อาหารพร้อมแล้ว
                            </button>
                          </div>
                        )}

                        {order.status === 'preparing' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleOrderAction(order.id, { status: 'ready' })}
                            className="btn-luxe w-full py-2.5 text-sm bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <CheckCircle2 className="w-4 h-4" /> อาหารพร้อมเสิร์ฟ / จัดส่งแล้ว
                          </button>
                        )}

                        {order.status === 'ready' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleOrderAction(order.id, { status: 'completed' })}
                            className="btn-luxe btn-luxe-primary w-full py-2.5 text-sm"
                          >
                            🎉 ปิดออเดอร์ (ส่งมอบเสร็จสิ้น)
                          </button>
                        )}

                        {(order.status === 'accepted' || order.status === 'cancelled') && order.customer_message && (
                          <p className="mt-2 text-[11px] text-center" style={{ color: 'var(--text-muted)' }}>
                            ข้อความที่ส่งถึงลูกค้า: &ldquo;{order.customer_message}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ==================== TAB 2: MENU MANAGER & IMAGE UPLOAD ==================== */}
        {tab === 'menu' && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <div className="flex flex-1 gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  <input
                    type="search"
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder="ค้นหาเมนูที่ต้องการแก้ไขหรือเปลี่ยนรูป..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-full text-sm border outline-none"
                    style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
                <select
                  value={menuCat}
                  onChange={(e) => setMenuCat(e.target.value)}
                  className="px-3.5 py-2.5 rounded-full text-xs sm:text-sm border outline-none font-display"
                  style={{ background: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  <option value="all">ทุกหมวด ({items.length})</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={openCreateModal}
                className="btn-luxe btn-luxe-primary px-5 py-2.5 text-sm shadow-md shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มเมนูใหม่</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMenu.map((item) => {
                const isUploading = uploadingItemId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`luxury-card rounded-2xl overflow-hidden flex flex-col ${!item.is_available ? 'opacity-65' : ''}`}
                  >
                    <div className="relative h-40 w-full overflow-hidden">
                      <FoodImage src={item.image_url} alt={item.name} className="w-full h-full" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

                      {/* Direct Photo Upload Button on card */}
                      <label className="absolute bottom-2.5 right-2.5 cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold font-display bg-black/70 hover:bg-black/85 text-white backdrop-blur-md transition">
                        {isUploading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Camera className="w-3.5 h-3.5 text-amber-300" />
                        )}
                        <span>{isUploading ? 'กำลังอัปโหลด...' : 'อัปโหลดรูป'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={isUploading}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleQuickImageUpload(item, f);
                            e.target.value = '';
                          }}
                        />
                      </label>

                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-black/65 text-white backdrop-blur-sm">
                        {catMap.get(item.category_id)?.name ?? 'เมนู'}
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display font-bold text-sm leading-snug line-clamp-2">
                            {item.name}
                          </h3>
                          <span className="font-display font-bold text-base shrink-0" style={{ color: 'var(--primary)' }}>
                            ฿{item.special_price ?? item.price}
                          </span>
                        </div>
                        <p className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                          {item.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="flex-1 btn-luxe py-2 text-xs border"
                          style={{ background: 'var(--bg-subtle)', borderColor: 'var(--border)' }}
                        >
                          <Pencil className="w-3.5 h-3.5" /> แก้ไข
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleAvailable(item)}
                          className="btn-luxe px-3 py-2 text-xs border"
                          style={{
                            background: item.is_available ? 'var(--primary-soft)' : 'var(--bg-subtle)',
                            borderColor: item.is_available ? 'var(--primary)' : 'var(--border)',
                            color: item.is_available ? 'var(--primary)' : 'var(--text-muted)',
                          }}
                          title={item.is_available ? 'กำลังเปิดขาย (คลิกเพื่อปิดชั่วคราว)' : 'ปิดขายอยู่ (คลิกเพื่อเปิดขาย)'}
                        >
                          {item.is_available ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          <span>{item.is_available ? 'ขายอยู่' : 'หมด'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item)}
                          aria-label="ลบเมนู"
                          className="p-2 rounded-full text-rose-500 hover:bg-rose-500/10 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ==================== TAB 3: SHOP SETTINGS & LINE ==================== */}
        {tab === 'settings' && (
          <section className="grid md:grid-cols-12 gap-5">
            <form
              onSubmit={handleSaveSettings}
              className="md:col-span-7 luxury-card rounded-3xl p-6 space-y-4"
            >
              <h2 className="font-display font-bold text-lg">ตั้งค่าข้อมูลร้าน</h2>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold font-display mb-1">ชื่อร้าน</label>
                  <input
                    type="text"
                    value={settings.shop_name}
                    onChange={(e) => setSettings({ ...settings, shop_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold font-display mb-1">เบอร์โทรร้าน</label>
                  <input
                    type="text"
                    value={settings.phone}
                    onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold font-display mb-1">สโลแกนหน้าแรก</label>
                <input
                  type="text"
                  value={settings.shop_tagline}
                  onChange={(e) => setSettings({ ...settings, shop_tagline: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                  style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold font-display mb-1">คำอธิบายร้าน</label>
                <textarea
                  rows={2}
                  value={settings.shop_description}
                  onChange={(e) => setSettings({ ...settings, shop_description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none resize-none"
                  style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold font-display mb-1">ที่อยู่ร้าน</label>
                <input
                  type="text"
                  value={settings.address}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                  style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold font-display mb-1">LINE ID ร้าน (แสดงบนปุ่มติดต่อ)</label>
                  <input
                    type="text"
                    value={settings.line_id ?? ''}
                    onChange={(e) => setSettings({ ...settings, line_id: e.target.value })}
                    placeholder="เช่น @mayuan"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold font-display mb-1">ลิงก์ติดต่อ LINE (เช่น https://lin.ee/...)</label>
                  <input
                    type="url"
                    value={settings.line_url ?? ''}
                    onChange={(e) => setSettings({ ...settings, line_url: e.target.value })}
                    placeholder="https://line.me/R/ti/p/@mayuan"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold font-display mb-1">เวลาเปิด</label>
                  <input
                    type="time"
                    value={settings.open_time}
                    onChange={(e) => setSettings({ ...settings, open_time: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold font-display mb-1">เวลาปิด</label>
                  <input
                    type="time"
                    value={settings.close_time}
                    onChange={(e) => setSettings({ ...settings, close_time: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                    style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={settings.is_force_closed}
                  onChange={(e) => setSettings({ ...settings, is_force_closed: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600"
                />
                <span>ปิดรับออเดอร์ชั่วคราว (แสดงสถานะร้านปิดบนหน้าเว็บ)</span>
              </label>

              <button
                type="submit"
                disabled={savingSettings}
                className="btn-luxe btn-luxe-primary px-6 py-3 text-sm"
              >
                {savingSettings ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
              </button>
            </form>

            {/* LINE Integration Panel */}
            <div className="md:col-span-5 space-y-4">
              <div className="luxury-card rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-base">เชื่อมต่อ LINE Messaging API</h3>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold font-display ${
                      lineConfigured ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'
                    }`}
                  >
                    {lineConfigured ? '● เชื่อมต่อแล้ว' : 'ยังไม่ตั้งค่า'}
                  </span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  ทุกครั้งที่ลูกค้ากดสั่งอาหาร ระบบจะส่งการ์ดออเดอร์เข้า LINE ของคุณทันที และเมื่อคุณกด{' '}
                  <strong style={{ color: 'var(--text)' }}>รับออเดอร์</strong> หรือ{' '}
                  <strong style={{ color: 'var(--text)' }}>ไม่รับ</strong> หน้าจอมือถือของลูกค้าจะแจ้งเตือนทันทีครับ
                </p>
                <button
                  type="button"
                  disabled={testingLine || !lineConfigured}
                  onClick={handleTestLine}
                  className="btn-luxe w-full py-3 text-sm bg-[#06C755] hover:bg-[#05b34c] text-white shadow-md disabled:opacity-50"
                >
                  {testingLine ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>ทดสอบส่งข้อความเข้า LINE ตอนนี้</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* REJECT ORDER MODAL */}
      {rejectModalOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
          onClick={() => setRejectModalOrder(null)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 space-y-4 animate-slide-up"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-bold text-lg text-rose-500">
              ยืนยันไม่รับ / ยกเลิกออเดอร์ {rejectModalOrder.order_number}
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              หน้าจอลูกค้าจะแจ้งเตือนทันทีว่า: <strong>&ldquo;ขออภัยคุณลูกค้า&rdquo;</strong>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {['วัตถุดิบหมดชั่วคราว', 'คิวอาหารเต็มชั่วคราว', 'ร้านใกล้ปิดบริการ'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRejectReason(r)}
                  className="px-3 py-1 rounded-full text-xs border"
                  style={{
                    background: rejectReason === r ? 'var(--primary-soft)' : 'var(--bg-subtle)',
                    borderColor: rejectReason === r ? 'var(--primary)' : 'var(--border)',
                  }}
                >
                  {r}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="เหตุผลเพิ่มเติม (ไม่บังคับ — เว้นว่างได้)"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
              style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <div className="grid grid-cols-2 gap-2.5 pt-1 pb-safe">
              <button
                type="button"
                onClick={() => setRejectModalOrder(null)}
                className="btn-luxe py-2.5 text-sm border"
                style={{ borderColor: 'var(--border)' }}
              >
                ปิดหน้าต่าง
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = rejectModalOrder;
                  setRejectModalOrder(null);
                  await handleOrderAction(target.id, {
                    action: 'reject',
                    reason: rejectReason,
                  });
                }}
                className="btn-luxe py-2.5 text-sm bg-rose-600 hover:bg-rose-700 text-white"
              >
                ยืนยันไม่รับออเดอร์
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT MENU ITEM MODAL WITH IMAGE UPLOAD */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
          onClick={() => setEditorOpen(false)}
        >
          <form
            onSubmit={handleSaveMenuItem}
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 space-y-4 animate-slide-up"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">
                {editingItem ? 'แก้ไขเมนูอาหาร' : 'เพิ่มเมนูอาหารใหม่'}
              </h3>
              <button type="button" onClick={() => setEditorOpen(false)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Image Upload Box */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold font-display">รูปภาพอาหาร</label>
              <div className="relative h-44 rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
                <FoodImage src={formImageUrl} alt={formName || 'Preview'} className="w-full h-full" />
                <label className="absolute inset-0 bg-black/35 hover:bg-black/50 transition cursor-pointer flex flex-col items-center justify-center text-white gap-1.5">
                  {uploadingModalImg ? (
                    <Loader2 className="w-7 h-7 animate-spin" />
                  ) : (
                    <Upload className="w-7 h-7 text-amber-300" />
                  )}
                  <span className="text-xs font-display font-semibold px-3 py-1 rounded-full bg-black/60 backdrop-blur-sm">
                    {uploadingModalImg ? 'กำลังอัปโหลดและปรับขนาดรูป...' : 'แตะเพื่ออัปโหลดรูปจากเครื่อง / ถ่ายรูป'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingModalImg}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingModalImg(true);
                      const url = await uploadFile(f);
                      if (url) {
                        setFormImageUrl(url);
                        toast.success('อัปโหลดรูปอาหารเรียบร้อย');
                      }
                      setUploadingModalImg(false);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <input
                type="text"
                value={formImageUrl}
                onChange={(e) => setFormImageUrl(e.target.value)}
                placeholder="หรือวางลิงก์รูปภาพ URL (https://...)"
                className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold font-display mb-1">ชื่อเมนู *</label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="เช่น ข้าวกะเพราเนื้อวากิว ไข่ดาวเป็ด"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold font-display mb-1">คำอธิบาย</label>
              <textarea
                rows={2}
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                placeholder="วัตถุดิบ จุดเด่น รสชาติ..."
                className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none resize-none"
                style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold font-display mb-1">ราคาปกติ (฿) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={formPrice}
                  onChange={(e) => setFormPrice(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                  style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold font-display mb-1">ราคาลดพิเศษ</label>
                <input
                  type="number"
                  min={0}
                  value={formSpecialPrice}
                  onChange={(e) => setFormSpecialPrice(e.target.value)}
                  placeholder="ไม่บังคับ"
                  className="w-full px-3 py-2.5 rounded-xl text-sm border outline-none"
                  style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold font-display mb-1">ระดับความเผ็ด</label>
                <select
                  value={formSpicy}
                  onChange={(e) => setFormSpicy(Number(e.target.value) as 0 | 1 | 2 | 3)}
                  className="w-full px-2.5 py-2.5 rounded-xl text-sm border outline-none"
                  style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  <option value={0}>ไม่เผ็ด</option>
                  <option value={1}>🌶️ เผ็ดน้อย</option>
                  <option value={2}>🌶️🌶️ กลาง</option>
                  <option value={3}>🌶️🌶️🌶️ แซ่บ</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold font-display mb-1">หมวดหมู่</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none"
                style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold font-display mb-1.5">ป้ายกำกับ</label>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'signature', label: '👑 Signature' },
                    { id: 'hot', label: '🔥 ขายดี' },
                    { id: 'new', label: '✨ เมนูใหม่' },
                  ] as const
                ).map((b) => {
                  const active = formBadges.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => toggleBadge(b.id)}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold font-display border"
                      style={{
                        background: active ? 'var(--primary)' : 'var(--bg-subtle)',
                        color: active ? 'var(--primary-fg)' : 'var(--text)',
                        borderColor: active ? 'var(--primary)' : 'var(--border)',
                      }}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={formAvailable}
                onChange={(e) => setFormAvailable(e.target.checked)}
                className="w-4 h-4 accent-emerald-600"
              />
              <span>เปิดขายเมนูนี้บนหน้าร้าน</span>
            </label>

            <div className="flex gap-2.5 pt-2 pb-safe">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="btn-luxe flex-1 py-3 text-sm border"
                style={{ borderColor: 'var(--border)' }}
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={savingItem}
                className="btn-luxe btn-luxe-primary flex-1 py-3 text-sm shadow-md"
              >
                {savingItem ? 'กำลังบันทึก...' : editingItem ? 'บันทึกการแก้ไข' : 'เพิ่มเมนูเลย'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

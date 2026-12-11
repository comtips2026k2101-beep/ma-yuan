import 'server-only';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import type {
  MenuItem,
  OrderRecord,
  OrderStatus,
  ShopSettings,
  StoreDatabase,
} from './types';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_MENU_ITEMS,
  DEFAULT_PROMOTIONS,
  DEFAULT_REVIEWS,
  DEFAULT_SETTINGS,
} from './menu-seed';

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');
const CLOUD_BUCKET = 'app-data';
const CLOUD_KEY = 'store.json';

function createDefaultDb(): StoreDatabase {
  return {
    settings: { ...DEFAULT_SETTINGS },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    items: DEFAULT_MENU_ITEMS.map((i) => ({ ...i })),
    promotions: DEFAULT_PROMOTIONS.map((p) => ({ ...p })),
    reviews: DEFAULT_REVIEWS.map((r) => ({ ...r })),
    orders: [],
  };
}

function normalizeDb(parsed: Partial<StoreDatabase>): StoreDatabase {
  const defaults = createDefaultDb();
  return {
    settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
    categories: parsed.categories?.length ? parsed.categories : defaults.categories,
    items: parsed.items?.length ? parsed.items : defaults.items,
    promotions: parsed.promotions ?? defaults.promotions,
    reviews: parsed.reviews ?? defaults.reviews,
    orders: Array.isArray(parsed.orders) ? parsed.orders : [],
  };
}

function getSupabaseStorageClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function readLocalFile(): StoreDatabase | null {
  try {
    if (!fs.existsSync(DATA_FILE)) return null;
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return normalizeDb(JSON.parse(raw) as Partial<StoreDatabase>);
  } catch {
    return null;
  }
}

function writeLocalFile(db: StoreDatabase) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch {
    // On read-only serverless filesystems (e.g. Vercel), local write is skipped safely
  }
}

async function loadStore(): Promise<StoreDatabase> {
  const sb = getSupabaseStorageClient();
  if (sb) {
    try {
      const { data, error } = await sb.storage.from(CLOUD_BUCKET).download(CLOUD_KEY);
      if (!error && data) {
        const text = await data.text();
        return normalizeDb(JSON.parse(text) as Partial<StoreDatabase>);
      }
      // First-time initialization: seed cloud from existing local file or defaults
      const initial = readLocalFile() ?? createDefaultDb();
      await saveStore(initial);
      return initial;
    } catch {
      // Fallback to local if network hiccups
    }
  }

  const local = readLocalFile();
  if (local) return local;
  const fresh = createDefaultDb();
  writeLocalFile(fresh);
  return fresh;
}

async function saveStore(db: StoreDatabase): Promise<void> {
  writeLocalFile(db);
  const sb = getSupabaseStorageClient();
  if (sb) {
    const payload = Buffer.from(JSON.stringify(db, null, 2), 'utf8');
    const { error } = await sb.storage.from(CLOUD_BUCKET).upload(CLOUD_KEY, payload, {
      contentType: 'application/json',
      upsert: true,
    });
    if (error && /bucket not found/i.test(error.message)) {
      await sb.storage.createBucket(CLOUD_BUCKET, { public: false });
      await sb.storage.from(CLOUD_BUCKET).upload(CLOUD_KEY, payload, {
        contentType: 'application/json',
        upsert: true,
      });
    }
  }
}

export async function getStoreData(): Promise<StoreDatabase> {
  return loadStore();
}

export function getShopOpenStatus(settings: ShopSettings) {
  if (settings.is_force_closed) {
    return { isOpen: false, label: 'ปิดรับออเดอร์ชั่วคราว' };
  }
  const bkkNow = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'Asia/Bangkok' })
  );
  const nowMin = bkkNow.getHours() * 60 + bkkNow.getMinutes();
  const [oh, om] = (settings.open_time || '08:00').split(':').map(Number);
  const [ch, cm] = (settings.close_time || '21:00').split(':').map(Number);
  const openMin = oh * 60 + om;
  const closeMin = ch * 60 + cm;

  if (nowMin >= openMin && nowMin < closeMin) {
    return {
      isOpen: true,
      label: `เปิดรับออเดอร์ (ถึง ${settings.close_time} น.)`,
    };
  }
  return {
    isOpen: false,
    label: `เปิด ${settings.open_time} – ${settings.close_time} น.`,
  };
}

export function generateOrderNumber(existingOrders: OrderRecord[]): string {
  const bkkNow = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'Asia/Bangkok' })
  );
  const y = bkkNow.getFullYear();
  const m = String(bkkNow.getMonth() + 1).padStart(2, '0');
  const d = String(bkkNow.getDate()).padStart(2, '0');
  const prefix = `MY-${y}${m}${d}`;
  const todayCount = existingOrders.filter((o) =>
    o.order_number.startsWith(prefix)
  ).length;
  return `${prefix}-${String(todayCount + 1).padStart(3, '0')}`;
}

export async function createOrderRecord(
  input: Omit<OrderRecord, 'id' | 'order_number' | 'created_at' | 'updated_at'>
): Promise<OrderRecord> {
  const db = await loadStore();
  const now = new Date().toISOString();
  const order: OrderRecord = {
    ...input,
    id: crypto.randomUUID(),
    order_number: generateOrderNumber(db.orders),
    created_at: now,
    updated_at: now,
  };
  db.orders.unshift(order);
  await saveStore(db);
  return order;
}

export async function updateOrderNotify(
  id: string,
  notify_status: string,
  notify_log: Array<Record<string, unknown>>
): Promise<OrderRecord | null> {
  const db = await loadStore();
  const idx = db.orders.findIndex((o) => o.id === id);
  if (idx === -1) return null;
  db.orders[idx] = {
    ...db.orders[idx],
    notify_status,
    notify_log,
    updated_at: new Date().toISOString(),
  };
  await saveStore(db);
  return db.orders[idx];
}

export async function getOrderByNumber(orderNumber: string): Promise<OrderRecord | null> {
  const db = await loadStore();
  return (
    db.orders.find(
      (o) =>
        o.order_number.toLowerCase() === orderNumber.toLowerCase() || o.id === orderNumber
    ) ?? null
  );
}

export async function listOrders(): Promise<OrderRecord[]> {
  const db = await loadStore();
  return db.orders;
}

export async function updateOrderStatusRecord(
  idOrNumber: string,
  status: OrderStatus,
  options?: { customer_message?: string; cancel_reason?: string }
): Promise<OrderRecord | null> {
  const db = await loadStore();
  const idx = db.orders.findIndex(
    (o) => o.id === idOrNumber || o.order_number === idOrNumber
  );
  if (idx === -1) return null;

  let customer_message = options?.customer_message ?? db.orders[idx].customer_message ?? null;
  if (status === 'accepted') {
    customer_message = 'ขอบคุณที่อุดหนุน โปรดรออาหารสักครู่นะครับ';
  } else if (status === 'cancelled') {
    customer_message = options?.cancel_reason
      ? `ขออภัยคุณลูกค้า (${options.cancel_reason})`
      : 'ขออภัยคุณลูกค้า';
  } else if (status === 'preparing') {
    customer_message = 'เชฟกำลังปรุงอาหารสดใหม่ให้คุณอยู่ครับ';
  } else if (status === 'ready') {
    customer_message =
      db.orders[idx].order_type === 'pickup'
        ? 'อาหารพร้อมแล้วครับ สามารถมารับที่ร้านได้เลย'
        : 'อาหารพร้อมแล้ว กำลังจัดส่งถึงมือคุณครับ';
  } else if (status === 'completed') {
    customer_message = 'ขอบคุณที่อุดหนุน Ma YUAN หวังว่าจะได้ดูแลมื้อต่อไปนะครับ';
  }

  db.orders[idx] = {
    ...db.orders[idx],
    status,
    customer_message,
    cancel_reason:
      status === 'cancelled' ? options?.cancel_reason ?? null : db.orders[idx].cancel_reason,
    updated_at: new Date().toISOString(),
  };
  await saveStore(db);
  return db.orders[idx];
}

export async function createMenuItemRecord(
  data: Omit<MenuItem, 'id' | 'sort_order'>
): Promise<MenuItem> {
  const db = await loadStore();
  const maxOrder = db.items.reduce((m, i) => Math.max(m, i.sort_order), 0);
  const item: MenuItem = {
    ...data,
    id: `item-${crypto.randomUUID().slice(0, 8)}`,
    sort_order: maxOrder + 1,
  };
  db.items.unshift(item);
  await saveStore(db);
  return item;
}

export async function updateMenuItemRecord(
  id: string,
  patch: Partial<MenuItem>
): Promise<MenuItem | null> {
  const db = await loadStore();
  const idx = db.items.findIndex((i) => i.id === id);
  if (idx === -1) return null;
  db.items[idx] = { ...db.items[idx], ...patch, id };
  await saveStore(db);
  return db.items[idx];
}

export async function deleteMenuItemRecord(id: string): Promise<boolean> {
  const db = await loadStore();
  const prevLen = db.items.length;
  db.items = db.items.filter((i) => i.id !== id);
  if (db.items.length === prevLen) return false;
  await saveStore(db);
  return true;
}

export async function updateShopSettingsRecord(
  patch: Partial<ShopSettings>
): Promise<ShopSettings> {
  const db = await loadStore();
  db.settings = { ...db.settings, ...patch };
  await saveStore(db);
  return db.settings;
}

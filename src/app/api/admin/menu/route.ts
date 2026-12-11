import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth-guard';
import { createMenuItemRecord, getStoreData } from '@/lib/store-db';
import type { MenuBadge } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getStoreData();
  return NextResponse.json({
    ok: true,
    categories: db.categories,
    items: db.items,
  });
}

export async function POST(req: NextRequest) {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    description?: string;
    price?: number;
    special_price?: number | null;
    category_id?: string;
    image_url?: string;
    badges?: MenuBadge[];
    spicy_level?: 0 | 1 | 2 | 3;
    is_available?: boolean;
  };

  if (!body.name?.trim() || typeof body.price !== 'number' || body.price <= 0) {
    return NextResponse.json({ error: 'กรุณาระบุชื่อเมนูและราคาให้ถูกต้อง' }, { status: 400 });
  }

  const db = await getStoreData();
  const categoryId = body.category_id || db.categories[0]?.id || 'cat-signature';

  const item = await createMenuItemRecord({
    category_id: categoryId,
    name: body.name.trim(),
    description: body.description?.trim() ?? '',
    price: Math.round(body.price),
    special_price:
      typeof body.special_price === 'number' && body.special_price > 0
        ? Math.round(body.special_price)
        : null,
    image_url:
      body.image_url?.trim() ||
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80',
    badges: Array.isArray(body.badges) ? body.badges : ['new'],
    spicy_level: body.spicy_level ?? 0,
    is_available: body.is_available ?? true,
  });

  return NextResponse.json({ ok: true, item });
}

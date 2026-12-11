import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth-guard';
import { deleteMenuItemRecord, updateMenuItemRecord } from '@/lib/store-db';
import type { MenuItem } from '@/lib/types';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as Partial<MenuItem>;

  const patch: Partial<MenuItem> = {};
  if (typeof body.name === 'string') patch.name = body.name.trim();
  if (typeof body.description === 'string') patch.description = body.description.trim();
  if (typeof body.price === 'number' && body.price > 0) patch.price = Math.round(body.price);
  if (body.special_price === null) patch.special_price = null;
  else if (typeof body.special_price === 'number' && body.special_price > 0) {
    patch.special_price = Math.round(body.special_price);
  }
  if (typeof body.category_id === 'string') patch.category_id = body.category_id;
  if (typeof body.image_url === 'string') patch.image_url = body.image_url.trim();
  if (Array.isArray(body.badges)) patch.badges = body.badges;
  if (typeof body.spicy_level === 'number') patch.spicy_level = body.spicy_level;
  if (typeof body.is_available === 'boolean') patch.is_available = body.is_available;

  const updated = await updateMenuItemRecord(id, patch);
  if (!updated) {
    return NextResponse.json({ error: 'ไม่พบเมนูนี้' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, item: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const ok = await deleteMenuItemRecord(id);
  if (!ok) return NextResponse.json({ error: 'ไม่พบเมนูนี้' }, { status: 404 });
  return NextResponse.json({ ok: true });
}

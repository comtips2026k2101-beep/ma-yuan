import { NextResponse } from 'next/server';
import { getShopOpenStatus, getStoreData } from '@/lib/store-db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await getStoreData();
  const status = getShopOpenStatus(db.settings);
  return NextResponse.json({
    settings: db.settings,
    status,
    categories: db.categories.filter((c) => c.is_active).sort((a, b) => a.sort_order - b.sort_order),
    items: db.items.filter((i) => i.is_available).sort((a, b) => a.sort_order - b.sort_order),
    promotions: db.promotions.filter((p) => p.is_active),
    reviews: db.reviews.filter((r) => r.is_visible),
  });
}

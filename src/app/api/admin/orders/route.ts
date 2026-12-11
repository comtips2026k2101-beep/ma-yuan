import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth-guard';
import { listOrders } from '@/lib/store-db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ ok: true, orders: await listOrders() });
}

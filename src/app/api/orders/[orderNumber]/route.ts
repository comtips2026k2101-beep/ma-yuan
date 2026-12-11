import { NextRequest, NextResponse } from 'next/server';
import { getOrderByNumber } from '@/lib/store-db';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;
  const order = await getOrderByNumber(orderNumber);
  if (!order) {
    return NextResponse.json({ error: 'ไม่พบหมายเลขออเดอร์นี้' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, order });
}

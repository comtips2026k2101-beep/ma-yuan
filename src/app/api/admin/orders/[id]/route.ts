import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth-guard';
import { updateOrderStatusRecord } from '@/lib/store-db';
import { sendLineNotification } from '@/lib/line';
import type { OrderStatus } from '@/lib/types';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as {
    action?: 'accept' | 'reject';
    status?: OrderStatus;
    reason?: string;
  };

  let targetStatus: OrderStatus | undefined = body.status;
  if (body.action === 'accept') targetStatus = 'accepted';
  if (body.action === 'reject') targetStatus = 'cancelled';

  const allowed: OrderStatus[] = [
    'new',
    'accepted',
    'preparing',
    'ready',
    'completed',
    'cancelled',
  ];
  if (!targetStatus || !allowed.includes(targetStatus)) {
    return NextResponse.json({ error: 'สถานะไม่ถูกต้อง' }, { status: 400 });
  }

  const updated = await updateOrderStatusRecord(id, targetStatus, {
    cancel_reason: body.reason?.trim() || undefined,
  });

  if (!updated) {
    return NextResponse.json({ error: 'ไม่พบออเดอร์นี้' }, { status: 404 });
  }

  // Send concise status update log to owner's LINE for accept/reject
  if (targetStatus === 'accepted') {
    void sendLineNotification(
      `✅ รับออเดอร์ ${updated.order_number} แล้ว (${updated.customer_name})\nแจ้งลูกค้าแล้ว: "ขอบคุณที่อุดหนุน โปรดรออาหารสักครู่นะครับ"`
    );
  } else if (targetStatus === 'cancelled') {
    void sendLineNotification(
      `❌ ยกเลิกออเดอร์ ${updated.order_number} (${updated.customer_name})${updated.cancel_reason ? `\nเหตุผล: ${updated.cancel_reason}` : ''}\nแจ้งลูกค้าแล้ว: "${updated.customer_message}"`
    );
  }

  return NextResponse.json({ ok: true, order: updated });
}

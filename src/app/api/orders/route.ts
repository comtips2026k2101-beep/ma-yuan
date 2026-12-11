import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { orderSchema } from '@/lib/schemas';
import { sendLineOrderFlex } from '@/lib/line';
import { sendOrderEmail } from '@/lib/email';
import { createOrderRecord, getStoreData, updateOrderNotify } from '@/lib/store-db';

const hits = new Map<string, { count: number; resetAt: number }>();
function rateLimit(ip: string, max = 15, windowMs = 60_000) {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count++;
  return true;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'unknown';
  if (!rateLimit(ip)) {
    return NextResponse.json({ error: 'คำขอมากเกินไป กรุณารอสักครู่' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ครบถ้วน';
    return NextResponse.json({ error: firstIssue, details: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const db = await getStoreData();

  // Verify real prices and availability from server store
  const itemMap = new Map(db.items.map((i) => [i.id, i]));
  const orderLines = [];

  for (const line of data.items) {
    const found = itemMap.get(line.item_id);
    if (!found) {
      return NextResponse.json({ error: 'พบเมนูที่ไม่ถูกต้องในตะกร้า' }, { status: 400 });
    }
    if (!found.is_available) {
      return NextResponse.json({ error: `ขออภัย เมนู "${found.name}" หมดชั่วคราว` }, { status: 400 });
    }
    orderLines.push({
      id: crypto.randomUUID(),
      item_id: found.id,
      name: found.name,
      price: Number(found.special_price ?? found.price),
      qty: line.qty,
      note: line.note?.trim() || null,
      image_url: found.image_url,
    });
  }

  const subtotal = orderLines.reduce((sum, l) => sum + l.price * l.qty, 0);
  let discount = 0;
  let appliedCode: string | null = null;

  if (data.coupon_code?.trim()) {
    const codeUpper = data.coupon_code.trim().toUpperCase();
    const promo = db.promotions.find((p) => p.is_active && p.code.toUpperCase() === codeUpper);
    if (promo && subtotal >= (promo.min_total ?? 0)) {
      discount =
        promo.discount_type === 'percent'
          ? Math.floor(subtotal * (promo.discount_value / 100))
          : Number(promo.discount_value);
      discount = Math.min(discount, subtotal);
      appliedCode = promo.code;
    }
  }
  const total = Math.max(0, subtotal - discount);

  const order = await createOrderRecord({
    customer_name: data.customer_name.trim(),
    customer_phone: data.customer_phone.trim(),
    customer_address: data.customer_address?.trim() || null,
    order_type: data.order_type,
    pickup_time: data.pickup_time?.trim() || 'เร็วที่สุด',
    note: data.note?.trim() || null,
    subtotal,
    discount,
    total,
    coupon_code: appliedCode,
    status: 'new',
    customer_message: 'ได้รับออเดอร์แล้ว กำลังรอทางร้านกดยืนยัน...',
    cancel_reason: null,
    notify_status: 'pending',
    items: orderLines,
  });

  const html = `<h2>ออเดอร์ใหม่ ${order.order_number}</h2><p><b>${order.customer_name}</b> — ${order.customer_phone}</p><p>${order.order_type === 'pickup' ? 'รับที่ร้าน' : 'จัดส่ง'}</p>${order.customer_address ? `<p>ที่อยู่: ${order.customer_address}</p>` : ''}<ul>${orderLines.map((l) => `<li>${l.name} x${l.qty} = ฿${l.price * l.qty}${l.note ? ` (${l.note})` : ''}</li>`).join('')}</ul><h3>รวม ฿${total}</h3>`;

  const [lineRes, emailRes] = await Promise.all([
    sendLineOrderFlex(order),
    sendOrderEmail(`ออเดอร์ใหม่ ${order.order_number}`, html),
  ]);

  const log = [
    { channel: 'line', ...lineRes, at: new Date().toISOString() },
    { channel: 'email', ...emailRes, at: new Date().toISOString() },
  ];
  const configured = lineRes.reason !== 'not_configured' || emailRes.reason !== 'not_configured';
  const failed =
    (lineRes.reason && lineRes.reason !== 'not_configured' && !lineRes.ok) ||
    (emailRes.reason && emailRes.reason !== 'not_configured' && !emailRes.ok);
  const notify_status = !configured ? 'pending' : failed ? 'pending_notify' : 'sent';

  const updated = (await updateOrderNotify(order.id, notify_status, log)) ?? order;

  return NextResponse.json({
    ok: true,
    order_number: updated.order_number,
    notify_status,
    order: updated,
  });
}

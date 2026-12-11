import { NextRequest, NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/auth-guard';
import { getStoreData, updateShopSettingsRecord } from '@/lib/store-db';
import { sendLineNotification } from '@/lib/line';
import type { ShopSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = await getStoreData();
  return NextResponse.json({
    ok: true,
    settings: db.settings,
    integrations: {
      lineConfigured: Boolean(
        process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim() &&
          process.env.LINE_OWNER_USER_ID?.trim()
      ),
      supabaseServiceConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
      emailConfigured: Boolean(
        process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim()
      ),
    },
  });
}

export async function PATCH(req: NextRequest) {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Partial<ShopSettings>;
  const updated = await updateShopSettingsRecord(body);
  return NextResponse.json({ ok: true, settings: updated });
}

export async function POST() {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const res = await sendLineNotification(
    '✅ ทดสอบการเชื่อมต่อ LINE จากแอป Ma YUAN สำเร็จ!\nเมื่อมีลูกค้าสั่งอาหาร ระบบจะแจ้งเตือนเข้าที่นี่ทันทีครับ'
  );
  if (!res.ok) {
    return NextResponse.json(
      { ok: false, error: res.reason, detail: res.detail },
      { status: 400 }
    );
  }
  return NextResponse.json({ ok: true });
}

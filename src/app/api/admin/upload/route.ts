import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import { requireAdminUser } from '@/lib/auth-guard';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: NextRequest) {
  const user = await requireAdminUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'กรุณาเลือกไฟล์รูปภาพ' }, { status: 400 });
    }
    if (!file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'รองรับเฉพาะไฟล์รูปภาพเท่านั้น' }, { status: 400 });
    }
    if (file.size > 12 * 1024 * 1024) {
      return NextResponse.json({ error: 'ขนาดไฟล์ต้องไม่เกิน 12MB' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const rawBuffer = Buffer.from(arrayBuffer);

    // Optimize and resize to crisp WebP for fast mobile loading
    const optimizedBuffer = await sharp(rawBuffer)
      .rotate()
      .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();

    const filename = `dish-${Date.now()}-${crypto.randomUUID().slice(0, 6)}.webp`;

    // Try uploading to Supabase Storage "media" bucket if service role key is configured
    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const sbServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (sbUrl && sbServiceKey) {
      try {
        const sb = createClient(sbUrl, sbServiceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { error: uploadErr } = await sb.storage
          .from('media')
          .upload(`menu/${filename}`, optimizedBuffer, {
            contentType: 'image/webp',
            upsert: true,
          });
        if (!uploadErr) {
          const { data: pub } = sb.storage.from('media').getPublicUrl(`menu/${filename}`);
          if (pub?.publicUrl) {
            return NextResponse.json({ ok: true, url: pub.publicUrl, storage: 'supabase' });
          }
        }
      } catch {
        // Fallback to local public/uploads below
      }
    }

    // Reliable local public/uploads storage fallback
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    fs.writeFileSync(path.join(uploadDir, filename), optimizedBuffer);

    return NextResponse.json({
      ok: true,
      url: `/uploads/${filename}`,
      storage: 'local',
    });
  } catch (err) {
    return NextResponse.json(
      { error: `อัปโหลดรูปไม่สำเร็จ: ${String(err)}` },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { getShopOpenStatus, getStoreData } from '@/lib/store-db';
import type { MenuItem } from '@/lib/types';

interface ChatRequest {
  message?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

function pickItems(items: MenuItem[], predicate: (i: MenuItem) => boolean, limit = 4) {
  return items.filter((i) => i.is_available && predicate(i)).slice(0, limit);
}

function extractRelevantDishes(message: string, aiReply: string, available: MenuItem[]): MenuItem[] {
  const combined = `${message} ${aiReply}`.toLowerCase();

  // First match explicit dish names mentioned in the AI reply or user prompt
  const mentioned = available.filter((item) => {
    const shortName = item.name.toLowerCase();
    return combined.includes(shortName);
  });
  if (mentioned.length > 0) return mentioned.slice(0, 4);

  // Only attach dish cards if the conversation is food/menu related
  const isFoodTopic =
    /เมนู|อาหาร|กิน|หิว|แนะนำ|ขายดี|สั่ง|เผ็ด|ไม่เผ็ด|กะเพรา|ข้าว|ต้มยำ|แกง|ผัด|ทอด|ยำ|เส้น|ก๋วยเตี๋ยว|ชา|กาแฟ|น้ำ|เครื่องดื่ม|ของหวาน|ขนม|ปู|กุ้ง|หมู|ไก่|เนื้อ|ปลา|แซลมอน|โปร|ส่วนลด|ราคา|food|menu|eat|dish|drink/.test(
      combined
    );
  if (!isFoodTopic) return [];

  if (/ไม่เผ็ด|เด็ก|จืด/.test(combined)) {
    return pickItems(
      available,
      (i) => (i.spicy_level ?? 0) === 0 && !['cat-drinks', 'cat-desserts'].includes(i.category_id),
      3
    );
  }
  if (/ชา|กาแฟ|เครื่องดื่ม|หิวน้ำ|มะพร้าว|drink|tea|coffee/.test(combined)) {
    return pickItems(available, (i) => i.category_id === 'cat-drinks', 3);
  }
  if (/ของหวาน|ขนม|มะม่วง|บัวลอย|ลอดช่อง|พุดดิ้ง|dessert/.test(combined)) {
    return pickItems(available, (i) => i.category_id === 'cat-desserts', 3);
  }
  if (/เส้น|ก๋วยเตี๋ยว|ผัดไทย|ซีอิ๊ว|ราดหน้า|สุกี้|สปาเกตตี/.test(combined)) {
    return pickItems(available, (i) => i.category_id === 'cat-noodles', 3);
  }
  if (/ต้มยำ|แกง|ซุป|เผ็ด|แซ่บ/.test(combined)) {
    return pickItems(available, (i) => i.category_id === 'cat-soup' || (i.spicy_level ?? 0) >= 2, 3);
  }

  const tokens = message
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const kwMatches = available.filter((item) => {
    const hay = `${item.name} ${item.description}`.toLowerCase();
    return tokens.some((t) => hay.includes(t));
  });
  if (kwMatches.length > 0) return kwMatches.slice(0, 3);

  return pickItems(available, (i) => i.badges.includes('signature') || i.badges.includes('hot'), 3);
}

function buildFallbackReply(message: string, db: Awaited<ReturnType<typeof getStoreData>>) {
  const status = getShopOpenStatus(db.settings);
  const available = db.items.filter((i) => i.is_available);
  const q = message.trim().toLowerCase();

  let reply = '';
  let suggestedItems: MenuItem[] = [];
  let quickReplies = [
    '👑 แนะนำเมนูขายดี',
    '🌶️ เมนูไม่เผ็ด',
    '🏷️ โค้ดส่วนลดวันนี้',
    '📍 ร้านเปิดกี่โมง?',
  ];

  if (/โปร|ส่วนลด|โค้ด|คูปอง|ลดราคา|promo|coupon|discount/.test(q)) {
    const activePromos = db.promotions.filter((p) => p.is_active);
    if (activePromos.length > 0) {
      const list = activePromos
        .map(
          (p) =>
            `• โค้ด **${p.code}** — ${p.title}${p.min_total > 0 ? ` (ขั้นต่ำ ฿${p.min_total})` : ''}`
        )
        .join('\n');
      reply = `ตอนนี้ร้าน ${db.settings.shop_name} มีโปรโมชันพิเศษให้ใช้ได้เลยครับ:\n\n${list}\n\nสามารถกรอกโค้ดในหน้าตะกร้าก่อนกดสั่งอาหารได้เลยครับ ✨`;
    } else {
      reply = `ตอนนี้ยังไม่มีโค้ดส่วนลดพิเศษครับ แต่เรามีเมนูราคาพิเศษหลายรายการ ลองชมเมนูแนะนำด้านล่างได้เลยครับ`;
    }
    suggestedItems = pickItems(available, (i) => Boolean(i.special_price) || i.badges.includes('signature'), 3);
    quickReplies = ['👑 เมนูเชฟแนะนำ', '🧋 เครื่องดื่มแนะนำ', '🛒 สั่งยังไง?'];
    return { reply, suggestedItems, quickReplies };
  }

  if (/เปิด|ปิด|กี่โมง|ที่อยู่|อยู่ไหน|แผนที่|เบอร์|โทร|ติดต่อ|line|ไลน์|ส่งไหม|จัดส่ง|รับที่ร้าน/.test(q)) {
    reply = `ข้อมูลร้าน **${db.settings.shop_name}** ครับ:\n\n• สถานะตอนนี้: **${status.label}**\n• เวลาเปิด-ปิด: ทุกวัน **${db.settings.open_time} – ${db.settings.close_time} น.**\n• ที่ตั้ง: ${db.settings.address}\n• โทร: ${db.settings.phone}\n• LINE: ${db.settings.line_id || '@731okuuv'}\n• บริการ: รองรับทั้ง **รับที่ร้าน** และ **จัดส่งถึงที่** กดเลือกเมนูลงตะกร้าได้เลยครับ 🛵`;
    quickReplies = ['👑 แนะนำเมนูขายดี', '🏷️ โค้ดส่วนลดวันนี้', '🛒 วิธีสั่งอาหาร'];
    return { reply, suggestedItems, quickReplies };
  }

  if (/สั่งยังไง|วิธีสั่ง|สถานะ|ติดตาม|เช็กออเดอร์|รอนาน|จ่ายเงิน/.test(q)) {
    reply = `สั่งอาหารกับ **${db.settings.shop_name}** ง่ายมากใน 3 ขั้นตอนครับ:\n\n1. แตะเลือกเมนูที่ชอบ (ปรับความเผ็ด/หมายเหตุได้) แล้วกด **เพิ่มลงตะกร้า**\n2. เปิดตะกร้า กรอกชื่อ-เบอร์โทร เลือกรับที่ร้านหรือจัดส่ง แล้วกด **ยืนยันสั่งอาหาร**\n3. ออเดอร์จะเด้งเข้าครัวและ LINE ร้านทันที เมื่อร้านกดรับจะมีข้อความ **"ขอบคุณที่อุดหนุน โปรดรออาหารสักครู่นะครับ"** แจ้งเตือนขึ้นหน้าจอคุณทันทีครับ! 🛎️`;
    quickReplies = ['👑 แนะนำเมนูขายดี', '🏷️ โค้ดส่วนลดวันนี้', '📍 ร้านเปิดกี่โมง?'];
    return { reply, suggestedItems, quickReplies };
  }

  suggestedItems = extractRelevantDishes(message, '', available);

  if (/สวัสดี|หวัดดี|ดีครับ|ดีค่ะ|hi|hello/.test(q)) {
    reply = `สวัสดีครับ! ยินดีต้อนรับสู่ **${db.settings.shop_name}** 🙏\nผมคือผู้ช่วย AI ของร้านครับ ตอนนี้ร้านมีเมนูอร่อยกว่า **${available.length} รายการ** (${status.label})\n\nอยากให้ช่วยแนะนำจานเด็ด หรือสอบถามเรื่องอื่นๆ พิมพ์คุยได้เลยครับ ✨`;
  } else if (suggestedItems.length > 0) {
    reply = `ขอแนะนำเมนูที่เหมาะกับความต้องการของคุณจากครัว **${db.settings.shop_name}** ครับ แตะปุ่ม **+ ใส่ตะกร้า** ด้านล่างได้เลย 🍽️`;
  } else {
    suggestedItems = pickItems(available, (i) => i.badges.includes('signature') || i.badges.includes('hot'), 3);
    reply = `ขอบคุณที่ทักมานะครับ! ตอนนี้ระบบกำลังทำงานในโหมดผู้ช่วยร้านพื้นฐาน (ยังไม่ได้ใส่ Gemini API Key) หากต้องการถามเรื่องเมนู 56 รายการ, โค้ดส่วนลด หรือสั่งอาหาร พิมพ์ถามได้เลย หรือกดทัก **LINE ${db.settings.line_id || '@731okuuv'}** เพื่อคุยกับพนักงานโดยตรงครับ 🙏`;
  }

  return { reply, suggestedItems, quickReplies };
}

async function callGemini(
  apiKey: string,
  systemPrompt: string,
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>
): Promise<string | null> {
  const models = [
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-flash-latest',
  ];
  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              maxOutputTokens: 700,
              temperature: 0.75,
            },
          }),
        }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };
      const text = json.candidates?.[0]?.content?.parts
        ?.filter((p) => !p.thought && p.text)
        .map((p) => p.text ?? '')
        .join('')
        .trim();
      if (text) return text;
    } catch {
      continue;
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  let body: ChatRequest = {};
  try {
    body = (await req.json()) as ChatRequest;
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const message = body.message?.trim();
  if (!message) {
    return NextResponse.json({ error: 'กรุณาพิมพ์ข้อความ' }, { status: 400 });
  }

  const db = await getStoreData();
  const available = db.items.filter((i) => i.is_available);
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (geminiKey) {
    const status = getShopOpenStatus(db.settings);
    const menuSummary = available
      .map(
        (i) =>
          `- ${i.name} (฿${i.special_price ?? i.price}${i.spicy_level ? `, เผ็ดระดับ ${i.spicy_level}` : ', ไม่เผ็ด'})`
      )
      .join('\n');

    const promoSummary = db.promotions
      .filter((p) => p.is_active)
      .map((p) => `- โค้ด ${p.code}: ${p.title} (${p.description})`)
      .join('\n');

    const systemPrompt = `คุณคือ "ผู้ช่วย AI อัจฉริยะของร้าน ${db.settings.shop_name}" ที่ฉลาด อบอุ่น สุภาพ เป็นกันเอง และสามารถพูดคุยตอบโต้ได้อิสระทุกเรื่องเหมือน Gemini เต็มรูปแบบ (ทั้งเรื่องอาหาร การแนะนำจับคู่เมนู โภชนาการ ชีวิตประจำวัน คำถามทั่วไป ท่องเที่ยว สุขภาพ ฯลฯ)
- ตอบด้วยภาษาเดียวกับลูกค้า (ถ้าลูกค้าพิมพ์ไทยให้ตอบไทยอย่างเป็นธรรมชาติ อ่านง่าย ใช้ **ตัวหนา** เน้นจุดสำคัญได้)
- เมื่อลูกค้าถามเกี่ยวกับร้านหรืออาหาร ให้ใช้ข้อมูลจริงของร้านด้านล่างนี้อย่างแม่นยำ และระบุชื่อเมนูตรงตามรายการเพื่อให้ระบบแสดงการ์ดกดสั่งได้ทันที

ข้อมูลร้าน ${db.settings.shop_name}:
- สถานะ: ${status.label} | เปิดทุกวัน ${db.settings.open_time}–${db.settings.close_time} น.
- ที่อยู่: ${db.settings.address} | โทร: ${db.settings.phone} | LINE: ${db.settings.line_id}
- โปรโมชันปัจจุบัน:
${promoSummary || '- ยังไม่มีโค้ดส่วนลด'}
- เมนูอาหารทั้งหมด (${available.length} รายการ):
${menuSummary}`;

    const historyTurns = (body.history ?? [])
      .slice(-10)
      .filter((m) => m.content?.trim())
      .map((m) => ({
        role: (m.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
        parts: [{ text: m.content.trim() }],
      }));

    // Ensure conversation starts with user role for Gemini API compliance
    while (historyTurns.length > 0 && historyTurns[0].role === 'model') {
      historyTurns.shift();
    }

    const contents = [
      ...historyTurns,
      { role: 'user' as const, parts: [{ text: message }] },
    ];

    const aiText = await callGemini(geminiKey, systemPrompt, contents);
    if (aiText) {
      const suggestedItems = extractRelevantDishes(message, aiText, available);
      return NextResponse.json({
        ok: true,
        reply: aiText,
        suggestedItems,
        quickReplies:
          suggestedItems.length > 0
            ? ['🧋 แนะนำเครื่องดื่มเข้าคู่', '🏷️ มีโค้ดส่วนลดไหม?', '🛒 สั่งยังไง?']
            : ['👑 แนะนำเมนูขายดี', '🌶️ เมนูไม่เผ็ด', '🏷️ โค้ดส่วนลดวันนี้'],
        engine: 'gemini',
      });
    }
  }

  const fallback = buildFallbackReply(message, db);
  return NextResponse.json({
    ok: true,
    ...fallback,
    engine: 'concierge',
  });
}

import 'server-only';
import type { OrderRecord } from './types';

export async function sendLineNotification(message: string) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const userId = process.env.LINE_OWNER_USER_ID;
  if (!token || !userId) return { ok: false, reason: 'not_configured' };

  try {
    const res = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: userId,
        messages: [{ type: 'text', text: message }],
      }),
    });
    if (!res.ok) return { ok: false, reason: 'api_error', detail: await res.text() };
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: 'network_error', detail: String(err) };
  }
}

export async function sendLineOrderFlex(order: OrderRecord) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const userId = process.env.LINE_OWNER_USER_ID;
  if (!token || !userId) return { ok: false, reason: 'not_configured' };

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const adminUrl = `${siteUrl.replace(/\/$/, '')}/admin`;

  const itemsContents = order.items.slice(0, 12).map((l) => ({
    type: 'box',
    layout: 'horizontal',
    margin: 'sm',
    contents: [
      {
        type: 'text',
        text: `${l.name} x${l.qty}${l.note ? ` (${l.note})` : ''}`,
        size: 'sm',
        color: '#333333',
        wrap: true,
        flex: 4,
      },
      {
        type: 'text',
        text: `฿${(l.price * l.qty).toLocaleString()}`,
        size: 'sm',
        color: '#111111',
        align: 'end',
        weight: 'bold',
        flex: 2,
      },
    ],
  }));

  const isPublicHttps = adminUrl.startsWith('https://');
  const footerContents = isPublicHttps
    ? [
        {
          type: 'button',
          style: 'primary',
          color: '#0F3D2E',
          action: {
            type: 'uri',
            label: 'เปิดหน้า Admin กดรับ / ไม่รับออเดอร์',
            uri: adminUrl,
          },
        },
      ]
    : [
        {
          type: 'text',
          text: `เปิดหน้า Admin เพื่อกดรับ/ไม่รับออเดอร์: ${adminUrl}`,
          size: 'xs',
          color: '#0F3D2E',
          wrap: true,
          align: 'center',
        },
      ];

  const flexMessage = {
    type: 'flex',
    altText: `🔔 ออเดอร์ใหม่ ${order.order_number} — ${order.customer_name} รวม ฿${order.total}`,
    contents: {
      type: 'bubble',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#0F3D2E',
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: 'MA YUAN · NEW ORDER',
            color: '#E2B86B',
            size: 'xs',
            weight: 'bold',
          },
          {
            type: 'text',
            text: `🔔 ${order.order_number}`,
            color: '#FFFFFF',
            size: 'xl',
            weight: 'bold',
            margin: 'xs',
          },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: `👤 ${order.customer_name} (${order.customer_phone})`,
            size: 'sm',
            weight: 'bold',
            wrap: true,
          },
          {
            type: 'text',
            text: `📦 ${order.order_type === 'pickup' ? 'รับที่ร้าน' : 'จัดส่ง'}${order.pickup_time ? ` · ⏰ ${order.pickup_time}` : ''}`,
            size: 'sm',
            color: '#555555',
            wrap: true,
          },
          ...(order.customer_address
            ? [
                {
                  type: 'text',
                  text: `📍 ${order.customer_address}`,
                  size: 'xs',
                  color: '#666666',
                  wrap: true,
                },
              ]
            : []),
          { type: 'separator', margin: 'md' },
          ...itemsContents,
          ...(order.note
            ? [
                { type: 'separator', margin: 'md' },
                {
                  type: 'text',
                  text: `📝 หมายเหตุ: ${order.note}`,
                  size: 'xs',
                  color: '#8B5E34',
                  wrap: true,
                },
              ]
            : []),
          { type: 'separator', margin: 'md' },
          {
            type: 'box',
            layout: 'horizontal',
            margin: 'md',
            contents: [
              { type: 'text', text: 'ยอดสุทธิ', size: 'md', weight: 'bold' },
              {
                type: 'text',
                text: `฿${order.total.toLocaleString()}`,
                size: 'lg',
                weight: 'bold',
                color: '#0F3D2E',
                align: 'end',
              },
            ],
          },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        paddingAll: '12px',
        contents: footerContents,
      },
    },
  };

  try {
    const res = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: userId,
        messages: [flexMessage],
      }),
    });
    if (!res.ok) {
      // Fallback to plain text if Flex is rejected
      const itemsText = order.items
        .map((l) => `• ${l.name} x${l.qty} = ฿${l.price * l.qty}${l.note ? ` (${l.note})` : ''}`)
        .join('\n');
      return sendLineNotification(
        `🔔 ออเดอร์ใหม่ ${order.order_number}\n👤 ${order.customer_name} (${order.customer_phone})\n📦 ${order.order_type === 'pickup' ? 'รับที่ร้าน' : 'จัดส่ง'}\n${order.customer_address ? `📍 ${order.customer_address}\n` : ''}\n${itemsText}\n\n💰 รวม ฿${order.total}`
      );
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: 'network_error', detail: String(err) };
  }
}

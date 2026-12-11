import { z } from 'zod';

export const orderItemSchema = z.object({
  item_id: z.string().min(1),
  qty: z.number().int().min(1).max(99),
  note: z.string().max(200).optional(),
});

export const orderSchema = z.object({
  customer_name: z.string().min(2, 'กรุณากรอกชื่อผู้สั่ง').max(100),
  customer_phone: z.string().regex(/^0\d{8,9}$/, 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9-10 หลัก'),
  customer_address: z.string().max(300).optional(),
  order_type: z.enum(['pickup', 'delivery']),
  pickup_time: z.string().max(50).optional(),
  note: z.string().max(500).optional(),
  coupon_code: z.string().max(50).optional(),
  items: z.array(orderItemSchema).min(1, 'ตะกร้าว่างเปล่า'),
}).refine(
  (d) => d.order_type !== 'delivery' || (d.customer_address && d.customer_address.trim().length >= 5),
  { message: 'กรุณากรอกที่อยู่สำหรับจัดส่งให้ชัดเจน', path: ['customer_address'] }
);

export const contactSchema = z.object({
  name: z.string().min(2).max(100),
  phone: z.string().max(20).optional(),
  email: z.string().email().optional().or(z.literal('')),
  message: z.string().min(5).max(2000),
});

export type OrderInput = z.infer<typeof orderSchema>;
export type ContactInput = z.infer<typeof contactSchema>;

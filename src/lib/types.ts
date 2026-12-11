export type MenuBadge = 'hot' | 'new' | 'signature';

export interface MenuCategory {
  id: string;
  name: string;
  name_en: string;
  slug: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
}

export interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  special_price?: number | null;
  image_url: string;
  badges: MenuBadge[];
  spicy_level?: 0 | 1 | 2 | 3;
  is_available: boolean;
  sort_order: number;
}

export type OrderStatus =
  | 'new'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface OrderItemRecord {
  id: string;
  item_id: string;
  name: string;
  price: number;
  qty: number;
  note?: string | null;
  image_url?: string | null;
}

export interface OrderRecord {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_address?: string | null;
  order_type: 'pickup' | 'delivery';
  pickup_time?: string | null;
  note?: string | null;
  subtotal: number;
  discount: number;
  total: number;
  coupon_code?: string | null;
  status: OrderStatus;
  customer_message?: string | null;
  cancel_reason?: string | null;
  notify_status: string;
  notify_log?: Array<Record<string, unknown>>;
  created_at: string;
  updated_at: string;
  items: OrderItemRecord[];
}

export interface PromotionRecord {
  id: string;
  title: string;
  description: string;
  code: string;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  min_total: number;
  is_active: boolean;
}

export interface ReviewRecord {
  id: string;
  customer_name: string;
  rating: number;
  text: string;
  dish_name?: string;
  date_label?: string;
  is_visible: boolean;
}

export interface ShopSettings {
  shop_name: string;
  shop_tagline: string;
  shop_description: string;
  address: string;
  phone: string;
  line_id: string;
  line_url: string;
  open_time: string;
  close_time: string;
  is_force_closed: boolean;
}

export interface StoreDatabase {
  settings: ShopSettings;
  categories: MenuCategory[];
  items: MenuItem[];
  promotions: PromotionRecord[];
  reviews: ReviewRecord[];
  orders: OrderRecord[];
}

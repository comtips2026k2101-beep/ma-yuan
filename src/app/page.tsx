import { getShopOpenStatus, getStoreData } from '@/lib/store-db';
import { CustomerApp } from '@/components/CustomerApp';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const db = await getStoreData();
  const shopStatus = getShopOpenStatus(db.settings);

  return (
    <CustomerApp
      settings={db.settings}
      shopStatus={shopStatus}
      categories={db.categories
        .filter((c) => c.is_active)
        .sort((a, b) => a.sort_order - b.sort_order)}
      items={db.items
        .filter((i) => i.is_available)
        .sort((a, b) => a.sort_order - b.sort_order)}
      promotions={db.promotions.filter((p) => p.is_active)}
      reviews={db.reviews.filter((r) => r.is_visible)}
    />
  );
}

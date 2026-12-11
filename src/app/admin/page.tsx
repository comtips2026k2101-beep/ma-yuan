import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { getStoreData } from '@/lib/store-db';
import { AdminDashboard } from '@/components/AdminDashboard';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const sb = await supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) redirect('/admin/login');

  const db = await getStoreData();
  const lineConfigured = Boolean(
    process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim() &&
      process.env.LINE_OWNER_USER_ID?.trim()
  );

  return (
    <AdminDashboard
      userEmail={user.email ?? 'Owner'}
      initialOrders={db.orders}
      initialCategories={db.categories}
      initialItems={db.items}
      initialSettings={db.settings}
      lineConfigured={lineConfigured}
    />
  );
}

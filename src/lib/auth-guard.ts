import 'server-only';
import { supabaseServer } from './supabase/server';

export async function requireAdminUser() {
  const sb = await supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return null;
  return user;
}

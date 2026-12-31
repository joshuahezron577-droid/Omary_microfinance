import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export async function POST(request) {
  const auth = await requireAdmin();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  if (!body.settings || typeof body.settings !== 'object') {
    return NextResponse.json({ error: 'Invalid settings.' }, { status: 400 });
  }

  const rows = Object.entries(body.settings).map(([key, value]) => ({
    key,
    value: String(value),
    updated_by: auth.user.id,
    updated_at: new Date().toISOString(),
  }));

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from('system_settings')
    .upsert(rows, { onConflict: 'key' });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}

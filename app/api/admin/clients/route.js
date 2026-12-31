import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export async function POST(request) {
  const auth = await requireAdmin();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const fullName = body.fullName?.trim();
  const phone = body.phone?.trim();
  const nidaId = body.nidaId?.trim();
  const address = body.address?.trim();
  const email = body.email?.trim() || null;
  const occupation = body.occupation?.trim();

  if (!fullName || !phone || !nidaId || !address || !occupation) {
    return NextResponse.json(
      { error: 'Full name, phone, NIDA/ID, address and occupation are required.' },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('office_clients')
    .insert({
      full_name: fullName,
      phone,
      nida_id: nidaId,
      address,
      email,
      occupation,
      created_by: auth.user.id,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ client: data }, { status: 201 });
}

export async function PATCH(request) {
  const auth = await requireAdmin();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const clientId = body.clientId;
  const fullName = body.fullName?.trim();
  const phone = body.phone?.trim();
  const nidaId = body.nidaId?.trim();
  const address = body.address?.trim();
  const email = body.email?.trim() || null;
  const occupation = body.occupation?.trim();

  if (
    !clientId ||
    !fullName ||
    !phone ||
    !nidaId ||
    !address ||
    !occupation
  ) {
    return NextResponse.json(
      { error: 'Client ID and all required client details are needed.' },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('office_clients')
    .update({
      full_name: fullName,
      phone,
      nida_id: nidaId,
      address,
      email,
      occupation,
    })
    .eq('id', clientId)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ client: data });
}

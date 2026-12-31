import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

const FREQUENCIES = ['daily', 'weekly', 'monthly'];
const STATUSES = ['active', 'completed', 'overdue'];

export async function POST(request) {
  const auth = await requireAdmin();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const amount = Number(body.amount);
  const interestRate = Number(body.interestRate);
  const frequency = body.repaymentFrequency;
  const status = body.status || 'active';

  if (
    !body.clientId ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !Number.isFinite(interestRate) ||
    interestRate < 0 ||
    !FREQUENCIES.includes(frequency) ||
    !body.startDate ||
    !body.dueDate ||
    !STATUSES.includes(status)
  ) {
    return NextResponse.json({ error: 'Invalid loan details.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('office_loans')
    .insert({
      client_id: body.clientId,
      amount,
      interest_rate: interestRate,
      repayment_frequency: frequency,
      start_date: body.startDate,
      due_date: body.dueDate,
      status,
      created_by: auth.user.id,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ loan: data }, { status: 201 });
}

export async function PATCH(request) {
  const auth = await requireAdmin();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  if (!body.loanId || !STATUSES.includes(body.status)) {
    return NextResponse.json({ error: 'Invalid loan status.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from('office_loans')
    .update({ status: body.status })
    .eq('id', body.loanId)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ loan: data });
}

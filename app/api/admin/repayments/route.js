import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

const METHODS = ['cash', 'mpesa', 'airtel_money', 'tigo_pesa'];

export async function POST(request) {
  const auth = await requireAdmin();
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json();
  const amount = Number(body.amount);

  if (
    !body.loanId ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !METHODS.includes(body.paymentMethod)
  ) {
    return NextResponse.json({ error: 'Taarifa za malipo si sahihi.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: loan, error: loanError } = await admin
    .from('office_loans')
    .select('id, total_repayable, amount_paid, status')
    .eq('id', body.loanId)
    .single();

  if (loanError || !loan) {
    return NextResponse.json({ error: 'Mkopo haukupatikana.' }, { status: 404 });
  }

  const remaining = Math.max(
    0,
    Number(loan.total_repayable) - Number(loan.amount_paid || 0)
  );

  if (amount > remaining + 1) {
    return NextResponse.json(
      { error: `Malipo yanazidi kiasi kilichobaki cha TZS ${remaining.toFixed(0)}.` },
      { status: 400 }
    );
  }

  const { data: repayment, error } = await admin
    .from('repayments')
    .insert({
      loan_id: body.loanId,
      amount,
      payment_method: body.paymentMethod,
      reference: body.reference?.trim() || null,
      recorded_by: auth.user.id,
      paid_at: body.paidAt || new Date().toISOString(),
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ repayment }, { status: 201 });
}

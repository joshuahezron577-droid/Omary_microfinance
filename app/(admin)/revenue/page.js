'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banknote, CalendarDays, CheckCircle2, RefreshCw, XCircle, AlertCircle } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const fmt = (v) =>
  `TZS ${Number(v || 0).toLocaleString('en-TZ', { maximumFractionDigits: 0 })}`;

const todayStr = () => new Date().toISOString().slice(0, 10);

export default function RevenuePage() {
  const [entries, setEntries]             = useState([]);
  const [loading, setLoading]             = useState(true);
  const [confirmingId, setConfirmingId]   = useState(null);
  const [error, setError]                 = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [view, setView]                   = useState('pending'); // pending | all

  const loadEntries = useCallback(async () => {
    setLoading(true);
    setError('');
    const supabase = createSupabaseBrowserClient();

    // Auto-generate entries for today
    const today = todayStr();
    const { data: activeLoans } = await supabase
      .from('office_loans')
      .select('id, client_id, daily_installment, due_date')
      .eq('status', 'active');

    const { data: existing } = await supabase
      .from('daily_revenue')
      .select('loan_id')
      .eq('revenue_date', today);

    const existingIds = new Set((existing || []).map((e) => e.loan_id));
    const toInsert = (activeLoans || [])
      .filter((l) => !existingIds.has(l.id) && l.due_date >= today)
      .map((l) => ({
        loan_id: l.id,
        client_id: l.client_id,
        expected_amount: l.daily_installment,
        revenue_date: today,
      }));

    if (toInsert.length > 0) {
      await supabase.from('daily_revenue').insert(toInsert);
    }

    // Fetch ALL unconfirmed entries (past + today) + today's confirmed
    const { data, error: fetchError } = await supabase
      .from('daily_revenue')
      .select(`
        *,
        office_loans(
          id, daily_installment, total_repayable, amount_paid, amount,
          office_clients(id, full_name, phone, photo_url)
        )
      `)
      .order('revenue_date', { ascending: true });

    if (fetchError) setError(fetchError.message);
    else setEntries(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { loadEntries(); }, [loadEntries]);

  const confirmPayment = async (entry) => {
    setConfirmingId(entry.id);
    setError('');
    const supabase = createSupabaseBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError('Haujaingia.'); setConfirmingId(null); return; }

    const { error: repError } = await supabase.from('repayments').insert({
      loan_id: entry.loan_id,
      amount: entry.expected_amount,
      payment_method: paymentMethod,
      recorded_by: user.id,
      paid_at: new Date(`${entry.revenue_date}T12:00:00`).toISOString(),
    });

    if (repError) { setError(repError.message); setConfirmingId(null); return; }

    await supabase.from('daily_revenue').update({
      paid_amount: entry.expected_amount,
      is_confirmed: true,
      confirmed_by: user.id,
      confirmed_at: new Date().toISOString(),
    }).eq('id', entry.id);

    setConfirmingId(null);
    await loadEntries();
  };

  const today = todayStr();

  const pending    = entries.filter((e) => !e.is_confirmed);
  const confirmed  = entries.filter((e) => e.is_confirmed);
  const overdue    = pending.filter((e) => e.revenue_date < today);
  const todayPending = pending.filter((e) => e.revenue_date === today);

  const totalExpected  = entries.filter((e) => e.revenue_date === today)
    .reduce((s, e) => s + Number(e.expected_amount || 0), 0);
  const totalCollected = confirmed.filter((e) => e.revenue_date === today)
    .reduce((s, e) => s + Number(e.paid_amount || 0), 0);

  const displayEntries = view === 'pending' ? pending : entries;

  const stats = useMemo(() => ({
    todayTotal:   entries.filter((e) => e.revenue_date === today).length,
    confirmedToday: confirmed.filter((e) => e.revenue_date === today).length,
    overdueCount: overdue.length,
    collected:    totalCollected,
  }), [entries, confirmed, overdue, today, totalCollected]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Mapato ya Kila Siku</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Thibitisha malipo — siku zilizopita zinaonekana hadi zithibitishwe.
          </p>
        </div>
        <button onClick={loadEntries} disabled={loading}
          className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-neutral-400 hover:text-white self-start">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>
      )}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Wateja Leo',          value: stats.todayTotal,       icon: CalendarDays, tone: 'text-blue-400'    },
          { label: 'Wamelipa Leo',         value: stats.confirmedToday,   icon: CheckCircle2, tone: 'text-emerald-400' },
          { label: 'Deni la Nyuma',        value: stats.overdueCount,     icon: AlertCircle,  tone: 'text-rose-400'   },
          { label: 'Jumla Iliyokusanywa',  value: fmt(stats.collected),   icon: Banknote,     tone: 'text-amber-400'  },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="rounded-2xl border-2 border-neutral-800 bg-[#121614] p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-wider text-neutral-500">{label}</p>
              <Icon size={18} className={tone} />
            </div>
            <p className={`mt-4 text-2xl font-bold ${tone}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Overdue alert */}
      {overdue.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 p-4">
          <AlertCircle size={16} className="text-rose-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold text-rose-400">Deni la Nyuma — siku {overdue.length}</p>
            <p className="text-xs text-rose-300 mt-0.5">
              Wateja {overdue.length} hawakuthibitishwa siku zilizopita. Thibitisha hapa chini.
            </p>
          </div>
        </div>
      )}

      {/* Payment method */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-xs text-neutral-500 uppercase tracking-wider">Njia ya malipo:</span>
        {[
          { value: 'cash', label: 'Taslimu' },
          { value: 'mpesa', label: 'M-Pesa' },
          { value: 'airtel_money', label: 'Airtel' },
          { value: 'tigo_pesa', label: 'Tigo Pesa' },
        ].map(({ value, label }) => (
          <button key={value} onClick={() => setPaymentMethod(value)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
              paymentMethod === value
                ? 'border-amber-500/40 bg-amber-500/20 text-amber-400'
                : 'border-neutral-800 bg-neutral-900 text-neutral-500 hover:text-white'
            }`}>{label}</button>
        ))}
      </div>

      {/* View toggle */}
      <div className="flex gap-2">
        {[
          { key: 'pending', label: `Hawajalipa (${pending.length})` },
          { key: 'all',     label: `Wote (${entries.length})` },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setView(key)}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold transition-all ${
              view === key
                ? 'border-amber-500/40 bg-amber-500/20 text-amber-400'
                : 'border-neutral-800 bg-neutral-900 text-neutral-500 hover:text-white'
            }`}>{label}</button>
        ))}
      </div>

      {/* Entries */}
      {loading ? (
        <div className="py-16 text-center text-sm text-neutral-600">Inapakia...</div>
      ) : displayEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-700 bg-[#121614] p-10 text-center">
          <p className="text-sm text-neutral-500">
            {view === 'pending' ? '' : 'Hakuna rekodi bado.'}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-neutral-800 bg-[#121614] p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-semibold">
              {view === 'pending' ? 'Wanasubiri Uthibitisho' : 'Rekodi Zote'}
            </h2>
            <div className="text-xs text-neutral-500">
              Leo: <span className="text-emerald-400 font-bold">{fmt(totalCollected)}</span>
              {' / '}{fmt(totalExpected)}
            </div>
          </div>

          <div className="space-y-3">
            {displayEntries.map((entry) => {
              const client    = entry.office_loans?.office_clients;
              const loan      = entry.office_loans;
              const remaining = loan
                ? Math.max(0, Number(loan.total_repayable) - Number(loan.amount_paid || 0))
                : 0;
              const isToday      = entry.revenue_date === today;
              const isPast       = entry.revenue_date < today;
              const isConfirming = confirmingId === entry.id;

              return (
                <div key={entry.id}
                  className={`flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between transition-all ${
                    entry.is_confirmed
                      ? 'border-emerald-500/20 bg-emerald-500/5'
                      : isPast
                        ? 'border-rose-500/20 bg-rose-500/5'
                        : 'border-neutral-800 bg-neutral-900/60'
                  }`}
                >
                  {/* Client + date */}
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-neutral-800">
                      {client?.photo_url ? (
                        <img src={client.photo_url} alt={client.full_name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm font-bold text-amber-400">
                          {client?.full_name?.charAt(0) || '?'}
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-white">{client?.full_name || '—'}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <p className="text-xs text-neutral-500">{client?.phone}</p>
                        {isPast && !entry.is_confirmed && (
                          <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] text-rose-400 font-semibold">
                            {entry.revenue_date}
                          </span>
                        )}
                        {isToday && (
                          <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-[10px] text-blue-400 font-semibold">
                            Leo
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Amount + outstanding + action */}
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="text-right">
                      <p className="text-xs text-neutral-500">Analipwa</p>
                      <p className="font-bold text-amber-400">{fmt(entry.expected_amount)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-neutral-500">Outstanding</p>
                      <p className="font-bold text-rose-400">{fmt(remaining)}</p>
                    </div>

                    {entry.is_confirmed ? (
                      <div className="flex items-center gap-1.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-400">
                        <CheckCircle2 size={13} />
                        Imethibitishwa
                      </div>
                    ) : (
                      <button onClick={() => confirmPayment(entry)} disabled={isConfirming}
                        className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-black hover:bg-emerald-400 disabled:opacity-60">
                        {isConfirming ? 'Inathibitisha...' : 'Thibitisha'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary */}
          <div className="mt-5 flex items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/40 px-5 py-4">
            <span className="text-sm text-neutral-400">Jumla iliyokusanywa leo</span>
            <span className="text-xl font-bold text-emerald-400">{fmt(totalCollected)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

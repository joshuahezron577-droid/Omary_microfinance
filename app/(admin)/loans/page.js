'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, WalletCards } from 'lucide-react';import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const INITIAL_FORM = {
  clientId: '',
  amount: '',
  interestRate: '30',
  durationDays: '',
  startDate: new Date().toISOString().slice(0, 10),
  dueDate: '',
  status: 'active',
};

const fmt = (v) =>
  `TZS ${Number(v || 0).toLocaleString('en-TZ', { maximumFractionDigits: 0 })}`;

export default function LoansPage() {
  const [clients, setClients] = useState([]);
  const [loans, setLoans] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadData = async () => {
    const supabase = createSupabaseBrowserClient();
    const [clientsRes, loansRes] = await Promise.all([
      supabase
        .from('office_clients')
        .select('id, full_name, phone')
        .order('full_name'),
      supabase
        .from('office_loans')
        .select('*, office_clients(id, full_name, phone, nida_id, occupation)')
        .order('created_at', { ascending: false }),
    ]);
    setClients(clientsRes.data || []);
    setLoans(loansRes.data || []);
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  // auto-calc: principal + interest% = total, total ÷ days = daily
  const derived = useMemo(() => {
    const principal = Number(form.amount || 0);
    const rate = Number(form.interestRate || 0);
    const days = Number(form.durationDays || 0);
    const total = principal > 0 ? principal * (1 + rate / 100) : 0;
    const daily = days > 0 && total > 0 ? total / days : 0;
    return { total, daily };
  }, [form.amount, form.interestRate, form.durationDays]);

  // auto-set due date from start + duration
  useEffect(() => {
    if (!form.startDate || !form.durationDays) return;
    const start = new Date(form.startDate);
    start.setDate(start.getDate() + Number(form.durationDays));
    setForm((prev) => ({
      ...prev,
      dueDate: start.toISOString().slice(0, 10),
    }));
  }, [form.startDate, form.durationDays]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');

    try {
      const supabase = createSupabaseBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Haujaingia.');

      const principal = Number(form.amount);
      const days = Number(form.durationDays);
      const rate = Number(form.interestRate);
      const total = principal * (1 + rate / 100);

      if (total < principal) {
        throw new Error('Jumla ya kulipa lazima iwe zaidi ya mkopo.');
      }
      if (days < 1) {
        throw new Error('Idadi ya siku lazima iwe angalau 1.');
      }

      const { error: insertError } = await supabase
        .from('office_loans')
        .insert({
          client_id: form.clientId,
          amount: principal,
          total_repayable: total,
          daily_installment: total / days,
          duration_days: days,
          interest_rate: rate,
          repayment_frequency: 'daily',
          start_date: form.startDate,
          due_date: form.dueDate,
          status: 'active',
          created_by: user.id,
        });

      if (insertError) throw new Error(insertError.message);

      setForm(INITIAL_FORM);
      await loadData();
    } catch (err) {
      setError(err.message || 'Imeshindwa kuunda mkopo.');
    } finally {
      setSaving(false);
    }
  };


  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Mikopo</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Unda na simamia mikopo ya wateja wa ofisi.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[460px_1fr]">
        {/* ── FORM ── */}
        <form
          onSubmit={handleSubmit}
          className="h-fit rounded-2xl border border-neutral-800 bg-[#121614] p-6"
        >
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-2 text-amber-400">
              <Plus size={18} />
            </div>
            <div>
              <h2 className="font-semibold">Unda Mkopo</h2>
              <p className="text-xs text-neutral-500">
                Chagua mteja na weka masharti ya mkopo.
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="space-y-4">
            {/* Client */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Mteja
              </label>
              <select
                required
                value={form.clientId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, clientId: e.target.value }))
                }
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
              >
                <option value="">Chagua mteja</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} — {c.phone}
                  </option>
                ))}
              </select>
            </div>

            {/* Amount */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Kiasi cha mkopo (TZS)
              </label>
              <input
                type="number"
                required
                min="1"
                value={form.amount}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, amount: e.target.value }))
                }
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
                placeholder="mfano: 150000"
              />
            </div>

            {/* Total repayable */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Riba (%)
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.1"
                value={form.interestRate}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    interestRate: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
                placeholder="mfano: 30"
              />
            </div>

            {/* Duration */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Idadi ya siku za kulipa
              </label>
              <input
                type="number"
                required
                min="1"
                value={form.durationDays}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    durationDays: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
                placeholder="mfano: 145"
              />
            </div>

            {/* Start date */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Tarehe ya kuanza
              </label>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, startDate: e.target.value }))
                }
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
              />
            </div>

            {/* Auto-calculated summary */}
            {derived.total > 0 && (
              <div className="rounded-xl border border-neutral-700 bg-neutral-900/60 p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-300 font-semibold">
                  Muhtasari wa mkopo
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-neutral-500">Mkopo</p>
                    <p className="mt-0.5 font-bold text-white">{fmt(Number(form.amount))}</p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500">Riba ({form.interestRate}%)</p>
                    <p className="mt-0.5 font-bold text-rose-400">
                      + {fmt(derived.total - Number(form.amount))}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500">Jumla ya kulipa</p>
                    <p className="mt-0.5 font-bold text-emerald-400">{fmt(derived.total)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500">Kila siku</p>
                    <p className="mt-0.5 font-bold text-amber-400">
                      {derived.daily > 0 ? fmt(derived.daily) : '— (weka siku)'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Due date (auto-set, read-only) */}
            {form.dueDate && (
              <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3 text-sm">
                <span className="text-neutral-500 text-xs uppercase tracking-wider">
                  Tarehe ya mwisho wa kulipa:{' '}
                </span>
                <span className="font-semibold text-white">{form.dueDate}</span>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-5 w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-black hover:bg-amber-400 disabled:opacity-60"
          >
            {saving ? 'Inaunda...' : 'Unda mkopo'}
          </button>
        </form>

        {/* ── LOANS LIST ── */}
        <div className="rounded-2xl border border-neutral-800 bg-[#121614] p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold">Mikopo Yote</h2>
              <p className="text-xs text-neutral-500">{loans.length} mikopo</p>
            </div>
            <button
              onClick={loadData}
              disabled={loading}
              className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-neutral-400 hover:text-white"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          <div className="space-y-3">
            {loans.map((loan) => {
              const remaining = Math.max(
                0,
                Number(loan.total_repayable) - Number(loan.amount_paid || 0)
              );
              const paidPct =
                loan.total_repayable > 0
                  ? Math.min(
                      100,
                      (Number(loan.amount_paid || 0) /
                        Number(loan.total_repayable)) *
                        100
                    )
                  : 0;

              return (
                <div
                  key={loan.id}
                  className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex gap-3">
                      <div className="rounded-xl bg-amber-500/10 p-2 text-amber-400">
                        <WalletCards size={18} />
                      </div>
                      <div>
                        <p className="font-semibold">
                          {loan.office_clients?.full_name || 'Mteja asiyejulikana'}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {loan.office_clients?.phone} · {loan.duration_days} siku ·{' '}
                          {fmt(loan.daily_installment)}/siku
                        </p>
                      </div>
                    </div>
                    <span
                      className={`w-fit rounded-full border px-2.5 py-1 text-[10px] uppercase ${
                        loan.status === 'completed'
                          ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                          : loan.status === 'overdue'
                            ? 'border-rose-500/20 bg-rose-500/10 text-rose-400'
                            : 'border-amber-500/20 bg-amber-500/10 text-amber-400'
                      }`}
                    >
                      {loan.status === 'completed'
                        ? 'Imekamilika'
                        : loan.status === 'overdue'
                          ? 'Imechelewa'
                          : 'Inaendelea'}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-4">
                    <div className="flex justify-between text-[10px] text-neutral-500 mb-1">
                      <span>Maendeleo ya malipo</span>
                      <span>{paidPct.toFixed(0)}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-neutral-800">
                      <div
                        className="h-1.5 rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${paidPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div>
                      <p className="text-neutral-500">Mkopo</p>
                      <p className="mt-1 font-semibold">{fmt(loan.amount)}</p>
                    </div>
                    <div>
                      <p className="text-neutral-500">Jumla</p>
                      <p className="mt-1 font-semibold">
                        {fmt(loan.total_repayable)}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-500">Imelipwa</p>
                      <p className="mt-1 font-semibold text-emerald-400">
                        {fmt(loan.amount_paid)}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-500">Iliyobaki</p>
                      <p className="mt-1 font-semibold text-rose-400">
                        {fmt(remaining)}
                      </p>
                    </div>
                  </div>

                </div>
              );
            })}
            {!loading && loans.length === 0 && (
              <p className="py-10 text-center text-sm text-neutral-600">
                Hakuna mikopo bado.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

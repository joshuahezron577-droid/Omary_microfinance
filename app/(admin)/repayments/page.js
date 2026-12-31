'use client';

import { useEffect, useState } from 'react';
import { Banknote, CalendarDays, RefreshCw } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const fmt = (v) =>
  `TZS ${Number(v || 0).toLocaleString('en-TZ', { maximumFractionDigits: 0 })}`;

const METHOD_LABELS = {
  cash: 'Taslimu', mpesa: 'M-Pesa',
  airtel_money: 'Airtel Money', tigo_pesa: 'Tigo Pesa',
};

export default function RepaymentsPage() {
  const [repayments, setRepayments] = useState([]);
  const [loading, setLoading]       = useState(true);

  const loadData = async () => {
    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase
      .from('repayments')
      .select('*, office_loans(id, amount, office_clients(full_name, phone))')
      .order('paid_at', { ascending: false });
    setRepayments(data || []);
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const todayTotal = repayments
    .filter((r) => new Date(r.paid_at).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10))
    .reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Historia ya Malipo</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Rekodi zote za malipo — thibitisha malipo mapya kwenye ukurasa wa Mapato.
          </p>
        </div>
        <button onClick={loadData} disabled={loading}
          className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-neutral-400 hover:text-white">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border-2 border-neutral-800 bg-[#121614] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-neutral-500">Makusanyo ya Leo</p>
            <CalendarDays size={18} className="text-amber-400" />
          </div>
          <p className="mt-4 text-2xl font-bold text-amber-400">{fmt(todayTotal)}</p>
        </div>
        <div className="rounded-2xl border-2 border-neutral-800 bg-[#121614] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-neutral-500">Jumla ya Rekodi</p>
            <Banknote size={18} className="text-emerald-400" />
          </div>
          <p className="mt-4 text-2xl font-bold text-emerald-400">{repayments.length}</p>
        </div>
      </div>

      {/* History */}
      <div className="rounded-2xl border border-neutral-800 bg-[#121614] p-6">
        <h2 className="font-semibold mb-5">Rekodi Zote za Malipo</h2>
        <div className="space-y-3">
          {repayments.map((r) => (
            <div key={r.id}
              className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-white">
                  {r.office_loans?.office_clients?.full_name || '—'}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="rounded-full border border-neutral-700 bg-neutral-800 px-2 py-0.5 text-[10px] text-neutral-400">
                    {METHOD_LABELS[r.payment_method] || r.payment_method}
                  </span>
                  {r.reference && (
                    <span className="text-[11px] text-neutral-500">#{r.reference}</span>
                  )}
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-bold text-emerald-400">{fmt(r.amount)}</p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  {new Date(r.paid_at).toLocaleString('en-TZ')}
                </p>
              </div>
            </div>
          ))}
          {!loading && repayments.length === 0 && (
            <p className="py-10 text-center text-sm text-neutral-600">Hakuna malipo bado.</p>
          )}
        </div>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useMemo, useState } from 'react';
import { Banknote, Clock3, Users, WalletCards } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const fmt = (v) =>
  `TZS ${Number(v || 0).toLocaleString('en-TZ', { maximumFractionDigits: 0 })}`;

const fmtK = (v) => {
  const n = Number(v || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return String(n);
};

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export default function DashboardPage() {
  const [clients, setClients]       = useState([]);
  const [loans, setLoans]           = useState([]);
  const [repayments, setRepayments] = useState([]);
  const [loading, setLoading]       = useState(true);

  useEffect(() => {
    const load = async () => {
      const supabase = createSupabaseBrowserClient();
      const [c, l, r] = await Promise.all([
        supabase.from('office_clients').select('id'),
        supabase
          .from('office_loans')
          .select('id, amount, total_repayable, amount_paid, status, created_at, office_clients(full_name)')
          .order('created_at', { ascending: false }),
        supabase
          .from('repayments')
          .select('id, amount, paid_at')
          .order('paid_at', { ascending: false }),
      ]);
      setClients(c.data || []);
      setLoans(l.data || []);
      setRepayments(r.data || []);
      setLoading(false);
    };
    load();
  }, []);

  const metrics = useMemo(() => {
    const active    = loans.filter((l) => l.status === 'active');
    const completed = loans.filter((l) => l.status === 'completed');
    const overdue   = loans.filter((l) => l.status === 'overdue');
    const collected = repayments.reduce((s, r) => s + Number(r.amount || 0), 0);
    const disbursed = loans.reduce((s, l) => s + Number(l.amount || 0), 0);
    const outstanding = loans.reduce(
      (s, l) => s + Math.max(0, Number(l.total_repayable || 0) - Number(l.amount_paid || 0)), 0
    );
    return { active, completed, overdue, collected, disbursed, outstanding };
  }, [loans, repayments]);

  const monthlyDisb = useMemo(() => {
    const year = new Date().getFullYear();
    const data = Array(12).fill(0);
    repayments.forEach((r) => {
      const d = new Date(r.paid_at);
      if (d.getFullYear() === year) data[d.getMonth()] += Number(r.amount || 0);
    });
    return data;
  }, [repayments]);

  const currentMonth = new Date().getMonth();
  const visibleMonths = monthlyDisb
    .map((val, i) => ({ val, month: MONTHS[i], i }));
  const maxDisb = Math.max(...visibleMonths.map((m) => m.val), 1);

  const totalLoans = loans.length;
  const cPct = totalLoans ? (metrics.completed.length / totalLoans) * 100 : 0;
  const aPct = totalLoans ? (metrics.active.length / totalLoans) * 100 : 0;
  const oPct = totalLoans ? (metrics.overdue.length / totalLoans) * 100 : 0;
  const donutStyle = {
    background: totalLoans
      ? `conic-gradient(#22c55e 0 ${cPct}%,#f59e0b ${cPct}% ${cPct + aPct}%,#ef4444 ${cPct + aPct}% ${cPct + aPct + oPct}%,#262626 ${cPct + aPct + oPct}% 100%)`
      : '#262626',
  };

  const cards = [
    { label: 'Total Clients',       value: clients.length,           icon: Users,       tone: 'text-blue-400',    border: 'hover:border-blue-500/50',    bg: 'bg-blue-500/10'    },
    { label: 'Active Loans',        value: metrics.active.length,    icon: WalletCards, tone: 'text-amber-400',   border: 'hover:border-amber-500/50',   bg: 'bg-amber-500/10'   },
    { label: 'Outstanding Balance', value: fmt(metrics.outstanding), icon: Clock3,      tone: 'text-rose-400',    border: 'hover:border-rose-500/50',    bg: 'bg-rose-500/10'    },
    { label: 'Total Collected',     value: fmt(metrics.collected),   icon: Banknote,    tone: 'text-emerald-400', border: 'hover:border-emerald-500/50', bg: 'bg-emerald-500/10' },
  ];

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-neutral-500">
        Inapakia...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="relative -mt-2 overflow-hidden rounded-2xl bg-gradient-to-r from-[#24251f] via-[#1a1d1b] to-[#24251f] px-4 py-6 text-center sm:px-8 sm:py-7">
        <h1 className="mx-auto max-w-5xl bg-gradient-to-r from-white via-amber-200 to-amber-500 bg-clip-text text-2xl font-black leading-tight tracking-tight text-transparent sm:text-3xl lg:text-4xl">
          Integrated Microfinance Management System
        </h1>
        <div className="mx-auto mt-3 h-[2px] w-16 rounded-full bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
        <h2 className="mt-3 bg-gradient-to-r from-neutral-300 via-amber-300 to-neutral-300 bg-clip-text text-xs font-bold uppercase tracking-[0.16em] text-transparent sm:text-base sm:tracking-[0.22em]">
          Omar Microfinance <span className="px-1 text-amber-500/70">·</span> Internal Office Portal
        </h2>
      </div>

      {/* CARDS — 2x2 */}
      <div className="grid gap-4 grid-cols-2">
        {cards.map(({ label, value, icon: Icon, tone, border, bg }) => (
          <div
            key={label}
            className={`cursor-default rounded-2xl border-2 border-neutral-800 bg-[#121614] p-5 shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl ${border}`}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-white">{label}</p>
              <div className={`rounded-xl p-2.5 ${bg} ${tone}`}>
                <Icon size={18} />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold text-white">{value}</p>
          </div>
        ))}
      </div>

      {/* TREND + DONUT */}
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">

        {/* Donut — left */}
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-neutral-800 bg-[#121614] p-6">
          <div className="w-full">
            <h2 className="text-sm font-semibold text-white">Loan Status</h2>
            <p className="mt-0.5 text-xs text-neutral-500">Distribution</p>
          </div>

          <div
            className="relative h-36 w-36 rounded-full p-[14px]"
            style={donutStyle}
          >
            <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-[#121614]">
              <p className="text-xl font-bold leading-none">{totalLoans}</p>
              <p className="mt-0.5 text-[8px] uppercase tracking-widest text-neutral-500">total</p>
            </div>
          </div>

          <div className="w-full space-y-2.5 text-xs">
            {[
              { label: 'Completed', count: metrics.completed.length, color: 'bg-emerald-500' },
              { label: 'Active',    count: metrics.active.length,    color: 'bg-amber-500'   },
              { label: 'Overdue',   count: metrics.overdue.length,   color: 'bg-rose-500'    },
            ].map(({ label, count, color }) => (
              <div key={label} className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-neutral-400">
                  <span className={`h-2 w-2 rounded-full ${color}`} />
                  {label}
                </div>
                <span className="font-bold text-white">{count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Line Chart — right */}
        <div className="rounded-2xl border border-neutral-800 bg-[#121614] p-6">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-white">Monthly Collections</h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Jumla ya malipo yaliyokusanywa kwa kila mwezi — {new Date().getFullYear()}
              </p>
            </div>
            <span className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-400">
              Live
            </span>
          </div>

          {metrics.collected === 0 ? (
            <div className="flex h-40 items-center justify-center text-sm text-neutral-600">
              Hakuna malipo yaliyokusanywa mwaka huu bado.
            </div>
          ) : (
            <div className="flex items-end gap-1 h-44 pt-2">
              {visibleMonths.map(({ val, month, i }) => {
                const heightPct = maxDisb > 0 ? (val / maxDisb) * 100 : 0;
                const isBest    = val > 0 && val === Math.max(...visibleMonths.map((m) => m.val));
                const isCurrent = i === new Date().getMonth();

                return (
                  <div key={i} className="group relative flex flex-1 flex-col items-center">
                    {/* Tooltip */}
                    <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-[11px] font-semibold text-white opacity-0 shadow-xl transition-opacity duration-150 group-hover:opacity-100 z-10">
                      {fmt(val)}
                      <div className="absolute left-1/2 -bottom-1 -translate-x-1/2 w-2 h-2 bg-neutral-900 border-r border-b border-neutral-700 rotate-45" />
                    </div>

                    {/* Bar container */}
                    <div className="relative w-full flex flex-col justify-end" style={{ height: '130px' }}>
                      <div
                        className={`w-full rounded-t-lg transition-all duration-500 ${
                          isBest
                            ? 'bg-amber-500 shadow-lg shadow-amber-500/30'
                            : isCurrent
                              ? 'bg-amber-500/60'
                              : val > 0
                                ? 'bg-neutral-600 group-hover:bg-neutral-500'
                                : 'bg-neutral-800/50'
                        }`}
                        style={{ height: val > 0 ? `${Math.max(heightPct, 3)}%` : '2px' }}
                      />
                    </div>

                    {/* Month label */}
                    <span className={`mt-2 text-[10px] uppercase tracking-wide ${
                      isBest    ? 'font-bold text-amber-400' :
                      isCurrent ? 'text-amber-400/60' :
                                  'text-neutral-600'
                    }`}>
                      {month}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ACTIVE LOANS TABLE */}
      <div className="rounded-2xl border border-neutral-800 bg-[#121614] p-6">
        <div className="mb-5">
          <h2 className="font-semibold text-white">Active Circulating Loans</h2>
        </div>

        {metrics.active.length === 0 ? (
          <p className="py-10 text-center text-sm text-neutral-600">
            Hakuna mikopo inayoendelea.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-800 text-xs uppercase tracking-wider text-neutral-500">
                  <th className="pb-3 text-left">Loan ID</th>
                  <th className="pb-3 text-left">User</th>
                  <th className="pb-3 text-left">Amount</th>
                  <th className="pb-3 text-left">Progress</th>
                  <th className="pb-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody>
                {metrics.active.slice(0, 8).map((loan, idx) => {
                  const paid  = Number(loan.amount_paid || 0);
                  const total = Number(loan.total_repayable || 1);
                  const pct   = Math.min(100, (paid / total) * 100);
                  const lnId  = `LN-${String(idx + 1).padStart(4, '0')}`;
                  return (
                    <tr
                      key={loan.id}
                      className="border-b border-neutral-800/50 transition-colors hover:bg-neutral-900/40"
                    >
                      <td className="py-4 font-mono text-xs text-neutral-400">{lnId}</td>
                      <td className="py-4 font-semibold text-white">
                        {loan.office_clients?.full_name || '—'}
                      </td>
                      <td className="py-4 font-semibold text-white">{fmt(loan.amount)}</td>
                      <td className="py-4 w-44">
                        <div className="flex items-center gap-2">
                          <div className="relative h-1.5 flex-1 rounded-full bg-neutral-800">
                            <div
                              className="absolute left-0 top-0 h-1.5 rounded-full bg-amber-500 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="whitespace-nowrap text-[11px] text-neutral-500">
                            {pct.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-4">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                          Active
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}

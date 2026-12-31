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
const W=600, H=160, pL=48, pR=20, pT=16, pB=28;
const iW = W - pL - pR;
const iH = H - pT - pB;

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
    loans.forEach((l) => {
      const d = new Date(l.created_at);
      if (d.getFullYear() === year) data[d.getMonth()] += Number(l.amount || 0);
    });
    return data;
  }, [loans]);

  const currentMonth = new Date().getMonth();
  const visibleMonths = monthlyDisb
    .slice(0, currentMonth + 1)
    .map((val, i) => ({ val, month: MONTHS[i], i }));
  const maxDisb = Math.max(...visibleMonths.map((m) => m.val), 1);

  const pts = visibleMonths.map((m, idx) => {
    const x = pL + (visibleMonths.length < 2 ? iW / 2 : (idx / (visibleMonths.length - 1)) * iW);
    const y = pT + iH - (m.val / maxDisb) * iH;
    return { x, y, ...m };
  });
  const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath =
    pts.length > 0
      ? `M ${pts[0].x},${pT + iH} ` +
        pts.map((p) => `L ${p.x},${p.y}`).join(' ') +
        ` L ${pts[pts.length - 1].x},${pT + iH} Z`
      : '';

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
      <div className="space-y-1 py-2 text-center -mt-2">
        <h1 className="text-3xl font-black uppercase tracking-tight text-white leading-none">
          Integrated Microfinance <span className="text-amber-400">Management System</span>
        </h1>
        <h2 className="text-base font-semibold tracking-[0.2em] uppercase text-neutral-500">
          Omar Microfinance &nbsp;·&nbsp; Internal Office Portal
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
              <h2 className="font-semibold text-white">Disbursement Trend</h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Cumulative loan disbursements — {new Date().getFullYear()}
              </p>
            </div>
            <span className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-400">
              Live
            </span>
          </div>

          {metrics.disbursed === 0 ? (
            <div className="flex h-40 items-center justify-center text-sm text-neutral-600">
              Hakuna mikopo bado mwaka huu.
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full"
              style={{ height: '160px' }}
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = pT + iH * (1 - t);
                return (
                  <g key={t}>
                    <line x1={pL} y1={y} x2={W - pR} y2={y} stroke="#262626" strokeWidth="1" strokeDasharray="4,4" />
                    <text x={pL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#525252">
                      {fmtK(maxDisb * t)}
                    </text>
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#areaGrad)" />}

              {pts.length > 1 && (
                <polyline
                  points={polyline}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {pts.map((p) => (
                <g key={p.i}>
                  <circle cx={p.x} cy={p.y} r="4" fill="#f59e0b" stroke="#121614" strokeWidth="2" />
                  <text x={p.x} y={H - 4} textAnchor="middle" fontSize="10" fill="#737373">
                    {p.month}
                  </text>
                </g>
              ))}
            </svg>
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

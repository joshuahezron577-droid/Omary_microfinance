'use client';
'use client';

import { useEffect, useState } from 'react';
import { WalletCards, Search, RefreshCw, Trash2, CalendarClock, ChevronDown, ChevronUp, CheckCircle2, Clock3, AlertCircle, X } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const fmt = (v) =>
  `TZS ${Number(v || 0).toLocaleString('en-TZ', { maximumFractionDigits: 0 })}`;

const STATUS_MAP = {
  active:    { label: 'Inaendelea', color: 'text-amber-400',   border: 'border-amber-500/20',   bg: 'bg-amber-500/10'   },
  completed: { label: 'Imekamilika', color: 'text-emerald-400', border: 'border-emerald-500/20', bg: 'bg-emerald-500/10' },
  overdue:   { label: 'Imechelewa', color: 'text-rose-400',    border: 'border-rose-500/20',    bg: 'bg-rose-500/10'    },
};

export default function LoanControlPage() {
  const [loans, setLoans]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');
  const [expanded, setExpanded]   = useState(null);
  const [extending, setExtending] = useState(null);
  const [newDueDate, setNewDueDate] = useState('');
  const [deleting, setDeleting]     = useState(null);
  const [confirmLoan, setConfirmLoan] = useState(null); // loan to delete
  const [error, setError]         = useState('');
  const [success, setSuccess]     = useState('');

  const loadLoans = async () => {
    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase
      .from('office_loans')
      .select(`
        *,
        office_clients(full_name, phone, nida_id),
        repayments(id, amount, payment_method, paid_at),
        daily_revenue(id, revenue_date, is_confirmed, is_missed, paid_amount, expected_amount, missed_reason)
      `)
      .order('created_at', { ascending: false });
    setLoans(data || []);
    setLoading(false);
  };

  useEffect(() => { loadLoans(); }, []);

  const extendDueDate = async (loanId) => {
    if (!newDueDate) return;
    setError(''); setSuccess('');
    const supabase = createSupabaseBrowserClient();
    const { error: err } = await supabase
      .from('office_loans')
      .update({ due_date: newDueDate })
      .eq('id', loanId);
    if (err) { setError(err.message); return; }
    setSuccess('Tarehe ya mwisho imesasishwa.');
    setExtending(null); setNewDueDate('');
    await loadLoans();
    setTimeout(() => setSuccess(''), 3000);
  };

  const deleteLoan = async () => {
    if (!confirmLoan) return;
    setError(''); setSuccess('');
    const supabase = createSupabaseBrowserClient();
    await supabase.from('repayments').delete().eq('loan_id', confirmLoan.id);
    await supabase.from('daily_revenue').delete().eq('loan_id', confirmLoan.id);
    const { error: err } = await supabase.from('office_loans').delete().eq('id', confirmLoan.id);
    if (err) { setError(err.message); setConfirmLoan(null); return; }
    setSuccess('Mkopo umefutwa.');
    setConfirmLoan(null);
    setExpanded(null);
    await loadLoans();
    setTimeout(() => setSuccess(''), 3000);
  };

  const filtered = loans.filter((l) =>
    [l.office_clients?.full_name, l.office_clients?.phone, l.office_clients?.nida_id]
      .filter(Boolean).some((v) => v.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Loan Control</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Angalia kwa undani, extend tarehe, au futa mkopo.
        </p>
      </div>

      {error && <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">{success}</div>}

      {/* Search + refresh */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Tafuta kwa jina, simu, NIDA..."
            className="w-full rounded-xl border border-neutral-800 bg-neutral-900 py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-amber-500" />
        </div>
        <button onClick={loadLoans} disabled={loading}
          className="rounded-xl border border-neutral-800 bg-neutral-900 p-2.5 text-neutral-400 hover:text-white">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Loans list */}
      <div className="space-y-3">
        {filtered.map((loan) => {
          const st      = STATUS_MAP[loan.status] || STATUS_MAP.active;
          const total   = Number(loan.total_repayable || 0);
          const paid    = Number(loan.amount_paid || 0);
          const remaining = Math.max(0, total - paid);
          const pct     = total > 0 ? Math.min(100, (paid / total) * 100) : 0;
          const isOpen  = expanded === loan.id;

          return (
            <div key={loan.id} className="rounded-2xl border border-neutral-800 bg-[#121614] overflow-hidden">
              {/* Header row */}
              <div className="flex items-center justify-between p-5 cursor-pointer hover:bg-neutral-900/40 transition-colors"
                onClick={() => setExpanded(isOpen ? null : loan.id)}>
                <div className="flex items-center gap-4">
                  <div className="rounded-xl bg-amber-500/10 p-2 text-amber-400">
                    <WalletCards size={18} />
                  </div>
                  <div>
                    <p className="font-semibold text-white">{loan.office_clients?.full_name || '—'}</p>
                    <p className="text-xs text-neutral-500">{loan.office_clients?.phone} · {loan.duration_days} siku</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`rounded-full border px-3 py-1 text-[10px] font-semibold uppercase ${st.color} ${st.border} ${st.bg}`}>
                    {st.label}
                  </span>
                  <span className="text-sm font-bold text-white">{fmt(loan.amount)}</span>
                  {isOpen ? <ChevronUp size={16} className="text-neutral-500" /> : <ChevronDown size={16} className="text-neutral-500" />}
                </div>
              </div>

              {/* Expanded detail */}
              {isOpen && (
                <div className="border-t border-neutral-800 p-5 space-y-5">

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                    {[
                      { label: 'Mkopo', value: fmt(loan.amount), icon: WalletCards, tone: 'text-white' },
                      { label: 'Jumla', value: fmt(total), icon: WalletCards, tone: 'text-white' },
                      { label: 'Imelipwa', value: fmt(paid), icon: CheckCircle2, tone: 'text-emerald-400' },
                      { label: 'Iliyobaki', value: fmt(remaining), icon: Clock3, tone: 'text-rose-400' },
                    ].map(({ label, value, tone }) => (
                      <div key={label} className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-3">
                        <p className="text-neutral-500 mb-1">{label}</p>
                        <p className={`font-bold text-sm ${tone}`}>{value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Progress */}
                  <div>
                    <div className="flex justify-between text-[11px] text-neutral-500 mb-1.5">
                      <span>Maendeleo ya malipo</span>
                      <span>{pct.toFixed(0)}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-neutral-800">
                      <div className="h-2 rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  {/* Dates */}
                  <div className="flex gap-4 text-xs">
                    <div>
                      <p className="text-neutral-500">Tarehe ya Kuanza</p>
                      <p className="font-semibold text-white mt-0.5">{loan.start_date}</p>
                    </div>
                    <div>
                      <p className="text-neutral-500">Tarehe ya Mwisho</p>
                      <p className={`font-semibold mt-0.5 ${loan.status === 'overdue' ? 'text-rose-400' : 'text-white'}`}>
                        {loan.due_date}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-500">Kila Siku</p>
                      <p className="font-semibold text-amber-400 mt-0.5">{fmt(loan.daily_installment)}</p>
                    </div>
                  </div>

                  {/* Repayments history */}
                  {loan.repayments?.length > 0 && (
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">Historia ya Malipo</p>
                      <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                        {[...loan.repayments]
                          .sort((a, b) => new Date(b.paid_at) - new Date(a.paid_at))
                          .map((r) => (
                            <div key={r.id} className="flex items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/40 px-3 py-2 text-xs">
                              <span className="text-neutral-400">{new Date(r.paid_at).toLocaleDateString('en-TZ')}</span>
                              <span className="rounded-full border border-neutral-700 bg-neutral-800 px-2 py-0.5 text-[10px] text-neutral-400">{r.payment_method}</span>
                              <span className="font-bold text-emerald-400">{fmt(r.amount)}</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Missed payments */}
                  {loan.daily_revenue?.filter((d) => d.is_missed).length > 0 && (
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-rose-400 mb-2">
                        Siku Hakulipa ({loan.daily_revenue.filter((d) => d.is_missed).length})
                      </p>
                      <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                        {[...loan.daily_revenue.filter((d) => d.is_missed)]
                          .sort((a, b) => new Date(b.revenue_date) - new Date(a.revenue_date))
                          .map((d) => (
                            <div key={d.id} className="flex items-center justify-between rounded-xl border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs">
                              <span className="text-rose-300 font-semibold">{d.revenue_date}</span>
                              {d.missed_reason && (
                                <span className="text-neutral-500 truncate max-w-[120px]">{d.missed_reason}</span>
                              )}
                              <span className="font-bold text-rose-400">- {fmt(d.expected_amount)}</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap gap-3 pt-2 border-t border-neutral-800">

                    {/* Extend due date */}
                    {loan.status !== 'completed' && (
                      <div className="flex items-center gap-2">
                        {extending === loan.id ? (
                          <>
                            <input type="date" value={newDueDate}
                              onChange={(e) => setNewDueDate(e.target.value)}
                              min={loan.due_date}
                              className="rounded-xl border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-white outline-none focus:border-amber-500" />
                            <button onClick={() => extendDueDate(loan.id)}
                              className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-black hover:bg-amber-400">
                              Hifadhi
                            </button>
                            <button onClick={() => { setExtending(null); setNewDueDate(''); }}
                              className="rounded-xl border border-neutral-700 px-3 py-2 text-xs text-neutral-400 hover:text-white">
                              Ghairi
                            </button>
                          </>
                        ) : (
                          <button onClick={() => { setExtending(loan.id); setNewDueDate(loan.due_date); }}
                            className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-400 hover:bg-amber-500/20">
                            <CalendarClock size={13} /> Extend Tarehe
                          </button>
                        )}
                      </div>
                    )}

                    {/* Delete */}
                    <button onClick={() => setConfirmLoan(loan)}
                      className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/20">
                      <Trash2 size={13} /> Futa Mkopo
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {!loading && filtered.length === 0 && (
          <p className="py-10 text-center text-sm text-neutral-600">Hakuna mikopo iliyopatikana.</p>
        )}
      </div>

      {/* Delete confirmation modal */}
      {confirmLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-800 bg-[#121614] p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-2 text-rose-400">
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-white">Futa Mkopo</h3>
                  <p className="text-xs text-neutral-500 mt-0.5">Hatua hii haiwezi kurudishwa</p>
                </div>
              </div>
              <button onClick={() => setConfirmLoan(null)} className="text-neutral-500 hover:text-white">
                <X size={16} />
              </button>
            </div>

            <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-1 text-sm">
              <p className="font-semibold text-white">{confirmLoan.office_clients?.full_name}</p>
              <p className="text-xs text-neutral-500">{confirmLoan.office_clients?.phone}</p>
              <p className="text-xs text-neutral-500 mt-1">
                Mkopo: <span className="text-white font-semibold">{fmt(confirmLoan.amount)}</span>
                {' · '}Status: <span className={STATUS_MAP[confirmLoan.status]?.color}>{STATUS_MAP[confirmLoan.status]?.label}</span>
              </p>
            </div>

            <p className="text-xs text-neutral-400">
              Utafuta mkopo huu pamoja na malipo yake yote na rekodi za mapato. Je, una uhakika?
            </p>

            <div className="flex gap-3">
              <button onClick={() => setConfirmLoan(null)}
                className="flex-1 rounded-xl border border-neutral-700 py-3 text-sm font-semibold text-neutral-300 hover:text-white transition-all">
                Hapana, Rudi
              </button>
              <button onClick={deleteLoan}
                className="flex-1 rounded-xl bg-rose-500 py-3 text-sm font-bold text-white hover:bg-rose-400 transition-all">
                Ndiyo, Futa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

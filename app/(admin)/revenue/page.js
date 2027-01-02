'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote, CalendarDays, CheckCircle2, RefreshCw,
  AlertCircle, X, Hash,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const fmt = (v) =>
  `TZS ${Number(v || 0).toLocaleString('en-TZ', { maximumFractionDigits: 0 })}`;
const todayStr = () => new Date().toISOString().slice(0, 10);

const METHODS = [
  { value: 'cash',         label: 'Taslimu'      },
  { value: 'mpesa',        label: 'M-Pesa'       },
  { value: 'airtel_money', label: 'Airtel Money' },
  { value: 'tigo_pesa',    label: 'Tigo Pesa'    },
];

export default function RevenuePage() {
  const [entries, setEntries]               = useState([]);
  const [loading, setLoading]               = useState(true);
  const [error, setError]                   = useState('');
  const [view, setView]                     = useState('pending');
  const [modal, setModal]                   = useState(null);
  const [modalMode, setModalMode]           = useState('paid');
  const [days, setDays]                     = useState('1');
  const [method, setMethod]                 = useState('cash');
  const [smsRef, setSmsRef]                 = useState('');
  const [saving, setSaving]                 = useState(false);
  const [missedEntries, setMissedEntries]   = useState([]);
  const [selectedMissed, setSelectedMissed] = useState([]);
  const [expandedClient, setExpandedClient] = useState(null);
  const [deletingMissed, setDeletingMissed] = useState(null);

  const loadEntries = useCallback(async () => {
    setLoading(true); setError('');
    const supabase = createSupabaseBrowserClient();
    const today = todayStr();

    const { data: activeLoans } = await supabase
      .from('office_loans').select('id, client_id, daily_installment, due_date').eq('status', 'active');
    const { data: existing } = await supabase
      .from('daily_revenue').select('loan_id').eq('revenue_date', today);
    const existingIds = new Set((existing || []).map((e) => e.loan_id));
    const toInsert = (activeLoans || [])
      .filter((l) => !existingIds.has(l.id) && l.due_date >= today)
      .map((l) => ({ loan_id: l.id, client_id: l.client_id, expected_amount: l.daily_installment, revenue_date: today }));
    if (toInsert.length > 0) await supabase.from('daily_revenue').insert(toInsert);

    const { data, error: fetchError } = await supabase
      .from('daily_revenue')
      .select(`*, office_loans(id, daily_installment, total_repayable, amount_paid, amount, office_clients(id, full_name, phone, photo_url))`)
      .order('revenue_date', { ascending: true });
    if (fetchError) setError(fetchError.message);
    else setEntries(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { loadEntries(); }, [loadEntries]);

  const openModal = async (entry) => {
    setModal(entry); setModalMode('paid'); setDays('1'); setMethod('cash'); setSmsRef(''); setError(''); setSelectedMissed([]);
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase
      .from('daily_revenue').select('id, revenue_date, expected_amount')
      .eq('loan_id', entry.loan_id).eq('is_missed', true).eq('is_confirmed', true)
      .order('revenue_date', { ascending: true });
    setMissedEntries(data || []);
  };

  const confirmPayment = async () => {
    if (!modal) return;
    const daysNum = Number(days);
    if (!daysNum || daysNum < 1) { setError('Weka idadi ya siku sahihi.'); return; }
    setSaving(true); setError('');
    const supabase = createSupabaseBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError('Haujaingia.'); setSaving(false); return; }
    const daily = Number(modal.office_loans?.daily_installment || 0);
    const amount = daily * daysNum;

    if (modalMode === 'paid') {
      const missedAmount = selectedMissed.length * daily;
      const totalAmount  = amount + missedAmount;
      const { error: repErr } = await supabase.from('repayments').insert({
        loan_id: modal.loan_id, amount: totalAmount, payment_method: method,
        reference: smsRef.trim() || null, recorded_by: user.id,
        paid_at: new Date(`${modal.revenue_date}T12:00:00`).toISOString(),
      });
      if (repErr) { setError(repErr.message); setSaving(false); return; }
      await supabase.from('daily_revenue').update({
        paid_amount: amount, is_confirmed: true, confirmed_by: user.id, confirmed_at: new Date().toISOString(),
      }).eq('id', modal.id);
      if (selectedMissed.length > 0) {
        await supabase.from('daily_revenue').update({
          is_missed: false, paid_amount: daily, confirmed_by: user.id, confirmed_at: new Date().toISOString(),
        }).in('id', selectedMissed);
      }
      if (daysNum > 1) {
        const { data: pastEntries } = await supabase.from('daily_revenue').select('id')
          .eq('loan_id', modal.loan_id).eq('is_confirmed', false).lt('revenue_date', modal.revenue_date)
          .order('revenue_date', { ascending: false }).limit(daysNum - 1);
        if (pastEntries?.length) {
          await supabase.from('daily_revenue').update({
            paid_amount: daily, is_confirmed: true, confirmed_by: user.id, confirmed_at: new Date().toISOString(),
          }).in('id', pastEntries.map((e) => e.id));
        }
      }
    } else {
      await supabase.from('daily_revenue').update({
        is_confirmed: true, is_missed: true, paid_amount: 0,
        missed_reason: smsRef.trim() || null, missed_by: user.id, missed_at: new Date().toISOString(),
      }).eq('id', modal.id);
      if (daysNum > 1) {
        const { data: pastEntries } = await supabase.from('daily_revenue').select('id')
          .eq('loan_id', modal.loan_id).eq('is_confirmed', false).lt('revenue_date', modal.revenue_date)
          .order('revenue_date', { ascending: false }).limit(daysNum - 1);
        if (pastEntries?.length) {
          await supabase.from('daily_revenue').update({
            is_confirmed: true, is_missed: true, paid_amount: 0, missed_by: user.id, missed_at: new Date().toISOString(),
          }).in('id', pastEntries.map((e) => e.id));
        }
      }
    }
    setSaving(false); setModal(null); await loadEntries();
  };

  const deleteMissedEntry = async (entryId) => {
    setDeletingMissed(entryId);
    const supabase = createSupabaseBrowserClient();
    await supabase.from('daily_revenue').delete().eq('id', entryId);
    setDeletingMissed(null);
    await loadEntries();
  };

  const today      = todayStr();
  const pending    = entries.filter((e) => !e.is_confirmed);
  const confirmed  = entries.filter((e) => e.is_confirmed);
  const overdue    = pending.filter((e) => e.revenue_date < today);
  const totalExpected  = entries.filter((e) => e.revenue_date === today).reduce((s, e) => s + Number(e.expected_amount || 0), 0);
  const totalCollected = confirmed.filter((e) => e.revenue_date === today).reduce((s, e) => s + Number(e.paid_amount || 0), 0);

  const displayEntries = view === 'pending' ? pending : entries;

  const groupedClients = useMemo(() => {
    const map = new Map();
    displayEntries.forEach((e) => {
      const clientId = e.office_loans?.office_clients?.id || 'unknown';
      if (!map.has(clientId)) map.set(clientId, { client: e.office_loans?.office_clients, entries: [] });
      map.get(clientId).entries.push(e);
    });
    return Array.from(map.values());
  }, [displayEntries]);

  const todayStats = useMemo(() => ({
    todayTotal:     entries.filter((e) => e.revenue_date === today).length,
    confirmedToday: confirmed.filter((e) => e.revenue_date === today).length,
    overdueCount:   overdue.length,
    collected:      totalCollected,
  }), [entries, confirmed, overdue, today, totalCollected]);

  const modalDaily     = Number(modal?.office_loans?.daily_installment || 0);
  const modalAmount    = modalDaily * (Number(days) || 0) + (modalMode === 'paid' ? selectedMissed.length * modalDaily : 0);
  const modalRemaining = modal
    ? Math.max(0, Number(modal.office_loans?.total_repayable || 0) - Number(modal.office_loans?.amount_paid || 0))
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Mapato ya Kila Siku</h1>
          <p className="mt-1 text-sm text-neutral-400">Chagua mteja, weka siku na njia ya malipo, kisha thibitisha.</p>
        </div>
        <button onClick={loadEntries} disabled={loading}
          className="rounded-xl border border-neutral-800 bg-neutral-900 p-2 text-neutral-400 hover:text-white self-start">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {error && !modal && <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Wateja Leo',         value: todayStats.todayTotal,     icon: CalendarDays, tone: 'text-blue-400'    },
          { label: 'Wamelipa Leo',        value: todayStats.confirmedToday, icon: CheckCircle2, tone: 'text-emerald-400' },
          { label: 'Deni la Nyuma',       value: todayStats.overdueCount,   icon: AlertCircle,  tone: 'text-rose-400'   },
          { label: 'Jumla Iliyokusanywa', value: fmt(todayStats.collected), icon: Banknote,     tone: 'text-amber-400'  },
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

      {overdue.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 p-4">
          <AlertCircle size={16} className="text-rose-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold text-rose-400">Deni la Nyuma — siku {overdue.length}</p>
            <p className="text-xs text-rose-300 mt-0.5">Wateja {overdue.length} hawakuthibitishwa siku zilizopita.</p>
          </div>
        </div>
      )}

      {/* View toggle */}
      <div className="flex gap-2">
        {[
          { key: 'pending', label: `Hawajalipa (${pending.length})` },
          { key: 'all',     label: `Wote (${entries.length})`       },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setView(key)}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold transition-all ${
              view === key ? 'border-amber-500/40 bg-amber-500/20 text-amber-400' : 'border-neutral-800 bg-neutral-900 text-neutral-500 hover:text-white'
            }`}>{label}</button>
        ))}
      </div>

      {/* Grouped list */}
      {loading ? (
        <div className="py-16 text-center text-sm text-neutral-600">Inapakia...</div>
      ) : groupedClients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-700 bg-[#121614] p-10 text-center">
          <p className="text-sm text-neutral-500">{view === 'pending' ? '' : 'Hakuna rekodi bado.'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {groupedClients.map(({ client, entries: clientEntries }) => {
            const clientId     = client?.id || 'unknown';
            const isExpanded   = expandedClient === clientId;
            const totalPaid    = clientEntries.filter((e) => e.is_confirmed && !e.is_missed).reduce((s, e) => s + Number(e.paid_amount || 0), 0);
            const missedCount  = clientEntries.filter((e) => e.is_missed).length;
            const pendingCount = clientEntries.filter((e) => !e.is_confirmed).length;
            const loan         = clientEntries[0]?.office_loans;
            const remaining    = loan ? Math.max(0, Number(loan.total_repayable) - Number(loan.amount_paid || 0)) : 0;

            return (
              <div key={clientId} className="rounded-2xl border border-neutral-800 bg-[#121614] overflow-hidden">

                {/* Client header row */}
                <div className="flex items-center gap-4 p-4 cursor-pointer hover:bg-neutral-900/50 transition-colors"
                  onClick={() => setExpandedClient(isExpanded ? null : clientId)}>
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl bg-neutral-800 border border-neutral-700">
                    {client?.photo_url ? (
                      <img src={client.photo_url} alt={client.full_name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-base font-bold text-amber-400">
                        {client?.full_name?.charAt(0) || '?'}
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-bold text-white">{client?.full_name || '—'}</p>
                    <p className="text-xs text-neutral-500 mt-0.5">{client?.phone}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap justify-end">
                    <span className="text-xs text-neutral-600">{clientEntries.length} rekodi</span>
                    {totalPaid > 0 && <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">{fmt(totalPaid)}</span>}
                    {missedCount > 0 && <span className="rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-400">{missedCount} missed</span>}
                    {pendingCount > 0 && <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-400">{pendingCount} pending</span>}
                    <span className={`text-neutral-500 text-xs transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}>▼</span>
                  </div>
                </div>

                {/* Expanded records */}
                {isExpanded && (
                  <div className="border-t border-neutral-800 divide-y divide-neutral-800/50">
                    <div className="px-4 py-2 bg-neutral-900/40 flex items-center justify-between text-xs">
                      <span className="text-neutral-500">Outstanding</span>
                      <span className="font-bold text-rose-400">{fmt(remaining)}</span>
                    </div>
                    {clientEntries.map((entry) => {
                      const isToday = entry.revenue_date === today;
                      return (
                        <div key={entry.id} className="flex items-center justify-between px-4 py-3 hover:bg-neutral-900/30 transition-colors">
                          <div className="flex items-center gap-3">
                            <span className={`text-xs font-semibold ${isToday ? 'text-blue-400' : 'text-neutral-300'}`}>
                              {entry.revenue_date}{isToday && <span className="ml-1 text-[10px]">(Leo)</span>}
                            </span>
                            <span className="text-xs font-bold text-amber-400">{fmt(entry.expected_amount)}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {entry.is_confirmed ? (
                              <>
                                <span className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                                  entry.is_missed
                                    ? 'border-rose-500/20 bg-rose-500/10 text-rose-400'
                                    : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                                }`}>
                                  {entry.is_missed ? '✗ Hakulipa' : '✓ Amelipa'}
                                </span>
                                {entry.is_missed && (
                                  <button onClick={() => deleteMissedEntry(entry.id)} disabled={deletingMissed === entry.id}
                                    className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-400 hover:bg-rose-500/20 disabled:opacity-50 transition-all">
                                    {deletingMissed === entry.id ? '...' : 'Futa'}
                                  </button>
                                )}
                              </>
                            ) : (
                              <button onClick={() => openModal(entry)}
                                className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-black hover:bg-emerald-400">
                                Thibitisha
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          <div className="flex items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/40 px-5 py-4">
            <span className="text-sm text-neutral-400">Jumla iliyokusanywa leo</span>
            <span className="text-xl font-bold text-emerald-400">{fmt(totalCollected)}</span>
          </div>
        </div>
      )}

      {/* CONFIRM MODAL */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-neutral-800 bg-[#121614] shadow-2xl overflow-hidden">

            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-neutral-800">
                  {modal.office_loans?.office_clients?.photo_url ? (
                    <img src={modal.office_loans.office_clients.photo_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-sm font-bold text-amber-400">
                      {modal.office_loans?.office_clients?.full_name?.charAt(0) || '?'}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-white">{modal.office_loans?.office_clients?.full_name}</h3>
                  <div className="flex items-center gap-3 mt-0.5 text-xs text-neutral-500">
                    <span>Outstanding: <span className="text-rose-400 font-bold">{fmt(modalRemaining)}</span></span>
                    <span>·</span>
                    <span>Kila siku: <span className="text-amber-400 font-bold">{fmt(modalDaily)}</span></span>
                  </div>
                </div>
              </div>
              <button onClick={() => setModal(null)} className="text-neutral-500 hover:text-white p-1"><X size={18} /></button>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 border-b border-neutral-800">
              {[
                { mode: 'paid',   label: '✓ Amelipa',  active: 'border-emerald-500 text-emerald-400 bg-emerald-500/5' },
                { mode: 'missed', label: '✗ Hajalipa', active: 'border-rose-500 text-rose-400 bg-rose-500/5'          },
              ].map(({ mode, label, active }) => (
                <button key={mode} onClick={() => setModalMode(mode)}
                  className={`py-3 text-sm font-bold transition-all border-b-2 ${
                    modalMode === mode ? active : 'border-transparent text-neutral-500 hover:text-white'
                  }`}>{label}</button>
              ))}
            </div>

            {error && <div className="mx-6 mt-4 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}

            {/* Body 2 columns */}
            <div className="grid grid-cols-2 divide-x divide-neutral-800">

              {/* LEFT */}
              <div className="p-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">Idadi ya Siku</label>
                  <input type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)}
                    className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm text-white outline-none focus:border-amber-500" />
                  {Number(days) > 1 && modalMode === 'paid' && (
                    <p className="mt-1 text-xs text-neutral-500">{Number(days)} x {fmt(modalDaily)} = <span className="text-amber-400 font-bold">{fmt(modalDaily * Number(days))}</span></p>
                  )}
                </div>

                {modalMode === 'paid' && missedEntries.length > 0 && (
                  <div>
                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">Lipa Deni la Nyuma</label>
                    <div className="space-y-2">
                      {missedEntries.map((m) => {
                        const isSel = selectedMissed.includes(m.id);
                        return (
                          <button key={m.id} type="button"
                            onClick={() => setSelectedMissed((p) => isSel ? p.filter((id) => id !== m.id) : [...p, m.id])}
                            className={`w-full flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                              isSel ? 'border-amber-500/40 bg-amber-500/10 text-amber-400' : 'border-neutral-800 bg-neutral-900 text-neutral-500 hover:text-white'
                            }`}>
                            <span>{m.revenue_date}</span>
                            <span>{fmt(m.expected_amount)}</span>
                            {isSel && <span className="text-emerald-400">✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT */}
              <div className="p-6 space-y-4">
                {modalMode === 'paid' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">Njia ya Malipo</label>
                    <div className="grid grid-cols-2 gap-2">
                      {METHODS.map(({ value, label }) => (
                        <button key={value} type="button" onClick={() => setMethod(value)}
                          className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                            method === value ? 'border-amber-500/40 bg-amber-500/20 text-amber-400' : 'border-neutral-800 bg-neutral-900 text-neutral-500 hover:text-white'
                          }`}>{label}</button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-neutral-300">
                    {modalMode === 'paid' ? 'SMS / Reference ID' : 'Sababu'}{' '}
                    <span className="text-neutral-600 font-normal">(si lazima)</span>
                  </label>
                  <div className="relative">
                    <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                    <input value={smsRef} onChange={(e) => setSmsRef(e.target.value)}
                      placeholder={modalMode === 'paid' ? 'mfano: SI87234567' : 'mfano: Alikuwa mgonjwa'}
                      className="w-full rounded-xl border border-neutral-800 bg-neutral-900 py-3 pl-9 pr-4 text-sm text-white outline-none focus:border-amber-500" />
                  </div>
                </div>

                <div className={`rounded-xl border px-4 py-4 ${modalMode === 'paid' ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-rose-500/20 bg-rose-500/5'}`}>
                  <p className="text-xs text-neutral-400 mb-1">{modalMode === 'paid' ? 'Jumla ya kulipwa' : 'Hakulipa'}</p>
                  <p className={`text-2xl font-bold ${modalMode === 'paid' ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {modalMode === 'paid' ? fmt(modalAmount) : fmt(modalDaily * Number(days || 1))}
                  </p>
                  {modalMode === 'paid' && selectedMissed.length > 0 && (
                    <p className="text-xs text-neutral-500 mt-1">
                      Leo ({fmt(modalDaily * Number(days || 1))}) + Deni ({fmt(selectedMissed.length * modalDaily)})
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex gap-3 px-6 py-4 border-t border-neutral-800">
              <button onClick={() => setModal(null)}
                className="flex-1 rounded-xl border border-neutral-700 py-3 text-sm font-semibold text-neutral-300 hover:text-white">
                Ghairi
              </button>
              <button onClick={confirmPayment} disabled={saving || !Number(days)}
                className={`flex-1 rounded-xl py-3 text-sm font-bold disabled:opacity-60 transition-all ${
                  modalMode === 'paid' ? 'bg-emerald-500 hover:bg-emerald-400 text-black' : 'bg-rose-500 hover:bg-rose-400 text-white'
                }`}>
                {saving ? 'Inahifadhi...' : modalMode === 'paid' ? 'Thibitisha Amelipa' : 'Thibitisha Hajalipa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

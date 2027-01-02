'use client';

import { useEffect, useMemo, useState } from 'react';
import { Banknote, CalendarDays, RefreshCw, Download, ChevronDown } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const fmt = (v) =>
  `TZS ${Number(v || 0).toLocaleString('en-TZ', { maximumFractionDigits: 0 })}`;

const METHOD_LABELS = {
  cash: 'Taslimu', mpesa: 'M-Pesa',
  airtel_money: 'Airtel Money', tigo_pesa: 'Tigo Pesa',
};

const isOlderThanOneWeek = (dateStr) =>
  Date.now() - new Date(dateStr).getTime() >= 7 * 24 * 60 * 60 * 1000;

const downloadPDF = (r) => {
  const client = r.office_loans?.office_clients?.full_name || 'Mteja';
  const date   = new Date(r.paid_at).toLocaleString('en-TZ');
  const method = METHOD_LABELS[r.payment_method] || r.payment_method;
  const ref    = r.reference ? `Ref: ${r.reference}` : '';
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/>
    <title>Risiti</title>
    <style>body{font-family:Arial,sans-serif;padding:40px;color:#111}
    h1{font-size:20px;margin-bottom:4px}.sub{color:#666;font-size:13px;margin-bottom:30px}
    table{width:100%;border-collapse:collapse}td{padding:10px 8px;border-bottom:1px solid #eee;font-size:14px}
    td:first-child{color:#666;width:40%}td:last-child{font-weight:bold}
    .total{font-size:18px;color:#16a34a}.footer{margin-top:40px;font-size:11px;color:#aaa;text-align:center}
    </style></head><body>
    <h1>Omar Microfinance</h1><div class="sub">Risiti ya Malipo</div>
    <table>
      <tr><td>Mteja</td><td>${client}</td></tr>
      <tr><td>Kiasi</td><td class="total">${fmt(r.amount)}</td></tr>
      <tr><td>Njia</td><td>${method}</td></tr>
      <tr><td>Tarehe</td><td>${date}</td></tr>
      ${ref ? `<tr><td>Kumbukumbu</td><td>${ref}</td></tr>` : ''}
    </table>
    <div class="footer">Omar Microfinance &copy; ${new Date().getFullYear()}</div>
    </body></html>`;
  const blob = new Blob([html], { type: 'text/html' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `risiti-${client.replace(/\s/g,'-')}-${r.id.slice(0,8)}.html`;
  a.click(); URL.revokeObjectURL(url);
};

export default function RepaymentsPage() {
  const [repayments, setRepayments]       = useState([]);
  const [loading, setLoading]             = useState(true);
  const [expandedClient, setExpandedClient] = useState(null);

  const loadData = async () => {
    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase
      .from('repayments')
      .select('*, office_loans(id, amount, office_clients(id, full_name, phone, photo_url))')
      .order('paid_at', { ascending: false });
    setRepayments(data || []);
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const todayTotal = repayments
    .filter((r) => new Date(r.paid_at).toISOString().slice(0,10) === new Date().toISOString().slice(0,10))
    .reduce((s, r) => s + Number(r.amount || 0), 0);

  // Group per client
  const groupedClients = useMemo(() => {
    const map = new Map();
    repayments.forEach((r) => {
      const clientId = r.office_loans?.office_clients?.id || 'unknown';
      if (!map.has(clientId)) {
        map.set(clientId, {
          client: r.office_loans?.office_clients,
          records: [],
        });
      }
      map.get(clientId).records.push(r);
    });
    return Array.from(map.values());
  }, [repayments]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Historia ya Malipo</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Rekodi zote — PDF inapatikana baada ya wiki 1.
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

      {/* Grouped list */}
      <div className="space-y-3">
        {groupedClients.map(({ client, records }) => {
          const clientId   = client?.id || 'unknown';
          const isExpanded = expandedClient === clientId;
          const totalPaid  = records.reduce((s, r) => s + Number(r.amount || 0), 0);

          return (
            <div key={clientId} className="rounded-2xl border border-neutral-800 bg-[#121614] overflow-hidden">

              {/* Client header */}
              <div
                className="flex items-center gap-4 p-4 cursor-pointer hover:bg-neutral-900/50 transition-colors"
                onClick={() => setExpandedClient(isExpanded ? null : clientId)}
              >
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
                <div className="flex items-center gap-3">
                  <span className="text-xs text-neutral-500">{records.length} rekodi</span>
                  <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">
                    {fmt(totalPaid)}
                  </span>
                  <ChevronDown size={14} className={`text-neutral-500 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                </div>
              </div>

              {/* Expanded records */}
              {isExpanded && (
                <div className="border-t border-neutral-800 divide-y divide-neutral-800/50">
                  {records.map((r) => {
                    const canDownload = isOlderThanOneWeek(r.paid_at);
                    return (
                      <div key={r.id} className="flex items-center justify-between px-4 py-3 hover:bg-neutral-900/30 transition-colors">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-neutral-300">
                              {new Date(r.paid_at).toLocaleString('en-TZ')}
                            </span>
                            <span className="rounded-full border border-neutral-700 bg-neutral-800 px-2 py-0.5 text-[10px] text-neutral-400">
                              {METHOD_LABELS[r.payment_method] || r.payment_method}
                            </span>
                          </div>
                          {r.reference && (
                            <p className="text-[11px] text-neutral-500">#{r.reference}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-emerald-400">{fmt(r.amount)}</span>
                          {canDownload ? (
                            <button onClick={() => downloadPDF(r)}
                              className="flex items-center gap-1.5 rounded-lg border border-blue-500/20 bg-blue-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-blue-400 hover:bg-blue-500/20 transition-all">
                              <Download size={11} /> PDF
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {!loading && repayments.length === 0 && (
          <p className="py-10 text-center text-sm text-neutral-600">Hakuna malipo bado.</p>
        )}
      </div>

      {/* PDF info box */}
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 px-5 py-4 flex items-center gap-3">
        <Download size={15} className="text-blue-400 shrink-0" />
        <p className="text-xs font-bold text-neutral-300 uppercase tracking-wider">PDF Download</p>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { Banknote, CalendarDays, RefreshCw, Download } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const fmt = (v) =>
  `TZS ${Number(v || 0).toLocaleString('en-TZ', { maximumFractionDigits: 0 })}`;

const METHOD_LABELS = {
  cash: 'Taslimu', mpesa: 'M-Pesa',
  airtel_money: 'Airtel Money', tigo_pesa: 'Tigo Pesa',
};

// Repayment inapakuliwa kama PDF baada ya wiki 1
const isOlderThanOneWeek = (dateStr) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  return diff >= 7 * 24 * 60 * 60 * 1000;
};

const downloadPDF = (r) => {
  const client  = r.office_loans?.office_clients?.full_name || 'Mteja';
  const date    = new Date(r.paid_at).toLocaleString('en-TZ');
  const method  = METHOD_LABELS[r.payment_method] || r.payment_method;
  const ref     = r.reference ? `Ref: ${r.reference}` : '';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8"/>
      <title>Risiti ya Malipo</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 40px; color: #111; }
        h1 { font-size: 20px; margin-bottom: 4px; }
        .sub { color: #666; font-size: 13px; margin-bottom: 30px; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 10px 8px; border-bottom: 1px solid #eee; font-size: 14px; }
        td:first-child { color: #666; width: 40%; }
        td:last-child { font-weight: bold; }
        .total { font-size: 18px; color: #16a34a; }
        .footer { margin-top: 40px; font-size: 11px; color: #aaa; text-align: center; }
      </style>
    </head>
    <body>
      <h1>Omar Microfinance</h1>
      <div class="sub">Risiti ya Malipo</div>
      <table>
        <tr><td>Mteja</td><td>${client}</td></tr>
        <tr><td>Kiasi</td><td class="total">${fmt(r.amount)}</td></tr>
        <tr><td>Njia</td><td>${method}</td></tr>
        <tr><td>Tarehe</td><td>${date}</td></tr>
        ${ref ? `<tr><td>Kumbukumbu</td><td>${ref}</td></tr>` : ''}
      </table>
      <div class="footer">Omar Microfinance &copy; ${new Date().getFullYear()}</div>
    </body>
    </html>
  `;

  const blob = new Blob([html], { type: 'text/html' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `risiti-${client.replace(/\s/g, '-')}-${r.id.slice(0, 8)}.html`;
  a.click();
  URL.revokeObjectURL(url);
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
            Rekodi zote — thibitisha malipo mapya kwenye Mapato. PDF inapatikana baada ya wiki 1.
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
          {repayments.map((r) => {
            const canDownload = isOlderThanOneWeek(r.paid_at);
            return (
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
                <div className="flex items-center gap-4 sm:justify-end">
                  <div className="text-left sm:text-right">
                    <p className="font-bold text-emerald-400">{fmt(r.amount)}</p>
                    <p className="mt-1 text-[11px] text-neutral-500">
                      {new Date(r.paid_at).toLocaleString('en-TZ')}
                    </p>
                  </div>
                  {canDownload ? (
                    <button onClick={() => downloadPDF(r)}
                      className="flex items-center gap-1.5 rounded-xl border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-[11px] font-semibold text-blue-400 hover:bg-blue-500/20 transition-all">
                      <Download size={12} /> PDF
                    </button>
                  ) : (
                    <span className="text-[10px] text-neutral-700 whitespace-nowrap">
                      PDF baada ya wiki 1
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          {!loading && repayments.length === 0 && (
            <p className="py-10 text-center text-sm text-neutral-600">Hakuna malipo bado.</p>
          )}
        </div>
      </div>
    </div>
  );
}

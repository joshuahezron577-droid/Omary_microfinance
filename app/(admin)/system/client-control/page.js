'use client';

import { useEffect, useState } from 'react';
import { Search, RefreshCw, Trash2, UserRound, ShieldOff, ShieldCheck, AlertTriangle, X } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function ClientControlPage() {
  const [clients, setClients]         = useState([]);
  const [loading, setLoading]         = useState(true);
  const [search, setSearch]           = useState('');
  const [error, setError]             = useState('');
  const [success, setSuccess]         = useState('');
  const [confirmClient, setConfirmClient] = useState(null); // client to delete

  const loadClients = async () => {
    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase
      .from('office_clients')
      .select('*, office_loans(id, status)')
      .order('created_at', { ascending: false });
    setClients(data || []);
    setLoading(false);
  };

  useEffect(() => { loadClients(); }, []);

  const toggleActive = async (client) => {
    setError(''); setSuccess('');
    const supabase = createSupabaseBrowserClient();
    const newVal = !client.is_active;
    const { error: err } = await supabase
      .from('office_clients').update({ is_active: newVal }).eq('id', client.id);
    if (err) { setError(err.message); return; }
    setSuccess(`${client.full_name} ${newVal ? 'ameamilishwa' : 'amezuiliwa'}.`);
    await loadClients();
    setTimeout(() => setSuccess(''), 3000);
  };

  const deleteClient = async () => {
    if (!confirmClient) return;
    setError(''); setSuccess('');
    const supabase = createSupabaseBrowserClient();

    // futa picha kwenye Storage
    if (confirmClient.photo_url) {
      const path = confirmClient.photo_url.split('/client-photos/')[1];
      if (path) await supabase.storage.from('client-photos').remove([path]);
    }

    // pata loans zote za client
    const { data: loans } = await supabase
      .from('office_loans')
      .select('id')
      .eq('client_id', confirmClient.id);

    const loanIds = (loans || []).map((l) => l.id);

    // futa repayments + daily_revenue za loans hizo
    if (loanIds.length > 0) {
      await supabase.from('repayments').delete().in('loan_id', loanIds);
      await supabase.from('daily_revenue').delete().in('loan_id', loanIds);
      await supabase.from('office_loans').delete().in('id', loanIds);
    }

    // sasa futa client
    const { error: err } = await supabase
      .from('office_clients').delete().eq('id', confirmClient.id);
    if (err) { setError(err.message); setConfirmClient(null); return; }

    setSuccess(`${confirmClient.full_name} amefutwa pamoja na mikopo yake yote.`);
    setConfirmClient(null);
    await loadClients();
    setTimeout(() => setSuccess(''), 4000);
  };

  const filtered = clients.filter((c) =>
    [c.full_name, c.phone, c.nida_id, c.email].filter(Boolean)
      .some((v) => v.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Client Control</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Zuia au futa wateja. Mteja mwenye mkopo unaoendelea hawezi kufutwa.
        </p>
      </div>

      {error && <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">{success}</div>}

      {/* Delete confirmation modal */}
      {confirmClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-neutral-800 bg-[#121614] p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-2 text-rose-400">
                  <AlertTriangle size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-white">Futa Mteja</h3>
                  <p className="text-xs text-neutral-500 mt-0.5">Hatua hii haiwezi kurudishwa</p>
                </div>
              </div>
              <button onClick={() => setConfirmClient(null)} className="text-neutral-500 hover:text-white">
                <X size={16} />
              </button>
            </div>

            <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-neutral-800">
                  {confirmClient.photo_url ? (
                    <img src={confirmClient.photo_url} alt={confirmClient.full_name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-amber-400">
                      <UserRound size={16} />
                    </div>
                  )}
                </div>
                <div>
                  <p className="font-semibold text-white">{confirmClient.full_name}</p>
                  <p className="text-xs text-neutral-500">{confirmClient.phone}</p>
                </div>
              </div>
            </div>

            <p className="text-xs text-neutral-400">
              Utafuta mteja huyu, picha yake, na mikopo yake yote kwenye mfumo. Je, una uhakika?
            </p>

            <div className="flex gap-3">
              <button onClick={() => setConfirmClient(null)}
                className="flex-1 rounded-xl border border-neutral-700 py-3 text-sm font-semibold text-neutral-300 hover:text-white transition-all">
                Hapana, Rudi
              </button>
              <button onClick={deleteClient}
                className="flex-1 rounded-xl bg-rose-500 py-3 text-sm font-bold text-white hover:bg-rose-400 transition-all">
                Ndiyo, Futa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Tafuta mteja..."
            className="w-full rounded-xl border border-neutral-800 bg-neutral-900 py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-amber-500" />
        </div>
        <button onClick={loadClients} disabled={loading}
          className="rounded-xl border border-neutral-800 bg-neutral-900 p-2.5 text-neutral-400 hover:text-white">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Clients list */}
      <div className="rounded-2xl border border-neutral-800 bg-[#121614] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-800 text-xs uppercase tracking-wider text-neutral-500">
              <th className="px-5 py-3 text-left">Mteja</th>
              <th className="px-5 py-3 text-left">Simu</th>
              <th className="px-5 py-3 text-left">Mikopo</th>
              <th className="px-5 py-3 text-left">Hali</th>
              <th className="px-5 py-3 text-left">Vitendo</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((client) => {
              const totalLoans  = (client.office_loans || []).length;
              const activeLoans = (client.office_loans || []).filter((l) => l.status === 'active').length;
              const isActive    = client.is_active !== false;

              return (
                <tr key={client.id} className="border-b border-neutral-800/50 hover:bg-neutral-900/30 transition-colors">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-neutral-800">
                        {client.photo_url ? (
                          <img src={client.photo_url} alt={client.full_name} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-amber-400">
                            <UserRound size={16} />
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-white">{client.full_name}</p>
                        <p className="text-xs text-neutral-500">{client.nida_id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-neutral-300 text-xs">{client.phone}</td>
                  <td className="px-5 py-4 text-xs">
                    <span className="text-neutral-300">{totalLoans} jumla</span>
                    {activeLoans > 0 && (
                      <span className="ml-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-400">
                        {activeLoans} active
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase ${
                      isActive
                        ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                        : 'border-rose-500/20 bg-rose-500/10 text-rose-400'
                    }`}>
                      {isActive ? 'Active' : 'Imezuiliwa'}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <button onClick={() => toggleActive(client)}
                        className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition-all ${
                          isActive
                            ? 'border-orange-500/20 bg-orange-500/10 text-orange-400 hover:bg-orange-500/20'
                            : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                        }`}>
                        {isActive ? <><ShieldOff size={12} /> Zuia</> : <><ShieldCheck size={12} /> Amilisha</>}
                      </button>
                      <button
                        onClick={() => setConfirmClient(client)}
                        className="flex items-center gap-1.5 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-400 hover:bg-rose-500/20">
                        <Trash2 size={12} /> Futa
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!loading && filtered.length === 0 && (
          <p className="py-10 text-center text-sm text-neutral-600">Hakuna wateja waliopatikana.</p>
        )}
      </div>
    </div>
  );
}

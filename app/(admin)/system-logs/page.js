'use client';

import { useEffect, useState } from 'react';
import { History, Search } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function SystemLogsPage() {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const supabase = createSupabaseBrowserClient();
      const { data } = await supabase
        .from('system_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(250);
      setLogs(data || []);
      setLoading(false);
    };
    load();
  }, []);

  const filtered = logs.filter((log) =>
    [log.action, log.entity_type, log.details?.full_name]
      .filter(Boolean)
      .some((value) =>
        value.toLowerCase().includes(search.toLowerCase())
      )
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">System Logs</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Audit trail for client registration, loan changes and repayments.
        </p>
      </div>

      <div className="rounded-2xl border border-neutral-800 bg-[#121614] p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-2 text-amber-400">
              <History size={18} />
            </div>
            <div>
              <h2 className="font-semibold">Audit Log</h2>
              <p className="text-xs text-neutral-500">
                {logs.length} recorded events
              </p>
            </div>
          </div>
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search audit events"
              className="rounded-xl border border-neutral-800 bg-neutral-900 py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {filtered.map((log) => (
            <div
              key={log.id}
              className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-amber-400">
                    {log.action.replaceAll('_', ' ')}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {log.entity_type} · admin {log.admin_id.slice(0, 8)}
                  </p>
                </div>
                <p className="text-[11px] text-neutral-500">
                  {new Date(log.created_at).toLocaleString('en-TZ')}
                </p>
              </div>
              {Object.keys(log.details || {}).length > 0 && (
                <p className="mt-3 rounded-lg bg-black/20 p-3 text-xs text-neutral-400">
                  {JSON.stringify(log.details)}
                </p>
              )}
            </div>
          ))}
          {!loading && filtered.length === 0 && (
            <p className="py-10 text-center text-sm text-neutral-600">
              No audit events found.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

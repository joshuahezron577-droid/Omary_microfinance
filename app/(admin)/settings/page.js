'use client';

import { useEffect, useState } from 'react';
import { Save, Settings } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

const DEFAULT_SETTINGS = {
  default_interest: '30',
  max_loan_limit: '10000000',
  support_email: 'marwakishery99@gmail.com',
  support_phone: '+255752555005',
};

export default function SettingsPage() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const load = async () => {
      const supabase = createSupabaseBrowserClient();
      const { data } = await supabase
        .from('system_settings')
        .select('key, value')
        .in('key', Object.keys(DEFAULT_SETTINGS));

      const mapped = { ...DEFAULT_SETTINGS };
      (data || []).forEach((row) => {
        mapped[row.key] = row.value;
      });
      setSettings(mapped);
      setLoading(false);
    };
    load();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');

    const response = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings }),
    });
    const result = await response.json();
    setMessage(
      response.ok ? 'Settings saved.' : result.error || 'Unable to save settings.'
    );
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-neutral-500">
        Loading settings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Configure default loan terms and office support contact.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="max-w-2xl rounded-2xl border border-neutral-800 bg-[#121614] p-6"
      >
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-2 text-amber-400">
            <Settings size={18} />
          </div>
          <div>
            <h2 className="font-semibold">Office Configuration</h2>
            <p className="text-xs text-neutral-500">
              Changes are recorded in the system audit log.
            </p>
          </div>
        </div>

        {message && (
          <div className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            {message}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['default_interest', 'Default interest (%)', 'number'],
            ['max_loan_limit', 'Maximum loan limit (TZS)', 'number'],
            ['support_email', 'Support email', 'email'],
            ['support_phone', 'Support phone', 'tel'],
          ].map(([key, label, type]) => (
            <div key={key}>
              <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-neutral-500">
                {label}
              </label>
              <input
                type={type}
                value={settings[key]}
                onChange={(event) =>
                  setSettings((current) => ({
                    ...current,
                    [key]: event.target.value,
                  }))
                }
                className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm text-white outline-none focus:border-amber-500"
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-black hover:bg-amber-400 disabled:opacity-60"
        >
          <Save size={15} />
          {saving ? 'Saving...' : 'Save settings'}
        </button>
      </form>
    </div>
  );
}

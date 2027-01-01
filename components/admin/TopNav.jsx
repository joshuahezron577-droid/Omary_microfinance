'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { X, Menu, ArrowLeft, Bell } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useRouter, usePathname } from 'next/navigation';

const mobileLinks = [
  { href: '/dashboard',   label: 'Dashboard'   },
  { href: '/clients',     label: 'Clients'      },
  { href: '/loans',       label: 'Loans'        },
  { href: '/repayments',  label: 'Malipo'       },
  { href: '/revenue',     label: 'Mapato'       },
  { href: '/system-logs', label: 'System Logs'  },
];

export default function TopNav() {
  const [mobileMenuOpen, setMobileMenuOpen]   = useState(false);
  const [welcomeSeen, setWelcomeSeen]         = useState(true);
  const [bellOpen, setBellOpen]               = useState(false);
  const [pending, setPending]                 = useState([]);
  const bellRef                               = useRef(null);
  const router   = useRouter();
  const pathname = usePathname();

  // Welcome check
  useEffect(() => {
    const checkWelcome = async () => {
      const supabase = createSupabaseBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const key = `admin_welcomed_${user.id}`;
      if (!sessionStorage.getItem(key)) setWelcomeSeen(false);
    };
    checkWelcome();
  }, []);

  // Fetch pending (unconfirmed) revenue entries for today
  useEffect(() => {
    const fetchPending = async () => {
      const supabase = createSupabaseBrowserClient();
      const today = new Date().toISOString().slice(0, 10);
      const { data } = await supabase
        .from('daily_revenue')
        .select('id, office_loans(office_clients(full_name, photo_url))')
        .eq('revenue_date', today)
        .eq('is_confirmed', false);
      setPending(data || []);
    };
    fetchPending();
    // refresh every 2 minutes
    const interval = setInterval(fetchPending, 120000);
    return () => clearInterval(interval);
  }, []);

  // Close bell on outside click
  useEffect(() => {
    const handler = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') { setMobileMenuOpen(false); setBellOpen(false); }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, []);

  const dismissWelcome = async () => {
    const supabase = createSupabaseBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) sessionStorage.setItem(`admin_welcomed_${user.id}`, 'true');
    setWelcomeSeen(true);
  };

  return (
    <>
      {/* Welcome banner */}
      {!welcomeSeen && (
        <div className="w-full bg-amber-500/10 border-b border-amber-500/20 px-6 py-3 flex items-center justify-between text-sm">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <p className="text-amber-400 font-medium">
              Welcome! Your account is active. You may start to manage your disbursements and loans.
            </p>
          </div>
          <button onClick={dismissWelcome} className="text-amber-400/60 hover:text-amber-400 ml-4 cursor-pointer shrink-0">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-50 w-full bg-[#121614]/95 backdrop-blur-md border-b border-neutral-800/60 px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-end gap-3 text-white">

        {/* Bell notification */}
        <div className="relative" ref={bellRef}>
          <button
            onClick={() => setBellOpen((o) => !o)}
            className="relative rounded-xl border border-neutral-800 bg-neutral-900 p-2.5 text-neutral-400 hover:border-amber-500/50 hover:bg-amber-500/10 hover:text-amber-400 transition-all duration-200"
          >
            <Bell size={20} />
            {pending.length > 0 && pathname !== '/revenue' && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-lg shadow-rose-500/30">
                {pending.length > 9 ? '9+' : pending.length}
              </span>
            )}
          </button>

          {/* Dropdown */}
          {bellOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-neutral-800 bg-[#121614] shadow-2xl z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                  Hawajalipa Leo
                </p>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  pending.length > 0
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'bg-emerald-500/20 text-emerald-400'
                }`}>
                  {pending.length} wanasubiri
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto">
                {pending.length === 0 ? (
                  <div className="px-4 py-6 text-center">
                    <p className="text-xs text-neutral-500">Wote wamethibitishwa leo ✓</p>
                  </div>
                ) : (
                  pending.map((entry) => {
                    const client = entry.office_loans?.office_clients;
                    return (
                      <div key={entry.id} className="flex items-center gap-3 px-4 py-3 border-b border-neutral-800/50 hover:bg-neutral-900/40 transition-colors">
                        <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-neutral-800">
                          {client?.photo_url ? (
                            <img src={client.photo_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs font-bold text-amber-400">
                              {client?.full_name?.charAt(0) || '?'}
                            </div>
                          )}
                        </div>
                        <p className="text-sm text-neutral-300 font-medium truncate">
                          {client?.full_name || '—'}
                        </p>
                        <span className="ml-auto shrink-0 h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
                      </div>
                    );
                  })
                )}
              </div>

              {pending.length > 0 && (
                <Link
                  href="/revenue"
                  onClick={() => setBellOpen(false)}
                  className="flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold text-amber-400 hover:bg-amber-500/10 transition-colors border-t border-neutral-800"
                >
                  Nenda Revenue Page →
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Mobile buttons */}
        <div className="flex items-center gap-2 md:hidden">
          <button type="button" onClick={() => router.back()}
            className="rounded-lg border border-neutral-800 p-1.5 text-neutral-300 hover:border-amber-400 hover:text-amber-400 transition">
            <ArrowLeft size={16} />
          </button>
          <button type="button" onClick={() => setMobileMenuOpen((o) => !o)}
            className="rounded-lg border border-neutral-800 p-1.5 text-neutral-300 hover:border-amber-400 hover:text-amber-400 transition">
            {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </header>

      {/* Mobile drawer */}
      <div
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-300 md:hidden ${
          mobileMenuOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={() => setMobileMenuOpen(false)}
      >
        <aside
          className={`absolute left-0 top-0 h-full w-[min(21rem,85vw)] border-r border-neutral-800 bg-[#121614] px-5 pb-6 pt-24 shadow-2xl transition-transform duration-300 ease-out ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-6 border-b border-neutral-800 pb-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">Menu</p>
            <p className="mt-1 text-sm text-neutral-400">Omar Microfinance Console</p>
          </div>
          <nav className="space-y-2">
            {mobileLinks.map(({ href, label }) => (
              <Link key={href} href={href} onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl border border-transparent px-4 py-3 text-sm font-medium text-neutral-300 transition hover:border-amber-500/30 hover:bg-amber-500/10 hover:text-amber-300">
                {label}
              </Link>
            ))}
          </nav>
        </aside>
      </div>
    </>
  );
}

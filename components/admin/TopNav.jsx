'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { X, Menu, ArrowLeft } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

const mobileLinks = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/clients', label: 'Clients' },
  { href: '/loans', label: 'Loans' },
  { href: '/repayments', label: 'Malipo' },
  { href: '/revenue', label: 'Mapato' },
  { href: '/system-logs', label: 'System Logs' },
];

export default function TopNav() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [welcomeSeen, setWelcomeSeen] = useState(true);
  const router = useRouter();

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

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleEscape = (e) => { if (e.key === 'Escape') setMobileMenuOpen(false); };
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
          <button
            onClick={dismissWelcome}
            className="text-amber-400/60 hover:text-amber-400 ml-4 cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-50 w-full bg-[#121614]/95 backdrop-blur-md border-b border-neutral-800/60 px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-end text-white">

        {/* Mobile buttons */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-lg border border-neutral-800 p-1.5 text-neutral-300 hover:border-amber-400 hover:text-amber-400 transition"
          >
            <ArrowLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="rounded-lg border border-neutral-800 p-1.5 text-neutral-300 hover:border-amber-400 hover:text-amber-400 transition"
          >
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
              <Link
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl border border-transparent px-4 py-3 text-sm font-medium text-neutral-300 transition hover:border-amber-500/30 hover:bg-amber-500/10 hover:text-amber-300"
              >
                {label}
              </Link>
            ))}
          </nav>
        </aside>
      </div>
    </>
  );
}

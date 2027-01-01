"use client";

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  WalletCards,
  Banknote,
  History,
  TrendingUp,
  LifeBuoy,
  LogOut,
  ChevronDown,
  DollarSign,
  Settings2,
  ShieldAlert,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function Sidebar() {
  const pathname    = usePathname();
  const router      = useRouter();
  const [loggingOut, setLoggingOut]     = useState(false);
  const [financeOpen, setFinanceOpen]   = useState(
    pathname === '/repayments' || pathname === '/revenue'
  );
  const [systemOpen, setSystemOpen]     = useState(
    pathname === '/system/loan-control' || pathname === '/system/client-control'
  );

  const financeChildren = [
    { name: 'Repayments', icon: Banknote,   href: '/repayments' },
    { name: 'Revenue',    icon: TrendingUp, href: '/revenue'    },
  ];

  const systemChildren = [
    { name: 'Loan Control',   icon: WalletCards, href: '/system/loan-control'   },
    { name: 'Client Control', icon: ShieldAlert, href: '/system/client-control' },
    { name: 'System Logs',    icon: History,     href: '/system-logs'            },
  ];

  const isFinanceActive = financeChildren.some((c) => pathname === c.href);
  const isSystemActive  = systemChildren.some((c) => pathname === c.href);
  const handleLogout = async () => {
    setLoggingOut(true);
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.replace('/login');
    router.refresh();
  };

  const linkClass = (active) =>
    `w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
      active
        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-lg shadow-amber-500/5'
        : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
    }`;

  return (
    <aside className="hidden md:flex w-64 shrink-0 bg-[#121614] border-r border-neutral-800/60 flex-col justify-between p-4 min-h-screen">
      <div>
        {/* Logo */}
        <div className="flex items-center gap-3 px-3 py-4 border-b border-neutral-800/60">
          <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-sm border border-amber-500/30">
            O
          </div>
          <span className="font-bold tracking-wide text-white text-sm">Omar <span className="text-amber-400">Microfinance</span></span>
        </div>

        {/* Line after logo */}
        <div className="h-0.5 w-full bg-amber-500/40 rounded-full mb-6" />

        <nav className="space-y-1">
          {/* Dashboard */}
          <Link href="/dashboard" className={linkClass(pathname === '/dashboard')}>
            <LayoutDashboard size={18} className={pathname === '/dashboard' ? 'text-amber-400' : 'text-neutral-500'} />
            Dashboard
          </Link>

          {/* Clients */}
          <Link href="/clients" className={linkClass(pathname === '/clients')}>
            <Users size={18} className={pathname === '/clients' ? 'text-amber-400' : 'text-neutral-500'} />
            Clients
          </Link>

          {/* Loans */}
          <Link href="/loans" className={linkClass(pathname === '/loans')}>
            <WalletCards size={18} className={pathname === '/loans' ? 'text-amber-400' : 'text-neutral-500'} />
            Loans
          </Link>

          {/* Finance dropdown */}
          <div>
            <button
              onClick={() => setFinanceOpen((o) => !o)}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                isFinanceActive
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
              }`}
            >
              <DollarSign size={18} className={isFinanceActive ? 'text-amber-400' : 'text-neutral-500'} />
              <span className="flex-1 text-left">Finance</span>
              <ChevronDown
                size={14}
                className={`transition-transform duration-200 ${financeOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {/* Dropdown items */}
            {financeOpen && (
              <div className="mt-1 ml-4 space-y-1 border-l border-neutral-800 pl-3">
                {financeChildren.map(({ name, icon: Icon, href }) => {
                  const active = pathname === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
                      }`}
                    >
                      <Icon size={15} className={active ? 'text-amber-400' : 'text-neutral-500'} />
                      {name}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* System dropdown */}
          <div>
            <button
              onClick={() => setSystemOpen((o) => !o)}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                isSystemActive
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
              }`}
            >
              <Settings2 size={18} className={isSystemActive ? 'text-amber-400' : 'text-neutral-500'} />
              <span className="flex-1 text-left">System Mgmt</span>
              <ChevronDown size={14} className={`transition-transform duration-200 ${systemOpen ? 'rotate-180' : ''}`} />
            </button>

            {systemOpen && (
              <div className="mt-1 ml-4 space-y-1 border-l border-neutral-800 pl-3">
                {systemChildren.map(({ name, icon: Icon, href }) => {
                  const active = pathname === href;
                  return (
                    <Link key={href} href={href}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
                      }`}>
                      <Icon size={15} className={active ? 'text-amber-400' : 'text-neutral-500'} />
                      {name}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>
      </div>

      {/* Bottom */}
      <div className="space-y-2 pt-4 border-t border-neutral-800/60">
        <Link
          href="/help"
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-all text-xs font-semibold cursor-pointer ${
            pathname === '/help'
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              : 'bg-neutral-900/50 text-neutral-400 border-neutral-800 hover:text-white hover:bg-neutral-800/60'
          }`}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
            <LifeBuoy size={15} />
          </span>
          Need Help?
        </Link>
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 transition-all text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          <LogOut size={16} /> {loggingOut ? 'Signing out...' : 'Sign Out'}
        </button>
      </div>
    </aside>
  );
}

'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();

      if (profileError || profile?.role?.toLowerCase()?.trim() !== 'admin') {
        await supabase.auth.signOut();
        throw new Error('This account is not authorized for office administration.');
      }

      router.replace('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const reason = searchParams.get('reason');

  return (
    <div className="min-h-screen bg-[#0d1210] text-white flex">

      {/* ── LEFT PANEL ── */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden">
        {/* subtle dot grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        {/* glow */}
        <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute top-24 right-0 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

        {/* Logo */}
        <div className="relative flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 font-bold text-black text-sm">
            O
          </div>
          <span className="font-bold text-lg">
            Omar <span className="text-emerald-400">microfinance</span>
          </span>
        </div>

        {/* Hero text */}
        <div className="relative space-y-6">
          <p className="text-xs uppercase tracking-[0.25em] text-neutral-500">
            Finance that moves with you
          </p>
          <h1 className="text-5xl font-extrabold leading-tight">
            Small steps.<br />
            <span className="text-emerald-400">Big possibilities.</span>
          </h1>
          <p className="text-neutral-400 text-base max-w-sm leading-relaxed">
            Simple, fair financial tools built for people building something of their own.
          </p>
        </div>

        {/* Bottom spacer */}
        <div />
      </div>

      {/* ── RIGHT PANEL ── */}
      <div className="flex flex-1 items-center justify-center p-6 lg:p-16 bg-[#111512]">
        <div className="w-full max-w-md space-y-8">

          {/* Heading */}
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-neutral-500 mb-3">
              Welcome back
            </p>
            <h2 className="text-4xl font-bold leading-tight">
              Sign in to your account
            </h2>
            <p className="mt-2 text-neutral-400 text-sm">
              Manage your loans, repayments, and growth.
            </p>
          </div>

          {/* Error */}
          {(error || reason) && (
            <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
              {error ||
                (reason === 'unauthorized'
                  ? 'Your account is not authorized for this dashboard.'
                  : 'Please sign in to continue.')}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-300">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="amina@omarfinance.co"
                className="w-full rounded-xl border border-neutral-700 bg-neutral-900 px-4 py-3 text-sm text-white placeholder-neutral-600 outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30"
              />
            </div>

            {/* Password */}
            <div>
              <label className="mb-2 block text-sm font-medium text-neutral-300">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-neutral-700 bg-neutral-900 px-4 py-3 pr-11 text-sm text-white placeholder-neutral-600 outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Remember me + Forgot */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-700 bg-neutral-900 accent-emerald-500"
                />
                <span className="text-sm text-neutral-400">Remember me</span>
              </label>
              <span className="text-sm text-emerald-400 cursor-default select-none">
                Forgot password?
              </span>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-500 py-3.5 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? 'Signing in...' : <>Sign in →</>}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0d1210] flex items-center justify-center text-sm text-neutral-500">
          Loading...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Mail, ArrowLeft, Loader2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { ThemeControls } from '@/components/ThemeControls';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const sb = supabaseBrowser();
    const { error: authErr } = await sb.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (authErr) {
      setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }
    router.push('/admin');
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeControls />
      </div>

      <form
        onSubmit={handleLogin}
        className="luxury-card w-full max-w-md rounded-3xl p-7 sm:p-8 space-y-5 animate-slide-up"
      >
        <div className="text-center space-y-2">
          <div
            className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center font-serif-brand font-bold text-xl shadow-md"
            style={{
              background: 'linear-gradient(135deg, var(--hero-from), var(--hero-via))',
              color: '#F2D492',
              border: '1px solid rgba(242,212,146,0.35)',
            }}
          >
            MY
          </div>
          <h1 className="font-serif-brand font-bold text-2xl tracking-tight">Ma YUAN</h1>
          <p className="text-xs font-display" style={{ color: 'var(--text-muted)' }}>
            เข้าสู่ระบบจัดการร้าน (Admin &amp; Kitchen Console)
          </p>
        </div>

        <div className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold font-display mb-1.5">อีเมลผู้ดูแลระบบ</label>
            <div className="relative">
              <Mail
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="owner@example.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl text-sm border outline-none"
                style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold font-display mb-1.5">รหัสผ่าน</label>
            <div className="relative">
              <Lock
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-3 rounded-xl text-sm border outline-none"
                style={{ background: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl p-3 text-xs font-medium bg-rose-500/10 text-rose-500 border border-rose-500/30">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="btn-luxe btn-luxe-primary w-full py-3.5 text-sm shadow-md disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>กำลังเข้าสู่ระบบ...</span>
            </>
          ) : (
            <span>เข้าสู่ระบบหลังบ้าน</span>
          )}
        </button>

        <Link
          href="/"
          className="flex items-center justify-center gap-1.5 text-xs font-display pt-1"
          style={{ color: 'var(--text-muted)' }}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>กลับหน้าร้านสั่งอาหาร</span>
        </Link>
      </form>
    </div>
  );
}

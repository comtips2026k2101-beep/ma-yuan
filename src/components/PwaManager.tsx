'use client';

import React, { useEffect, useState } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [dismissed, setDismissed] = useState(true);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    // Register service worker for PWA installability on Android & iOS
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      // @ts-expect-error Safari standalone property
      Boolean(window.navigator.standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent;
    const iosDevice = /iPhone|iPad|iPod/i.test(ua);
    setIsIos(iosDevice);

    const alreadyDismissed = sessionStorage.getItem('mayuan_pwa_dismissed') === '1';
    if (!standalone && !alreadyDismissed) {
      setDismissed(false);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setDismissed(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDismissed(true);
      }
      setDeferredPrompt(null);
    } else if (isIos) {
      setShowIosGuide(true);
    }
  };

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIos) return null;

  return (
    <>
      <div
        className="mx-auto max-w-6xl px-4 pt-3"
      >
        <div
          className="rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
            >
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold font-display truncate">ติดตั้งแอป Ma YUAN ลงมือถือ</div>
              <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                เปิดสั่งอาหารได้ทันทีเหมือนแอปแท้ รองรับทั้ง iPhone และ Android
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstall}
              className="btn-luxe btn-luxe-primary px-3 py-1.5 text-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ติดตั้ง</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDismissed(true);
                sessionStorage.setItem('mayuan_pwa_dismissed', '1');
              }}
              aria-label="ปิด"
              className="p-1.5 rounded-full"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {showIosGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl p-6 animate-slide-up"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-lg">ติดตั้งบน iPhone / iPad</h3>
              <button type="button" onClick={() => setShowIosGuide(false)} className="p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <ol className="space-y-3 text-sm" style={{ color: 'var(--text-muted)' }}>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style={{ background: 'var(--primary)', color: 'var(--primary-fg)' }}>1</span>
                <span>กดปุ่ม <strong style={{ color: 'var(--text)' }}>แชร์ (Share <Share className="inline w-3.5 h-3.5" />)</strong> ด้านล่างของ Safari</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style={{ background: 'var(--primary)', color: 'var(--primary-fg)' }}>2</span>
                <span>เลื่อนลงมาแล้วเลือก <strong style={{ color: 'var(--text)' }}>&ldquo;เพิ่มไปยังหน้าจอโฮม&rdquo; (Add to Home Screen)</strong></span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style={{ background: 'var(--primary)', color: 'var(--primary-fg)' }}>3</span>
                <span>กด <strong style={{ color: 'var(--text)' }}>เพิ่ม (Add)</strong> แอป Ma YUAN จะขึ้นบนหน้าจอมือถือทันที</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="btn-luxe btn-luxe-primary w-full py-2.5 mt-5 text-sm"
            >
              เข้าใจแล้ว
            </button>
          </div>
        </div>
      )}
    </>
  );
}

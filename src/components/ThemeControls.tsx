'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Moon, Sun, Palette, Check } from 'lucide-react';
import { PALETTES, useAppTheme } from './ThemeProvider';

export function ThemeControls() {
  const { palette, mode, setPalette, toggleMode } = useAppTheme();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <div ref={wrapRef} className="relative flex items-center gap-1.5">
      <button
        type="button"
        onClick={toggleMode}
        aria-label={mode === 'light' ? 'สลับเป็นโหมดมืด' : 'สลับเป็นโหมดสว่าง'}
        title={mode === 'light' ? 'Dark Mode' : 'Light Mode'}
        className="h-9 w-9 rounded-full flex items-center justify-center transition-colors border"
        style={{
          background: 'var(--bg-card)',
          borderColor: 'var(--border)',
          color: 'var(--text)',
        }}
      >
        {mode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
      </button>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="เลือกธีมสี"
        title="เลือกธีมหรู 3 สไตล์"
        className="h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-medium transition-colors border font-display"
        style={{
          background: 'var(--bg-card)',
          borderColor: open ? 'var(--accent)' : 'var(--border)',
          color: 'var(--text)',
        }}
      >
        <Palette className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
        <span className="hidden sm:inline">ธีม</span>
      </button>

      {open && (
        <div
          className="absolute right-0 top-11 z-50 w-64 rounded-2xl p-3 animate-slide-up"
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div className="flex items-center justify-between px-1 pb-2 mb-2 border-b" style={{ borderColor: 'var(--border)' }}>
            <span className="text-xs font-semibold font-display" style={{ color: 'var(--text-muted)' }}>
              เลือกธีมหรู (3 สไตล์)
            </span>
            <button
              type="button"
              onClick={toggleMode}
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full font-display"
              style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
            >
              {mode === 'light' ? '☀️ สว่าง' : '🌙 มืด'}
            </button>
          </div>
          <div className="space-y-1.5">
            {PALETTES.map((item) => {
              const active = palette === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPalette(item.id);
                    setOpen(false);
                  }}
                  className="w-full flex items-center justify-between p-2 rounded-xl transition-all text-left"
                  style={{
                    background: active ? 'var(--primary-soft)' : 'transparent',
                    border: active ? '1px solid var(--primary)' : '1px solid transparent',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex -space-x-1.5">
                      <span
                        className="w-5 h-5 rounded-full border border-white/40 shadow-sm"
                        style={{ background: item.swatchPrimary }}
                      />
                      <span
                        className="w-5 h-5 rounded-full border border-white/40 shadow-sm"
                        style={{ background: item.swatchAccent }}
                      />
                    </div>
                    <div>
                      <div className="text-sm font-semibold font-display leading-tight" style={{ color: 'var(--text)' }}>
                        {item.name}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  {active && <Check className="w-4 h-4" style={{ color: 'var(--primary)' }} />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type PaletteId = 'emerald' | 'velvet' | 'obsidian';
export type ColorMode = 'light' | 'dark';

export const PALETTES: Array<{
  id: PaletteId;
  name: string;
  subtitle: string;
  swatchPrimary: string;
  swatchAccent: string;
}> = [
  {
    id: 'emerald',
    name: 'มรกตทอง',
    subtitle: 'Emerald Gold',
    swatchPrimary: '#0F3D2E',
    swatchAccent: '#C59B48',
  },
  {
    id: 'velvet',
    name: 'อำพันหรู',
    subtitle: 'Saffron Velvet',
    swatchPrimary: '#631D2C',
    swatchAccent: '#C77C3A',
  },
  {
    id: 'obsidian',
    name: 'ไข่มุกมินิมอล',
    subtitle: 'Obsidian Pearl',
    swatchPrimary: '#18181D',
    swatchAccent: '#B0844E',
  },
];

interface ThemeContextValue {
  palette: PaletteId;
  mode: ColorMode;
  setPalette: (p: PaletteId) => void;
  setMode: (m: ColorMode) => void;
  toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  palette: 'emerald',
  mode: 'light',
  setPalette: () => {},
  setMode: () => {},
  toggleMode: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [palette, setPaletteState] = useState<PaletteId>('emerald');
  const [mode, setModeState] = useState<ColorMode>('light');

  useEffect(() => {
    try {
      const savedP = localStorage.getItem('mayuan_palette') as PaletteId | null;
      const savedM = localStorage.getItem('mayuan_mode') as ColorMode | null;
      const p: PaletteId = savedP && ['emerald', 'velvet', 'obsidian'].includes(savedP) ? savedP : 'emerald';
      const m: ColorMode = savedM && ['light', 'dark'].includes(savedM) ? savedM : 'light';
      setPaletteState(p);
      setModeState(m);
      document.documentElement.setAttribute('data-palette', p);
      document.documentElement.setAttribute('data-mode', m);
    } catch {}
  }, []);

  const setPalette = (p: PaletteId) => {
    setPaletteState(p);
    document.documentElement.setAttribute('data-palette', p);
    try {
      localStorage.setItem('mayuan_palette', p);
    } catch {}
  };

  const setMode = (m: ColorMode) => {
    setModeState(m);
    document.documentElement.setAttribute('data-mode', m);
    try {
      localStorage.setItem('mayuan_mode', m);
    } catch {}
  };

  const toggleMode = () => setMode(mode === 'light' ? 'dark' : 'light');

  return (
    <ThemeContext.Provider value={{ palette, mode, setPalette, setMode, toggleMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}

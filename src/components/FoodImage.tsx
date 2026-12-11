'use client';

import React, { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';

interface FoodImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export function FoodImage({ src, alt, className = '' }: FoodImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center ${className}`}
        style={{
          background: 'linear-gradient(135deg, var(--hero-from) 0%, var(--hero-via) 100%)',
          color: 'var(--accent)',
        }}
      >
        <UtensilsCrossed className="w-8 h-8 opacity-80" />
        <span className="mt-1.5 text-[10px] tracking-widest uppercase font-serif-brand opacity-80">
          Ma YUAN
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

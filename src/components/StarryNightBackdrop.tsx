'use client';

import React from 'react';
import type { ThemeVariant } from '@/lib/types';

interface StarryNightBackdropProps {
  visible: boolean;
  themeVariant: ThemeVariant;
}

interface StarSpec {
  id: string;
  top: string;
  left: string;
  size: number;
  delay: string;
  duration: string;
  kind: 'dot' | 'sparkle';
}

const STARS: StarSpec[] = [
  { id: 's1', top: '6%', left: '8%', size: 12, delay: '0s', duration: '3.2s', kind: 'sparkle' },
  { id: 's2', top: '10%', left: '24%', size: 4, delay: '0.6s', duration: '2.8s', kind: 'dot' },
  { id: 's3', top: '8%', left: '46%', size: 10, delay: '1.3s', duration: '3.8s', kind: 'sparkle' },
  { id: 's4', top: '14%', left: '68%', size: 4, delay: '0.4s', duration: '3.1s', kind: 'dot' },
  { id: 's5', top: '7%', left: '86%', size: 14, delay: '1.7s', duration: '4.1s', kind: 'sparkle' },
  { id: 's6', top: '19%', left: '14%', size: 3.5, delay: '1.1s', duration: '3.4s', kind: 'dot' },
  { id: 's7', top: '23%', left: '36%', size: 4, delay: '2.0s', duration: '2.9s', kind: 'dot' },
  { id: 's8', top: '20%', left: '58%', size: 10, delay: '0.8s', duration: '3.6s', kind: 'sparkle' },
  { id: 's9', top: '26%', left: '82%', size: 3.5, delay: '1.5s', duration: '3.3s', kind: 'dot' },
  { id: 's10', top: '34%', left: '6%', size: 4, delay: '0.3s', duration: '3.5s', kind: 'dot' },
  { id: 's11', top: '38%', left: '92%', size: 11, delay: '2.2s', duration: '3.9s', kind: 'sparkle' },
  { id: 's12', top: '46%', left: '19%', size: 3.5, delay: '1.4s', duration: '3.0s', kind: 'dot' },
  { id: 's13', top: '52%', left: '76%', size: 4, delay: '0.9s', duration: '3.7s', kind: 'dot' },
  { id: 's14', top: '61%', left: '11%', size: 11, delay: '1.8s', duration: '4.0s', kind: 'sparkle' },
  { id: 's15', top: '65%', left: '43%', size: 3.5, delay: '0.5s', duration: '2.7s', kind: 'dot' },
  { id: 's16', top: '68%', left: '88%', size: 4, delay: '1.2s', duration: '3.4s', kind: 'dot' },
  { id: 's17', top: '78%', left: '27%', size: 10, delay: '2.4s', duration: '3.8s', kind: 'sparkle' },
  { id: 's18', top: '82%', left: '64%', size: 4, delay: '0.7s', duration: '3.2s', kind: 'dot' },
  { id: 's19', top: '88%', left: '82%', size: 12, delay: '1.6s', duration: '4.2s', kind: 'sparkle' },
  { id: 's20', top: '90%', left: '12%', size: 3.5, delay: '2.1s', duration: '3.1s', kind: 'dot' },
];

export const StarryNightBackdrop: React.FC<StarryNightBackdropProps> = ({
  visible,
  themeVariant,
}) => {
  if (!visible) return null;

  const isGirl = themeVariant === 'girl';
  const moonColor = isGirl ? '#f7d5b0' : '#f4dfa6';
  const starAccent = isGirl ? '#f4b8d2' : '#a8d5f7';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-20 overflow-hidden select-none"
    >
      {/* Brillo de cielo nocturno acuarela */}
      <div
        className="absolute -top-24 right-[10%] w-[360px] h-[360px] rounded-full blur-3xl opacity-35"
        style={{
          background: isGirl
            ? 'radial-gradient(circle, rgba(240,147,188,0.45) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(116,179,227,0.45) 0%, transparent 70%)',
        }}
      />
      <div
        className="absolute bottom-[-80px] left-[8%] w-[420px] h-[420px] rounded-full blur-3xl opacity-30"
        style={{
          background: isGirl
            ? 'radial-gradient(circle, rgba(186,138,219,0.4) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(216,163,93,0.35) 0%, transparent 70%)',
        }}
      />

      {/* Media luna pastel */}
      <svg
        viewBox="0 0 64 64"
        className="hidden sm:block absolute top-[11%] right-[11%] w-14 h-14 opacity-80 drop-shadow-[0_0_18px_rgba(244,223,166,0.45)] animate-gentle-bob"
        fill="none"
      >
        <path
          d="M42.5 11.5a21 21 0 1 0 10.5 39.2 17.5 17.5 0 0 1-10.5-39.2Z"
          fill={moonColor}
        />
      </svg>

      {/* Estrellas parpadeantes */}
      {STARS.map((star, idx) =>
        star.kind === 'sparkle' ? (
          <svg
            key={star.id}
            viewBox="0 0 24 24"
            className="absolute animate-twinkle"
            style={{
              top: star.top,
              left: star.left,
              width: star.size,
              height: star.size,
              color: idx % 2 === 0 ? moonColor : starAccent,
              animationDelay: star.delay,
              animationDuration: star.duration,
            }}
            fill="currentColor"
          >
            <path d="M12 2l2.2 6.2L20.5 10.5l-6.3 2.3L12 19l-2.2-6.2L3.5 10.5l6.3-2.3L12 2z" />
          </svg>
        ) : (
          <span
            key={star.id}
            className="absolute rounded-full animate-twinkle"
            style={{
              top: star.top,
              left: star.left,
              width: star.size,
              height: star.size,
              backgroundColor: idx % 2 === 0 ? '#ffffff' : starAccent,
              animationDelay: star.delay,
              animationDuration: star.duration,
            }}
          />
        ),
      )}
    </div>
  );
};

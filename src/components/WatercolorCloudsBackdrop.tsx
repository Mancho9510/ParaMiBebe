'use client';

import React, { useEffect, useRef, useState } from 'react';
import { getThemeAsset } from '@/lib/theme-assets';
import type { ThemeVariant } from '@/lib/types';

interface WatercolorCloudsBackdropProps {
  themeVariant?: ThemeVariant;
  colorMode?: 'light' | 'dark';
}

interface SkyCloudLayer {
  id: string;
  src: string;
  top: string;
  widthClass: string;
  direction: 'right' | 'left';
  duration: string;
  delay: string;
  opacity: number;
}

interface CloudNudge {
  x: number;
  y: number;
  rotate: number;
}

const SKY_CLOUDS: SkyCloudLayer[] = [
  {
    id: 'c1',
    src: '/illustrations/cloud-fluffy-1.png',
    top: '3%',
    widthClass: 'w-52 sm:w-80',
    direction: 'right',
    duration: '68s',
    delay: '-18s',
    opacity: 0.52,
  },
  {
    id: 'c2',
    src: '/illustrations/cloud-fluffy-2.png',
    top: '11%',
    widthClass: 'w-64 sm:w-96',
    direction: 'left',
    duration: '82s',
    delay: '-34s',
    opacity: 0.44,
  },
  {
    id: 'c3',
    src: '/illustrations/cloud-fluffy-3.png',
    top: '20%',
    widthClass: 'w-40 sm:w-64',
    direction: 'right',
    duration: '56s',
    delay: '-8s',
    opacity: 0.48,
  },
  {
    id: 'c4',
    src: '/illustrations/cloud-fluffy-2.png',
    top: '31%',
    widthClass: 'w-72 sm:w-[420px]',
    direction: 'left',
    duration: '94s',
    delay: '-48s',
    opacity: 0.3,
  },
  {
    id: 'c5',
    src: '/illustrations/cloud-fluffy-1.png',
    top: '44%',
    widthClass: 'w-56 sm:w-80',
    direction: 'right',
    duration: '64s',
    delay: '-28s',
    opacity: 0.36,
  },
  {
    id: 'c6',
    src: '/illustrations/cloud-fluffy-3.png',
    top: '56%',
    widthClass: 'w-44 sm:w-64',
    direction: 'left',
    duration: '58s',
    delay: '-19s',
    opacity: 0.4,
  },
  {
    id: 'c7',
    src: '/illustrations/cloud-fluffy-2.png',
    top: '68%',
    widthClass: 'w-64 sm:w-96',
    direction: 'right',
    duration: '78s',
    delay: '-52s',
    opacity: 0.42,
  },
  {
    id: 'c8',
    src: '/illustrations/cloud-fluffy-1.png',
    top: '79%',
    widthClass: 'w-60 sm:w-88',
    direction: 'left',
    duration: '72s',
    delay: '-14s',
    opacity: 0.48,
  },
  {
    id: 'c9',
    src: '/illustrations/cloud-fluffy-3.png',
    top: '87%',
    widthClass: 'w-48 sm:w-72',
    direction: 'right',
    duration: '62s',
    delay: '-38s',
    opacity: 0.46,
  },
  {
    id: 'c10',
    src: '/illustrations/cloud-fluffy-2.png',
    top: '6%',
    widthClass: 'w-48 sm:w-72',
    direction: 'right',
    duration: '52s',
    delay: '-32s',
    opacity: 0.54,
  },
];

export const WatercolorCloudsBackdrop: React.FC<WatercolorCloudsBackdropProps> = ({
  themeVariant = 'boy',
  colorMode = 'light',
}) => {
  const cloudRefs = useRef<Record<string, HTMLImageElement | null>>({});
  const resetTimersRef = useRef<Record<string, number>>({});
  const [nudges, setNudges] = useState<Record<string, CloudNudge>>({});

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const handleTap = (e: PointerEvent) => {
      const tapX = e.clientX;
      const tapY = e.clientY;

      const distances = SKY_CLOUDS.map((cloud) => {
        const el = cloudRefs.current[cloud.id];
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist = Math.hypot(cx - tapX, cy - tapY);
        return { id: cloud.id, cx, cy, dist };
      }).filter((item): item is { id: string; cx: number; cy: number; dist: number } =>
        Boolean(item),
      );

      distances.sort((a, b) => a.dist - b.dist);
      const targets = distances.filter((d) => d.dist < 300);
      const chosen = targets.length > 0 ? targets : distances.slice(0, 2);

      if (chosen.length === 0) return;

      setNudges((prev) => {
        const next = { ...prev };
        for (const item of chosen) {
          const dx = item.cx - tapX;
          const dy = item.cy - tapY;
          const len = Math.max(1, Math.hypot(dx, dy));
          const pushX = Math.round((dx / len) * 34 + (Math.random() - 0.5) * 14);
          const pushY = Math.round((dy / len) * 26 + (Math.random() - 0.5) * 12);
          next[item.id] = {
            x: Math.max(-48, Math.min(48, pushX)),
            y: Math.max(-36, Math.min(36, pushY)),
            rotate: (Math.random() - 0.5) * 5,
          };

          if (resetTimersRef.current[item.id]) {
            window.clearTimeout(resetTimersRef.current[item.id]);
          }
          resetTimersRef.current[item.id] = window.setTimeout(() => {
            setNudges((curr) => {
              const copy = { ...curr };
              delete copy[item.id];
              return copy;
            });
          }, 1500);
        }
        return next;
      });
    };

    window.addEventListener('pointerdown', handleTap, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleTap);
      Object.values(resetTimersRef.current).forEach((id) => window.clearTimeout(id));
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Wash suave superior acorde al tema */}
      <div
        className="absolute -top-32 -left-24 w-[460px] h-[460px] rounded-full opacity-55 blur-3xl"
        style={{
          background:
            themeVariant === 'girl'
              ? 'radial-gradient(circle, rgba(241,169,199,0.55) 0%, rgba(252,236,243,0.2) 65%, transparent 100%)'
              : 'radial-gradient(circle, rgba(147,196,232,0.58) 0%, rgba(220,238,251,0.2) 65%, transparent 100%)',
        }}
      />
      <div
        className="absolute top-1/4 -right-28 w-[400px] h-[400px] rounded-full opacity-45 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(233,198,138,0.42) 0%, rgba(251,249,244,0.12) 70%, transparent 100%)',
        }}
      />

      {/* Cielo lleno de nubes acuarela cruzando de un lado al otro, sensibles al toque */}
      {SKY_CLOUDS.map((cloud) => {
        const nudge = nudges[cloud.id];
        const fileName = cloud.src.split('/').pop() || 'cloud-fluffy-1.png';
        const themedSrc = getThemeAsset(fileName, themeVariant);
        return (
          <div
            key={cloud.id}
            className="absolute left-0 right-0"
            style={{
              top: cloud.top,
              transform: nudge
                ? `translate3d(${nudge.x}px, ${nudge.y}px, 0) rotate(${nudge.rotate}deg)`
                : 'translate3d(0, 0, 0) rotate(0deg)',
              transition: 'transform 900ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <img
              ref={(el) => {
                cloudRefs.current[cloud.id] = el;
              }}
              src={themedSrc}
              alt=""
              loading="eager"
              className={`h-auto ${cloud.widthClass} ${
                cloud.direction === 'right'
                  ? 'animate-cloud-cross-right'
                  : 'animate-cloud-cross-left'
              }`}
              style={{
                opacity: colorMode === 'dark' ? cloud.opacity * 0.36 : cloud.opacity,
                animationDuration: cloud.duration,
                animationDelay: cloud.delay,
              }}
            />
          </div>
        );
      })}

      {/* Estrellitas doradas sutiles */}
      <svg
        viewBox="0 0 24 24"
        className="absolute top-[14%] left-[18%] w-4 h-4 text-[#d8a35d] animate-twinkle"
        fill="currentColor"
      >
        <path d="M12 2l2.4 6.2L21 10.6l-6.6 2.4L12 19.2l-2.4-6.2L3 10.6l6.6-2.4L12 2z" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        className="absolute top-[24%] right-[16%] w-3.5 h-3.5 text-[#d8a35d] animate-twinkle"
        style={{ animationDelay: '1.1s' }}
        fill="currentColor"
      >
        <path d="M12 2l2.4 6.2L21 10.6l-6.6 2.4L12 19.2l-2.4-6.2L3 10.6l6.6-2.4L12 2z" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        className="absolute bottom-[24%] left-[14%] w-3 h-3 text-[#74b3e3] animate-twinkle"
        style={{ animationDelay: '1.9s' }}
        fill="currentColor"
      >
        <path d="M12 2l2.4 6.2L21 10.6l-6.6 2.4L12 19.2l-2.4-6.2L3 10.6l6.6-2.4L12 2z" />
      </svg>
    </div>
  );
};

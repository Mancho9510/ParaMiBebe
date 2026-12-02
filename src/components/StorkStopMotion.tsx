'use client';

import React, { useEffect, useState } from 'react';

const STORK_FRAMES = [
  '/illustrations/stork-frame-1.png', // Alas arriba
  '/illustrations/stork-frame-2.png', // Alas horizontales (mid-stroke)
  '/illustrations/stork-frame-3.png', // Alas abajo (down-stroke)
  '/illustrations/stork-frame-4.png', // Planeo suave
];

// Secuencia orgánica de aleteo + planeo breve
const WING_SEQUENCE = [0, 1, 2, 1, 0, 3, 3];
const BOB_Y = [-4, 1, 5, 1, -3, -1, -2];
const PITCH_DEG = [-1.5, 0.5, 2.2, 0.4, -1.2, -0.5, -0.8];

interface StorkStopMotionProps {
  activeFlight?: boolean;
  className?: string;
}

export const StorkStopMotion: React.FC<StorkStopMotionProps> = ({
  activeFlight = true,
  className = '',
}) => {
  const [seqIndex, setSeqIndex] = useState(0);

  // Precargar los 4 fotogramas transparentes para evitar parpadeo
  useEffect(() => {
    STORK_FRAMES.forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, []);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const intervalMs = activeFlight ? 210 : 320;
    const id = window.setInterval(() => {
      setSeqIndex((prev) => (prev + 1) % WING_SEQUENCE.length);
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [activeFlight]);

  const frameIdx = WING_SEQUENCE[seqIndex];
  const bobY = BOB_Y[seqIndex];
  const pitch = PITCH_DEG[seqIndex];

  return (
    <div
      className={`relative select-none pointer-events-none ${className}`}
      style={{
        transform: `translate3d(0, ${bobY}px, 0) rotate(${pitch}deg)`,
        transition: 'transform 180ms cubic-bezier(0.23, 1, 0.32, 1)',
      }}
    >
      {STORK_FRAMES.map((src, idx) => (
        <img
          key={src}
          src={src}
          alt={
            idx === 0
              ? 'Cigüeña acuarela en vuelo trayendo al bebé Gabriel Eduardo'
              : ''
          }
          aria-hidden={idx !== 0}
          className={`w-full h-auto ${
            idx === 0 ? 'relative' : 'absolute inset-0'
          } ${idx === frameIdx ? 'opacity-100' : 'opacity-0'}`}
          style={{
            transition: 'opacity 65ms linear',
          }}
        />
      ))}
    </div>
  );
};

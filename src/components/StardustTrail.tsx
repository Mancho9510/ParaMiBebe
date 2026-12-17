'use client';

import React, { useEffect, useRef } from 'react';
import type { ThemeVariant } from '@/lib/types';

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  sparkle: boolean;
  glow: boolean;
}

const BOY_STARDUST_COLORS = [
  '#d8a35d',
  '#e9c68a',
  '#f4d99b',
  '#74b3e3',
  '#93c4e8',
  '#ffffff',
];

const GIRL_STARDUST_COLORS = [
  '#d8a35d',
  '#efd09b',
  '#f4b8d2',
  '#d96b98',
  '#f1a9c7',
  '#ffffff',
];

const MAX_PARTICLES = 160;

export const StardustTrail: React.FC<{ themeVariant?: ThemeVariant }> = ({
  themeVariant = 'boy',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paletteRef = useRef<string[]>(
    themeVariant === 'girl' ? GIRL_STARDUST_COLORS : BOY_STARDUST_COLORS,
  );

  useEffect(() => {
    paletteRef.current =
      themeVariant === 'girl' ? GIRL_STARDUST_COLORS : BOY_STARDUST_COLORS;
  }, [themeVariant]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resizeCanvas = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });

    const particles: DustParticle[] = [];
    let rafId = 0;
    let lastMoveTime = 0;
    let lastMouseX = -9999;
    let lastMouseY = -9999;
    const activeTouches = new Map<number, { x: number; y: number }>();

    const spawnGrain = (
      x: number,
      y: number,
      spreadX: number,
      minVy: number,
      maxVy: number,
      decayBase: number,
      isTouch = false,
    ) => {
      if (particles.length >= MAX_PARTICLES) {
        particles.shift();
      }
      const palette = paletteRef.current;
      const color = palette[Math.floor(Math.random() * palette.length)];
      particles.push({
        x: x + (Math.random() - 0.5) * spreadX,
        y: y + (Math.random() - 0.5) * (isTouch ? 10 : 8),
        vx: (Math.random() - 0.5) * (isTouch ? 0.9 : 0.75),
        vy: minVy + Math.random() * (maxVy - minVy),
        size: isTouch ? 1.8 + Math.random() * 2.0 : 1.4 + Math.random() * 2.1,
        alpha: isTouch ? 0.85 + Math.random() * 0.15 : 0.75 + Math.random() * 0.25,
        decay: decayBase + Math.random() * 0.007,
        color,
        sparkle: Math.random() < (isTouch ? 0.36 : 0.28),
        glow: isTouch && Math.random() < 0.45,
      });
    };

    const tick = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.022;
        p.vx *= 0.99;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02 || p.y > height + 16) {
          particles.splice(i, 1);
          continue;
        }

        if (p.glow) {
          ctx.globalAlpha = Math.max(0, p.alpha * 0.28);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();

        if (p.sparkle && p.alpha > 0.3) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 0.95;
          const arm = p.size * 2.0;
          ctx.beginPath();
          ctx.moveTo(p.x - arm, p.y);
          ctx.lineTo(p.x + arm, p.y);
          ctx.moveTo(p.x, p.y - arm);
          ctx.lineTo(p.x, p.y + arm);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 1;

      if (particles.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const ensureLoop = () => {
      if (!rafId && particles.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      const distSq = dx * dx + dy * dy;
      if (now - lastMoveTime < 18 && distSq < 36) return;

      lastMoveTime = now;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;

      const count = distSq > 400 ? 3 : 2;
      for (let i = 0; i < count; i += 1) {
        spawnGrain(e.clientX, e.clientY, 12, 0.35, 1.05, 0.015, false);
      }
      ensureLoop();
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      for (let i = 0; i < 6; i += 1) {
        spawnGrain(e.clientX, e.clientY, 22, 0.45, 1.65, 0.014, false);
      }
      ensureLoop();
    };

    const handleTouchStart = (e: TouchEvent) => {
      for (let t = 0; t < e.changedTouches.length; t += 1) {
        const touch = e.changedTouches[t];
        activeTouches.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
        for (let i = 0; i < 10; i += 1) {
          spawnGrain(touch.clientX, touch.clientY, 24, 0.3, 1.45, 0.014, true);
        }
      }
      ensureLoop();
    };

    const handleTouchMove = (e: TouchEvent) => {
      for (let t = 0; t < e.changedTouches.length; t += 1) {
        const touch = e.changedTouches[t];
        const prev = activeTouches.get(touch.identifier) ?? {
          x: touch.clientX,
          y: touch.clientY,
        };
        const dx = touch.clientX - prev.x;
        const dy = touch.clientY - prev.y;
        const dist = Math.hypot(dx, dy);
        const steps = Math.min(6, Math.max(1, Math.floor(dist / 12)));

        for (let s = 1; s <= steps; s += 1) {
          const ratio = s / steps;
          const ix = prev.x + dx * ratio;
          const iy = prev.y + dy * ratio;
          spawnGrain(ix, iy, 12, 0.25, 0.95, 0.016, true);
          if (s % 2 === 0) {
            spawnGrain(ix, iy, 16, 0.35, 1.15, 0.017, true);
          }
        }

        activeTouches.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
      }
      ensureLoop();
    };

    const handleTouchEnd = (e: TouchEvent) => {
      for (let t = 0; t < e.changedTouches.length; t += 1) {
        activeTouches.delete(e.changedTouches[t].identifier);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40"
    />
  );
};

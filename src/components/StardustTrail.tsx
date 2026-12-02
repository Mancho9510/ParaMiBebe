'use client';

import React, { useEffect, useRef } from 'react';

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
}

const STARDUST_COLORS = [
  '#d8a35d',
  '#e9c68a',
  '#f4d99b',
  '#74b3e3',
  '#93c4e8',
  '#ffffff',
];

const MAX_PARTICLES = 120;

export const StardustTrail: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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
    let lastTouchMoveTime = 0;
    let lastMouseX = -9999;
    let lastMouseY = -9999;

    const spawnGrain = (
      x: number,
      y: number,
      spreadX: number,
      minVy: number,
      maxVy: number,
      decayBase: number,
    ) => {
      if (particles.length >= MAX_PARTICLES) {
        particles.shift();
      }
      const color = STARDUST_COLORS[Math.floor(Math.random() * STARDUST_COLORS.length)];
      particles.push({
        x: x + (Math.random() - 0.5) * spreadX,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 0.75,
        vy: minVy + Math.random() * (maxVy - minVy),
        size: 1.4 + Math.random() * 2.1,
        alpha: 0.75 + Math.random() * 0.25,
        decay: decayBase + Math.random() * 0.008,
        color,
        sparkle: Math.random() < 0.28,
      });
    };

    const tick = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.024;
        p.vx *= 0.99;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02 || p.y > height + 16) {
          particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();

        if (p.sparkle && p.alpha > 0.32) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 0.9;
          const arm = p.size * 1.9;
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
      const now = performance.now();

      if (e.pointerType === 'mouse') {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        const distSq = dx * dx + dy * dy;
        if (now - lastMoveTime < 18 && distSq < 36) return;

        lastMoveTime = now;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;

        const count = distSq > 400 ? 3 : 2;
        for (let i = 0; i < count; i += 1) {
          spawnGrain(e.clientX, e.clientY, 12, 0.35, 1.05, 0.015);
        }
        ensureLoop();
        return;
      }

      // En pantallas táctiles: estela suave al deslizar sin afectar el scroll
      if (now - lastTouchMoveTime < 36) return;
      lastTouchMoveTime = now;
      spawnGrain(e.clientX, e.clientY, 14, 0.55, 1.25, 0.016);
      spawnGrain(e.clientX, e.clientY, 14, 0.55, 1.25, 0.016);
      ensureLoop();
    };

    const handlePointerDown = (e: PointerEvent) => {
      const count = e.pointerType === 'mouse' ? 6 : 14;
      for (let i = 0; i < count; i += 1) {
        spawnGrain(e.clientX, e.clientY, 22, 0.45, 1.65, 0.014);
      }
      ensureLoop();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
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

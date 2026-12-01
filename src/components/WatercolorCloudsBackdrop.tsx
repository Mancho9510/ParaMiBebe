'use client';

import React from 'react';

export const WatercolorCloudsBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Wash suave superior celeste */}
      <div
        className="absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full opacity-55 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(147,196,232,0.55) 0%, rgba(220,238,251,0.18) 65%, transparent 100%)',
        }}
      />
      {/* Wash cálido dorado suave */}
      <div
        className="absolute top-1/4 -right-28 w-[380px] h-[380px] rounded-full opacity-45 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(233,198,138,0.42) 0%, rgba(251,249,244,0.1) 70%, transparent 100%)',
        }}
      />

      {/* Nube flotante izquierda */}
      <svg
        viewBox="0 0 260 110"
        className="absolute top-10 -left-10 w-56 sm:w-72 text-white/80 animate-cloud-slow drop-shadow-[0_12px_24px_rgba(90,159,212,0.14)]"
        fill="currentColor"
      >
        <path d="M52 94h154c24 0 42-16 42-37 0-19-14-35-34-37-6-13-20-20-36-20-18 0-34 10-41 25-6-3-13-5-21-5-21 0-38 14-41 33-15 2-26 14-26 28 0 15 12 13 3 13z" />
      </svg>

      {/* Nube flotante derecha */}
      <svg
        viewBox="0 0 280 120"
        className="absolute top-24 -right-12 w-60 sm:w-80 text-white/75 animate-cloud-reverse drop-shadow-[0_12px_24px_rgba(90,159,212,0.12)]"
        fill="currentColor"
      >
        <path d="M60 100h162c25 0 44-17 44-38 0-19-15-35-35-37-8-15-24-25-43-25-21 0-39 12-46 29-7-4-15-6-24-6-22 0-40 15-43 35-15 3-26 15-26 29 0 8 5 13 11 13z" />
      </svg>

      {/* Nube inferior suave */}
      <svg
        viewBox="0 0 320 110"
        className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[340px] sm:w-[460px] text-white/65 animate-cloud-slow"
        fill="currentColor"
      >
        <path d="M46 98h228c22 0 38-14 38-32 0-17-13-30-31-32-7-16-24-26-44-26-22 0-41 13-48 31-8-6-18-9-29-9-23 0-42 15-46 35-17 2-30 14-30 28 0 4 1 5-38 5z" />
      </svg>

      {/* Estrellitas doradas sutiles */}
      <svg
        viewBox="0 0 24 24"
        className="absolute top-[16%] left-[18%] w-4 h-4 text-[#d8a35d] animate-twinkle"
        fill="currentColor"
      >
        <path d="M12 2l2.4 6.2L21 10.6l-6.6 2.4L12 19.2l-2.4-6.2L3 10.6l6.6-2.4L12 2z" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        className="absolute top-[22%] right-[16%] w-3.5 h-3.5 text-[#d8a35d] animate-twinkle"
        style={{ animationDelay: '1.1s' }}
        fill="currentColor"
      >
        <path d="M12 2l2.4 6.2L21 10.6l-6.6 2.4L12 19.2l-2.4-6.2L3 10.6l6.6-2.4L12 2z" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        className="absolute bottom-[22%] left-[12%] w-3 h-3 text-[#74b3e3] animate-twinkle"
        style={{ animationDelay: '1.9s' }}
        fill="currentColor"
      >
        <path d="M12 2l2.4 6.2L21 10.6l-6.6 2.4L12 19.2l-2.4-6.2L3 10.6l6.6-2.4L12 2z" />
      </svg>
    </div>
  );
};

'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { getThemeAsset } from '@/lib/theme-assets';
import type { ThemeVariant } from '@/lib/types';

interface StorkStopMotionProps {
  activeFlight?: boolean;
  className?: string;
  themeVariant?: ThemeVariant;
  babyName?: string;
}

export const StorkStopMotion: React.FC<StorkStopMotionProps> = ({
  activeFlight = true,
  className = '',
  themeVariant = 'boy',
  babyName = 'nuestro bebé',
}) => {
  return (
    <div className={`relative select-none pointer-events-none ${className}`}>
      {/* Estrellitas doradas con parpadeo sutil acompañando el vuelo */}
      <motion.svg
        viewBox="0 0 24 24"
        animate={{ opacity: [0.25, 0.85, 0.25], scale: [0.92, 1.08, 0.92] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-[12%] left-[10%] w-4 h-4 text-[#d8a35d]"
        fill="currentColor"
      >
        <path d="M12 2l2.4 6.2L21 10.6l-6.6 2.4L12 19.2l-2.4-6.2L3 10.6l6.6-2.4L12 2z" />
      </motion.svg>

      <motion.svg
        viewBox="0 0 24 24"
        animate={{ opacity: [0.3, 0.85, 0.3], scale: [0.9, 1.1, 0.9] }}
        transition={{ duration: 4.1, delay: 1.1, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-[20%] right-[8%] w-3.5 h-3.5 text-[#d8a35d]"
        fill="currentColor"
      >
        <path d="M12 2l2.4 6.2L21 10.6l-6.6 2.4L12 19.2l-2.4-6.2L3 10.6l6.6-2.4L12 2z" />
      </motion.svg>

      <motion.svg
        viewBox="0 0 24 24"
        animate={{ opacity: [0.2, 0.75, 0.2], scale: [0.94, 1.06, 0.94] }}
        transition={{ duration: 3.8, delay: 0.6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-[16%] left-[22%] w-3 h-3 text-[#74b3e3]"
        fill="currentColor"
      >
        <path d="M12 2l2.4 6.2L21 10.6l-6.6 2.4L12 19.2l-2.4-6.2L3 10.6l6.6-2.4L12 2z" />
      </motion.svg>

      {/* Vuelo y planeo continuo 60fps sin saltos entre imágenes */}
      <motion.div
        animate={{
          y: activeFlight ? [0, -8, 0] : [0, -6, 0],
          rotate: [-1.1, 1.1, -1.1],
          scale: [1, 1.015, 1],
        }}
        transition={{
          y: { duration: activeFlight ? 4.4 : 5.2, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 6.4, repeat: Infinity, ease: 'easeInOut' },
          scale: { duration: 5.8, repeat: Infinity, ease: 'easeInOut' },
        }}
      >
        <img
          src={getThemeAsset('stork-frame-1.png', themeVariant)}
          alt={`Cigüeña acuarela en vuelo trayendo a ${babyName}`}
          className="w-full h-auto"
        />
      </motion.div>
    </div>
  );
};

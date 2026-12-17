'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getThemeAsset } from '@/lib/theme-assets';
import type { ThemeVariant } from '@/lib/types';

export type CloudCurtainPhase = 'idle' | 'closing' | 'opening';

interface CloudTransitionProps {
  phase: CloudCurtainPhase;
  themeVariant?: ThemeVariant;
  colorMode?: 'light' | 'dark';
}

const CURTAIN_CLOUDS: {
  id: string;
  src: string;
  top: string;
  width: string;
  closedX: string;
  openX: string;
  delay: number;
}[] = [
  {
    id: 'cl-top',
    src: '/illustrations/cloud-fluffy-1.png',
    top: '-6%',
    width: '78vw',
    closedX: '-12vw',
    openX: '-92vw',
    delay: 0,
  },
  {
    id: 'cr-top',
    src: '/illustrations/cloud-fluffy-2.png',
    top: '2%',
    width: '82vw',
    closedX: '28vw',
    openX: '108vw',
    delay: 0.02,
  },
  {
    id: 'cl-mid',
    src: '/illustrations/cloud-fluffy-2.png',
    top: '26%',
    width: '88vw',
    closedX: '-8vw',
    openX: '-96vw',
    delay: 0.03,
  },
  {
    id: 'cr-mid',
    src: '/illustrations/cloud-fluffy-1.png',
    top: '28%',
    width: '84vw',
    closedX: '22vw',
    openX: '106vw',
    delay: 0.01,
  },
  {
    id: 'cl-low',
    src: '/illustrations/cloud-fluffy-3.png',
    top: '56%',
    width: '82vw',
    closedX: '-10vw',
    openX: '-94vw',
    delay: 0.02,
  },
  {
    id: 'cr-low',
    src: '/illustrations/cloud-fluffy-2.png',
    top: '58%',
    width: '86vw',
    closedX: '20vw',
    openX: '108vw',
    delay: 0.04,
  },
  {
    id: 'cl-bot',
    src: '/illustrations/cloud-fluffy-1.png',
    top: '76%',
    width: '80vw',
    closedX: '6vw',
    openX: '-90vw',
    delay: 0.01,
  },
];

export const CloudTransition: React.FC<CloudTransitionProps> = ({
  phase,
  themeVariant = 'boy',
  colorMode = 'light',
}) => {
  const isVisible = phase !== 'idle';
  const veilGradient =
    colorMode === 'dark'
      ? themeVariant === 'girl'
        ? 'from-[#1a0f22] via-[#271732] to-[#1a0f22]'
        : 'from-[#0d1826] via-[#172a42] to-[#0d1826]'
      : themeVariant === 'girl'
        ? 'from-[#fcecf3] via-[#fff7fa] to-[#f8d8e7]'
        : 'from-[#e4f2fc] via-[#f4fafe] to-[#dceefb]';

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === 'closing' ? 0.96 : 0 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: phase === 'closing' ? 0.52 : 0.64,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="fixed inset-0 z-50 pointer-events-none overflow-hidden"
        >
          {/* Velo de cielo suave con ligero desenfoque para fundir sin cortes */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: phase === 'closing' ? 0.94 : 0 }}
            transition={{
              duration: phase === 'closing' ? 0.48 : 0.58,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{ filter: 'blur(1px)' }}
            className={`absolute inset-0 bg-gradient-to-b ${veilGradient}`}
          />

          {/* Cortina real de nubes acuarela cerrándose y volviendo a abrirse suavemente */}
          {CURTAIN_CLOUDS.map((cloud) => {
            const fileName = cloud.src.split('/').pop() || 'cloud-fluffy-1.png';
            const themedSrc = getThemeAsset(fileName, themeVariant);
            return (
              <motion.img
                key={cloud.id}
                src={themedSrc}
                alt=""
                initial={{ x: cloud.openX, scale: 0.98 }}
                animate={{
                  x: phase === 'closing' ? cloud.closedX : cloud.openX,
                  scale: phase === 'closing' ? 1.08 : 0.98,
                }}
                transition={{
                  duration: phase === 'closing' ? 0.52 : 0.64,
                  delay: cloud.delay,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="absolute left-0 h-auto max-w-none select-none drop-shadow-[0_14px_28px_rgba(90,159,212,0.18)]"
                style={{
                  top: cloud.top,
                  width: cloud.width,
                }}
              />
            );
          })}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

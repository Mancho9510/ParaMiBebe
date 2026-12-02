'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export type CloudCurtainPhase = 'idle' | 'closing' | 'opening';

interface CloudTransitionProps {
  phase: CloudCurtainPhase;
}

const CURTAIN_CLOUDS: {
  id: string;
  src: string;
  side: 'left' | 'right';
  top: string;
  width: string;
  closedX: string;
  openX: string;
  delay: number;
}[] = [
  {
    id: 'cl-top',
    src: '/illustrations/cloud-fluffy-1.png',
    side: 'left',
    top: '-6%',
    width: '78vw',
    closedX: '-12vw',
    openX: '-92vw',
    delay: 0,
  },
  {
    id: 'cr-top',
    src: '/illustrations/cloud-fluffy-2.png',
    side: 'right',
    top: '2%',
    width: '82vw',
    closedX: '28vw',
    openX: '108vw',
    delay: 0.02,
  },
  {
    id: 'cl-mid',
    src: '/illustrations/cloud-fluffy-2.png',
    side: 'left',
    top: '26%',
    width: '88vw',
    closedX: '-8vw',
    openX: '-96vw',
    delay: 0.03,
  },
  {
    id: 'cr-mid',
    src: '/illustrations/cloud-fluffy-1.png',
    side: 'right',
    top: '28%',
    width: '84vw',
    closedX: '22vw',
    openX: '106vw',
    delay: 0.01,
  },
  {
    id: 'cl-low',
    src: '/illustrations/cloud-fluffy-3.png',
    side: 'left',
    top: '56%',
    width: '82vw',
    closedX: '-10vw',
    openX: '-94vw',
    delay: 0.02,
  },
  {
    id: 'cr-low',
    src: '/illustrations/cloud-fluffy-2.png',
    side: 'right',
    top: '58%',
    width: '86vw',
    closedX: '20vw',
    openX: '108vw',
    delay: 0.04,
  },
  {
    id: 'cl-bot',
    src: '/illustrations/cloud-fluffy-1.png',
    side: 'left',
    top: '76%',
    width: '80vw',
    closedX: '6vw',
    openX: '-90vw',
    delay: 0.01,
  },
];

export const CloudTransition: React.FC<CloudTransitionProps> = ({ phase }) => {
  const isVisible = phase !== 'idle';

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === 'closing' ? 1 : 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: phase === 'closing' ? 0.34 : 0.44, ease: [0.23, 1, 0.32, 1] }}
          className="fixed inset-0 z-50 pointer-events-none overflow-hidden"
        >
          {/* Velo de cielo suave al cerrarse */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: phase === 'closing' ? 0.92 : 0 }}
            transition={{ duration: 0.36 }}
            className="absolute inset-0 bg-gradient-to-b from-[#e4f2fc] via-[#f4fafe] to-[#dceefb]"
          />

          {/* Cortina real de nubes acuarela cerrándose y volviendo a abrirse */}
          {CURTAIN_CLOUDS.map((cloud) => (
            <motion.img
              key={cloud.id}
              src={cloud.src}
              alt=""
              initial={{ x: cloud.openX, scale: 0.96 }}
              animate={{
                x: phase === 'closing' ? cloud.closedX : cloud.openX,
                scale: phase === 'closing' ? 1.12 : 0.98,
              }}
              transition={{
                duration: phase === 'closing' ? 0.42 : 0.48,
                delay: cloud.delay,
                ease: phase === 'closing' ? [0.23, 1, 0.32, 1] : [0.32, 0.72, 0, 1],
              }}
              className="absolute left-0 h-auto max-w-none select-none drop-shadow-[0_14px_28px_rgba(90,159,212,0.22)]"
              style={{
                top: cloud.top,
                width: cloud.width,
              }}
            />
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

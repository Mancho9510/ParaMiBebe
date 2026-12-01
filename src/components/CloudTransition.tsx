'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface CloudTransitionProps {
  active: boolean;
}

export const CloudTransition: React.FC<CloudTransitionProps> = ({ active }) => {
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
          className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center overflow-hidden bg-sky-100/80 backdrop-blur-md"
        >
          {/* Nube izquierda entrando */}
          <motion.div
            initial={{ x: '-55%', scale: 0.96 }}
            animate={{ x: '0%', scale: 1.04 }}
            exit={{ x: '-105%', opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.23, 1, 0.32, 1] }}
            className="absolute -left-16 inset-y-0 w-[68%] flex items-center"
          >
            <div className="w-full h-[120%] rounded-full bg-white/95 blur-xl shadow-[0_0_60px_rgba(255,255,255,0.95)]" />
          </motion.div>

          {/* Nube derecha entrando */}
          <motion.div
            initial={{ x: '55%', scale: 0.96 }}
            animate={{ x: '0%', scale: 1.04 }}
            exit={{ x: '105%', opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.23, 1, 0.32, 1] }}
            className="absolute -right-16 inset-y-0 w-[68%] flex items-center"
          >
            <div className="w-full h-[120%] rounded-full bg-white/95 blur-xl shadow-[0_0_60px_rgba(255,255,255,0.95)]" />
          </motion.div>

          {/* Mensaje tierno breve entre las nubes */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.35 }}
            className="relative z-10 text-center px-6"
          >
            <p className="font-storybook text-2xl sm:text-3xl font-semibold text-[#23394d]">
              Preparando las nubes para ti...
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

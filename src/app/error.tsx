'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Cloud, RotateCcw } from 'lucide-react';

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-[100dvh] flex items-center justify-center px-4 py-12 bg-gradient-to-b from-[#edf6fc] via-[#fbf9f4] to-[#eef6fc]">
      <div className="watercolor-card p-6 sm:p-8 max-w-md w-full text-center space-y-4">
        <div className="w-28 h-28 mx-auto animate-gentle-bob">
          <img
            src="/illustrations/baby-cloud.png"
            alt="Bebé Gabriel Eduardo en su nube"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold text-[#8a5d22]">
          <Cloud className="w-3.5 h-3.5" />
          <span>Pequeña pausa en las nubes</span>
        </div>
        <h1 className="font-storybook text-3xl font-bold text-[#23394d]">
          Ocurrió un inconveniente temporal
        </h1>
        <p className="text-sm text-[#4e677d] leading-relaxed">
          No te preocupes, tus datos están seguros. Intenta recargar esta pantalla o volver a la portada de la invitación.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
          <button
            type="button"
            onClick={reset}
            className="btn-cloud-primary text-sm"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Intentar de nuevo</span>
          </button>
          <Link href="/" className="btn-cloud-secondary text-sm">
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al inicio</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

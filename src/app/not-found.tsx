import Link from 'next/link';
import { ArrowLeft, Cloud } from 'lucide-react';

export default function NotFoundPage() {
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
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-xs font-bold text-[#3d7fb4]">
          <Cloud className="w-3.5 h-3.5" />
          <span>Enlace no encontrado</span>
        </div>
        <h1 className="font-storybook text-3xl sm:text-4xl font-bold text-[#23394d]">
          Esta nubecita se nos escapó
        </h1>
        <p className="text-sm text-[#4e677d] leading-relaxed">
          El enlace que abriste no existe o cambió. Puedes regresar a la invitación principal del Baby Shower de Gabriel Eduardo Reyes Ramírez.
        </p>
        <div className="pt-2">
          <Link href="/" className="btn-cloud-primary text-sm">
            <ArrowLeft className="w-4 h-4" />
            <span>Ir a la invitación principal</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

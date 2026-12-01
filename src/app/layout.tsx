import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Quicksand } from 'next/font/google';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

const quicksand = Quicksand({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#edf6fc',
};

export const metadata: Metadata = {
  title: 'Baby Shower — Gabriel Eduardo Reyes Ramírez',
  description:
    'Te invitamos al baby shower de nuestro hermoso regalo que Dios nos dio: Gabriel Eduardo Reyes Ramírez. Confirma tu asistencia y acompáñanos entre nubes.',
  openGraph: {
    title: 'Baby Shower de Gabriel Eduardo Reyes Ramírez',
    description:
      'Te invitamos al baby shower de nuestro hermoso regalo que Dios nos dio. Confirma tu asistencia aquí.',
    type: 'website',
    locale: 'es_CO',
    images: [
      {
        url: '/illustrations/stork-baby.jpg',
        width: 1200,
        height: 900,
        alt: 'Cigüeña trayendo a Gabriel Eduardo en acuarela',
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${cormorant.variable} ${quicksand.variable}`}>
      <body className="antialiased selection:bg-sky-200/60">{children}</body>
    </html>
  );
}

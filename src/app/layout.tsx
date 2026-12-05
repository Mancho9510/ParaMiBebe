import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#edf6fc',
};

function resolveSiteUrl(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : '') ||
    (process.env.VERCEL_URL?.trim() ? `https://${process.env.VERCEL_URL.trim()}` : '') ||
    'http://localhost:3000';
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withProtocol);
  } catch {
    return new URL('http://localhost:3000');
  }
}

export const metadata: Metadata = {
  metadataBase: resolveSiteUrl(),
  title: 'Baby Shower — Gabriel Eduardo Reyes Ramírez',
  description:
    'Te invitamos al baby shower de nuestro hermoso regalo que Dios nos dio: Gabriel Eduardo Reyes Ramírez. Confirma tu asistencia y acompáñanos entre nubes.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
  openGraph: {
    title: 'Baby Shower de Gabriel Eduardo Reyes Ramírez',
    description:
      'Te invitamos al baby shower de nuestro hermoso regalo que Dios nos dio. Confirma tu asistencia aquí.',
    type: 'website',
    locale: 'es_CO',
    images: [
      {
        url: '/api/og/invitacion',
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: 'Invitación al Baby Shower de Gabriel Eduardo Reyes Ramírez',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Baby Shower de Gabriel Eduardo Reyes Ramírez',
    description:
      'Te invitamos al baby shower de nuestro hermoso regalo que Dios nos dio. Confirma tu asistencia aquí.',
    images: ['/api/og/invitacion'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Quicksand:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased selection:bg-sky-200/60">{children}</body>
    </html>
  );
}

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
  title: 'Invitación de Baby Shower',
  description:
    'Te invitamos a celebrar la dulce espera de nuestro bebé. Confirma tu asistencia y acompáñanos entre nubes.',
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
    title: 'Invitación de Baby Shower',
    description:
      'Te invitamos a celebrar la dulce espera de nuestro bebé. Confirma tu asistencia aquí.',
    type: 'website',
    locale: 'es_CO',
    images: [
      {
        url: '/api/og/invitacion',
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: 'Invitación al Baby Shower',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Invitación de Baby Shower',
    description:
      'Te invitamos a celebrar la dulce espera de nuestro bebé. Confirma tu asistencia aquí.',
    images: ['/api/og/invitacion'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" data-theme="boy" data-color-mode="light" data-font="fredoka">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Fredoka:wght@500;600;700&family=Quicksand:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased selection:bg-sky-200/60">{children}</body>
    </html>
  );
}

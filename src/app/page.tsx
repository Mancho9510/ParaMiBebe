import React from 'react';
import type { Metadata } from 'next';
import { BabyShowerExperience } from '@/components/BabyShowerExperience';
import { getBootstrapData } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ grupo?: string }>;
}): Promise<Metadata> {
  const { grupo } = await searchParams;
  const bootstrap = await getBootstrapData(grupo);
  const versionParam = encodeURIComponent(bootstrap.settings.updatedAt || '1');

  const ogImageUrl = bootstrap.group
    ? `/api/og/invitacion?grupo=${encodeURIComponent(bootstrap.group.slug)}&v=${versionParam}`
    : `/api/og/invitacion?v=${versionParam}`;

  const title = bootstrap.group
    ? `Invitación para ${bootstrap.group.groupName} — Baby Shower de ${bootstrap.settings.babyName}`
    : `Baby Shower — ${bootstrap.settings.babyName}`;

  const description = bootstrap.group
    ? `${bootstrap.group.customMessage} Confirma tu asistencia aquí.`
    : `${bootstrap.settings.invitationPhrase}. Confirma tu asistencia aquí.`;

  const alt = bootstrap.group
    ? `Invitación especial para ${bootstrap.group.groupName} al Baby Shower de ${bootstrap.settings.babyName}`
    : `Invitación al Baby Shower de ${bootstrap.settings.babyName}`;

  const canonicalPath = bootstrap.group
    ? `/?grupo=${encodeURIComponent(bootstrap.group.slug)}`
    : '/';

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: canonicalPath,
      type: 'website',
      locale: 'es_CO',
      images: [
        {
          url: ogImageUrl,
          secureUrl: ogImageUrl,
          width: 1200,
          height: 630,
          type: 'image/png',
          alt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ grupo?: string }>;
}) {
  const { grupo } = await searchParams;
  const bootstrap = await getBootstrapData(grupo);

  return <BabyShowerExperience initialData={bootstrap} />;
}

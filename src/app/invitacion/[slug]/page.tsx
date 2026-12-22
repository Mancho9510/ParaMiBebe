import React from 'react';
import type { Metadata } from 'next';
import { BabyShowerExperience } from '@/components/BabyShowerExperience';
import { getBootstrapData } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const bootstrap = await getBootstrapData(slug);
  const versionParam = encodeURIComponent(bootstrap.settings.updatedAt || '1');

  const superLanding = !bootstrap.group ? bootstrap.superGroupLanding ?? null : null;

  const ogImageUrl = bootstrap.group
    ? `/api/og/invitacion?grupo=${encodeURIComponent(bootstrap.group.slug)}&v=${versionParam}`
    : superLanding
      ? `/api/og/invitacion?grupo=${encodeURIComponent(superLanding.slug)}&v=${versionParam}`
      : `/api/og/invitacion?v=${versionParam}`;

  const title = bootstrap.group
    ? `Invitación para ${bootstrap.group.groupName} — ${bootstrap.settings.babyName}`
    : superLanding
      ? `Invitación para ${superLanding.name} — ${bootstrap.settings.babyName}`
      : `Baby Shower — ${bootstrap.settings.babyName}`;

  const description = bootstrap.group
    ? `${bootstrap.group.customMessage} — Confirma tu asistencia al Baby Shower de ${bootstrap.settings.babyName}.`
    : superLanding
      ? `${superLanding.customMessage || bootstrap.settings.invitationPhrase} — Elige tu familia y confirma tu asistencia al Baby Shower de ${bootstrap.settings.babyName}.`
      : `${bootstrap.settings.invitationPhrase} — Confirma tu asistencia al Baby Shower de ${bootstrap.settings.babyName}.`;

  const alt = bootstrap.group
    ? `Invitación especial para ${bootstrap.group.groupName} al Baby Shower de ${bootstrap.settings.babyName}`
    : superLanding
      ? `Invitación especial para ${superLanding.name} al Baby Shower de ${bootstrap.settings.babyName}`
      : `Invitación al Baby Shower de ${bootstrap.settings.babyName}`;

  return {
    title,
    description,
    robots: {
      index: false,
      follow: false,
    },
    openGraph: {
      title,
      description,
      url: `/invitacion/${encodeURIComponent(slug)}`,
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

export default async function PersonalizedInvitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const bootstrap = await getBootstrapData(slug);

  return <BabyShowerExperience initialData={bootstrap} />;
}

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

  if (bootstrap.group) {
    return {
      title: `Invitación para ${bootstrap.group.groupName} — ${bootstrap.settings.babyName}`,
      description: bootstrap.group.customMessage,
      openGraph: {
        title: `Invitación especial para ${bootstrap.group.groupName}`,
        description: `${bootstrap.group.customMessage} — Confirma tu asistencia al Baby Shower de ${bootstrap.settings.babyName}.`,
        images: ['/illustrations/stork-baby.jpg'],
      },
    };
  }

  return {
    title: `Baby Shower — ${bootstrap.settings.babyName}`,
    description: bootstrap.settings.invitationPhrase,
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

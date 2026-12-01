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

  if (bootstrap.group) {
    return {
      title: `Invitación para ${bootstrap.group.groupName} — Baby Shower de ${bootstrap.settings.babyName}`,
      description: bootstrap.group.customMessage,
      openGraph: {
        title: `Invitación especial para ${bootstrap.group.groupName} · ${bootstrap.settings.babyName}`,
        description: bootstrap.group.customMessage,
        images: ['/illustrations/stork-baby.jpg'],
      },
    };
  }

  return {
    title: `Baby Shower — ${bootstrap.settings.babyName}`,
    description: bootstrap.settings.invitationPhrase,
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

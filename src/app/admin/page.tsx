import React from 'react';
import type { Metadata } from 'next';
import { AdminDashboard } from '@/components/AdminDashboard';
import { isAdminAuthenticated } from '@/lib/auth';
import { getAdminDashboard } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Panel de Papás — Privado',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();
  const data = authenticated ? await getAdminDashboard() : null;

  return (
    <AdminDashboard
      initialAuthenticated={authenticated}
      initialData={data}
    />
  );
}

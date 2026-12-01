import React from 'react';
import { AdminDashboard } from '@/components/AdminDashboard';
import { isAdminAuthenticated } from '@/lib/auth';
import { getAdminDashboard } from '@/lib/db';

export const dynamic = 'force-dynamic';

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

import { redirect } from 'next/navigation';

export default async function ShortSuperGroupRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/invitacion/${encodeURIComponent(slug)}`);
}

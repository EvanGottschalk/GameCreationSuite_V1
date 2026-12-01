import type { Metadata } from 'next';
import { UNLOCK_NEXT_PARAM, UNLOCK_TEXT } from '@config/data_config';
import { DEFAULT_ROUTE } from '@config/routes_config';
import { UnlockForm } from '@/features/access/UnlockForm';

export const metadata: Metadata = { title: UNLOCK_TEXT.title, robots: { index: false } };

/** Only same-site paths, so the page can't be used to send people elsewhere. */
function safeNext(value: string | string[] | undefined): string {
  const next = Array.isArray(value) ? value[0] : value;
  return next && next.startsWith('/') && !next.startsWith('//') ? next : DEFAULT_ROUTE;
}

/** The password page for deployed sites (see src/proxy.ts). */
export default async function UnlockPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const next = safeNext((await searchParams)[UNLOCK_NEXT_PARAM]);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface p-6">
      <UnlockForm next={next} />
    </main>
  );
}

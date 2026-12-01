import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ACCESS_COOKIE_MAX_AGE_SECONDS, UNLOCK_TEXT } from '@config/data_config';
import { ACCESS_COOKIE, accessPassword, accessToken, sameText } from '@/lib/server/access';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({ password: z.string().max(512) });

/** POST /api/unlock { password } → 204 and the access cookie, or 401. */
export async function POST(request: Request) {
  const expected = accessPassword();
  if (!expected) return new NextResponse(null, { status: 204 });
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success || !sameText(body.data.password, expected)) {
    return NextResponse.json({ error: UNLOCK_TEXT.wrong }, { status: 401 });
  }
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(ACCESS_COOKIE, await accessToken(expected), {
    httpOnly: true,
    sameSite: 'lax',
    secure: new URL(request.url).protocol === 'https:',
    path: '/',
    maxAge: ACCESS_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}

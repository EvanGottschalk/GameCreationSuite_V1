import { NextResponse, type NextRequest } from 'next/server';
import { UNLOCK_NEXT_PARAM, UNLOCK_ROUTE, UNLOCK_TEXT } from '@config/data_config';
import { ACCESS_COOKIE, accessPassword, hasAccess, isOpenPath } from '@/lib/server/access';

/**
 * The access password for deployed sites (APP_PASSWORD). Without the cookie, pages redirect to
 * /unlock and API calls get 401. With no password set (local development), everything is open.
 */
export async function proxy(request: NextRequest) {
  const password = accessPassword();
  const { pathname, search } = request.nextUrl;
  if (!password || isOpenPath(pathname)) return NextResponse.next();
  if (await hasAccess(request.cookies.get(ACCESS_COOKIE)?.value, password)) {
    return NextResponse.next();
  }
  if (pathname.startsWith('/api/') || pathname.endsWith('.json')) {
    return NextResponse.json({ error: UNLOCK_TEXT.locked }, { status: 401 });
  }
  const url = request.nextUrl.clone();
  url.pathname = UNLOCK_ROUTE;
  url.search = `?${UNLOCK_NEXT_PARAM}=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except Next's static files and image optimizer.
  matcher: ['/((?!_next/static|_next/image).*)'],
};

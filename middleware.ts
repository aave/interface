import { type NextRequest, NextResponse } from 'next/server';
import { FLAG_OVERRIDES_COOKIE, TOOLBAR_FLAG_OVERRIDES_COOKIE } from 'src/flags/cookies';

// Decrypts the Vercel Toolbar's flag overrides into a plain cookie that the client
// (FlagOverrideReader) and server gates (getGateFlags) can read. Ported from interface-v4.

type PlainCookieChange =
  | { action: 'keep' }
  | { action: 'delete' }
  | { action: 'set'; value: string };

async function resolvePlainCookie(request: NextRequest): Promise<PlainCookieChange> {
  const encrypted = request.cookies.get(TOOLBAR_FLAG_OVERRIDES_COOKIE)?.value;
  if (!encrypted) {
    // Overrides were cleared in the toolbar: drop the stale plain copy
    return { action: request.cookies.get(FLAG_OVERRIDES_COOKIE)?.value ? 'delete' : 'keep' };
  }

  const flagsSecret = process.env.FLAGS_SECRET;
  if (!flagsSecret) return { action: 'delete' };

  try {
    const { decryptOverrides } = await import('flags');
    const overrides = await decryptOverrides(encrypted, flagsSecret);
    return { action: 'set', value: JSON.stringify(overrides) };
  } catch (e) {
    console.error('[middleware] Failed to decrypt flag overrides:', e);
    return { action: 'delete' };
  }
}

export async function middleware(request: NextRequest) {
  const change = await resolvePlainCookie(request);
  if (change.action === 'keep') return NextResponse.next();

  // Also rewrite the request's cookie, so a gated page's getServerSideProps sees this request's
  // overrides rather than the previous one's
  if (change.action === 'delete') request.cookies.delete(FLAG_OVERRIDES_COOKIE);
  else request.cookies.set(FLAG_OVERRIDES_COOKIE, change.value);

  const response = NextResponse.next({ request: { headers: request.headers } });
  if (change.action === 'delete') response.cookies.delete(FLAG_OVERRIDES_COOKIE);
  else
    response.cookies.set(FLAG_OVERRIDES_COOKIE, change.value, {
      path: '/',
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    });
  return response;
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};

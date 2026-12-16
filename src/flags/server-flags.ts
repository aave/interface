// Server only: import from getServerSideProps / API routes, never from components.
import type { GetServerSidePropsContext } from 'next';

import { FLAG_OVERRIDES_COOKIE } from './cookies';
import {
  type FeatureFlags,
  type FlagName,
  defaultFlags,
  FLAGS,
  matchesFlagType,
  parseFlagOverrides,
} from './definitions';
import { getLDClient } from './ld-server';

/** Flags for an anonymous server context, or `null` when LaunchDarkly isn't available. */
export async function getServerFlags(): Promise<FeatureFlags | null> {
  const client = await getLDClient();
  // Not ready yet (e.g. init timed out and is still retrying): report unknown, not defaults
  if (!client?.initialized()) return null;

  const context = { kind: 'user' as const, key: 'server', anonymous: true };
  const flags = { ...defaultFlags };

  const entries = Object.entries(FLAGS);
  const values = await Promise.all(
    entries.map(([, def]) => client.variation(def.key, context, def.default))
  );
  for (let i = 0; i < entries.length; i++) {
    const [name, def] = entries[i];
    if (matchesFlagType(values[i], def.default)) {
      (flags as Record<string, unknown>)[name] = values[i];
    }
  }

  return flags;
}

/**
 * Server flags plus Vercel Toolbar overrides, for gating a route. The middleware decrypts the
 * toolbar's cookie before this runs, so an override can open a gated page on a preview.
 */
export async function getGateFlags(req: GetServerSidePropsContext['req']): Promise<FeatureFlags> {
  const flags = (await getServerFlags()) ?? defaultFlags;
  const overrides = parseFlagOverrides(req.cookies[FLAG_OVERRIDES_COOKIE]);
  return overrides ? { ...flags, ...overrides } : flags;
}

/**
 * `getServerSideProps` that 404s a page unless a boolean flag is on. Unknown (LaunchDarkly down,
 * no SDK key) means the flag's default, so a default-off feature stays hidden.
 *
 *   export const getServerSideProps = flagGate('v4Migration');
 *
 * A static export (`build:static`, the IPFS build) can't have `getServerSideProps`, so there it's
 * `undefined` and the page is built ungated; hide its entry points with `<FlagGate>`.
 */
export function flagGate(flag: FlagName) {
  if (process.env.STATIC_EXPORT === 'true') return undefined;
  return async ({ req }: GetServerSidePropsContext) => {
    const flags = await getGateFlags(req);
    return flags[flag] === true ? { props: {} } : { notFound: true as const };
  };
}

import { useEffect } from 'react';

import { FLAG_OVERRIDES_COOKIE } from './cookies';
import { type FeatureFlags, parseFlagOverrides } from './definitions';
import { useFeatureFlagsContext } from './FeatureFlagsProvider';

function readFlagOverridesCookie(): Partial<FeatureFlags> | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${FLAG_OVERRIDES_COOKIE}=`));
  return parseFlagOverrides(match?.substring(match.indexOf('=') + 1));
}

// Applies Vercel Toolbar overrides, which middleware.ts decrypts into a plain cookie
export function FlagOverrideReader() {
  const { setOverrides } = useFeatureFlagsContext();

  useEffect(() => {
    const overrides = readFlagOverridesCookie();
    if (overrides) {
      setOverrides(overrides);
    }
  }, [setOverrides]);

  return null;
}

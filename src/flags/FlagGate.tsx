import type { ReactNode } from 'react';
import { useFeatureFlags } from 'src/hooks/useFeatureFlags';

import type { FlagName } from './definitions';

/**
 * Renders its children only while a boolean flag is on. Children don't mount when it's off, so
 * their hooks and requests don't run either.
 *
 *   <FlagGate flag="v4Migration"><V4MigrationDashboardBanner /></FlagGate>
 *
 * Before LaunchDarkly answers, flags hold their defaults, so a default-off feature stays hidden
 * until LaunchDarkly turns it on and never flashes.
 */
export function FlagGate({ flag, children }: { flag: FlagName; children: ReactNode }) {
  const flags = useFeatureFlags();
  return flags[flag] === true ? <>{children}</> : null;
}

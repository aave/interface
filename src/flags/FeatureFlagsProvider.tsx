import { createContext, ReactNode, useContext, useMemo, useState } from 'react';

import { type FeatureFlags, defaultFlags } from './definitions';

type FeatureFlagsContextValue = {
  flags: FeatureFlags;
  // False until LaunchDarkly has answered (or given up), so gates can wait instead of flashing
  resolved: boolean;
  setResolvedFlags: (update: FeatureFlags | ((prev: FeatureFlags) => FeatureFlags)) => void;
  setOverrides: (overrides: Partial<FeatureFlags>) => void;
};

const FeatureFlagsContext = createContext<FeatureFlagsContextValue>({
  flags: defaultFlags,
  resolved: false,
  setResolvedFlags: () => undefined,
  setOverrides: () => undefined,
});

export const useFeatureFlagsContext = () => useContext(FeatureFlagsContext);

// Provider-agnostic: LDFeatureFlagsProvider feeds it. Resolution order: overrides > LD > defaults.
export function FeatureFlagsProvider({
  children,
  initialFlags,
}: {
  children: ReactNode;
  initialFlags?: FeatureFlags;
}) {
  const [resolvedFlags, setResolvedFlags] = useState<FeatureFlags>(initialFlags ?? defaultFlags);
  const [resolved, setResolved] = useState(!!initialFlags);
  const [overrides, setOverrides] = useState<Partial<FeatureFlags>>({});

  const flags = useMemo(() => ({ ...resolvedFlags, ...overrides }), [resolvedFlags, overrides]);

  const stableSetResolvedFlags = useMemo(
    () => (update: FeatureFlags | ((prev: FeatureFlags) => FeatureFlags)) => {
      setResolvedFlags(update);
      setResolved(true);
    },
    []
  );

  const value = useMemo(
    () => ({ flags, resolved, setResolvedFlags: stableSetResolvedFlags, setOverrides }),
    [flags, resolved, stableSetResolvedFlags]
  );

  return <FeatureFlagsContext.Provider value={value}>{children}</FeatureFlagsContext.Provider>;
}

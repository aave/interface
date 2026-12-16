import * as Sentry from '@sentry/nextjs';
import { LDProvider, useFlags, useLDClient } from 'launchdarkly-react-client-sdk';
import React, { useEffect, useState } from 'react';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';

import { type FlagName, mapLDFlags } from './definitions';
import { useFeatureFlagsContext } from './FeatureFlagsProvider';

const ANONYMOUS_CONTEXT = { kind: 'user', key: 'anonymous', anonymous: true } as const;

function LDFlagSync() {
  const ldFlags = useFlags();
  const ldClient = useLDClient();
  const { currentAccount } = useWeb3Context();
  const { setResolvedFlags } = useFeatureFlagsContext();
  const [ldReady, setLdReady] = useState(false);

  useEffect(() => {
    if (!ldClient) return;
    ldClient
      .waitForInitialization(5)
      .catch((err: unknown) => {
        console.warn('[LaunchDarkly] Client initialization failed, using defaults:', err);
      })
      .finally(() => setLdReady(true));
  }, [ldClient]);

  useEffect(() => {
    if (!ldReady) return;
    const next = mapLDFlags(ldFlags);
    setResolvedFlags((prev) => {
      const keys = Object.keys(next) as FlagName[];
      if (keys.every((k) => prev[k] === next[k])) return prev;
      return next;
    });
  }, [ldFlags, setResolvedFlags, ldReady]);

  // Same as interface-v4: the connected wallet is the context key, so flags can target addresses
  useEffect(() => {
    if (!ldClient) return;
    ldClient.identify(currentAccount ? { kind: 'user', key: currentAccount } : ANONYMOUS_CONTEXT);
  }, [ldClient, currentAccount]);

  return null;
}

class LDErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    Sentry.captureException(error, {
      tags: { boundary: 'launchdarkly' },
      extra: { componentStack: errorInfo.componentStack },
    });
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

// Without a client-side ID (e.g. local dev with no .env entry) flags stay on their defaults.
export function LDFeatureFlagsProvider({ children }: { children: React.ReactNode }) {
  const clientSideID = process.env.NEXT_PUBLIC_LAUNCHDARKLY_CLIENT_SIDE_ID;
  if (!clientSideID) {
    return <>{children}</>;
  }
  return (
    <>
      {/* Children sit outside the boundary so a LaunchDarkly failure can't take the app down */}
      <LDErrorBoundary>
        <LDProvider
          clientSideID={clientSideID}
          reactOptions={{ useCamelCaseFlagKeys: false }}
          context={ANONYMOUS_CONTEXT}
          timeout={5}
        >
          <LDFlagSync />
        </LDProvider>
      </LDErrorBoundary>
      {children}
    </>
  );
}

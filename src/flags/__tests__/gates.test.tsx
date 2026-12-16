import { render, screen } from '@testing-library/react';
import type { GetServerSidePropsContext } from 'next';

import { FeatureFlagsProvider } from '../FeatureFlagsProvider';
import { FlagGate } from '../FlagGate';
import { flagGate } from '../server-flags';

jest.mock('../ld-server', () => ({ getLDClient: jest.fn(async () => null) }));

describe('FlagGate', () => {
  const renderGate = (v4Migration: boolean) =>
    render(
      <FeatureFlagsProvider initialFlags={{ v4Migration }}>
        <FlagGate flag="v4Migration">gated</FlagGate>
      </FeatureFlagsProvider>
    );

  it('renders children while the flag is on', () => {
    renderGate(true);
    expect(screen.getByText('gated')).toBeInTheDocument();
  });

  it('renders nothing while the flag is off', () => {
    renderGate(false);
    expect(screen.queryByText('gated')).not.toBeInTheDocument();
  });
});

describe('flagGate', () => {
  const ctx = (cookies: Record<string, string> = {}) =>
    ({ req: { cookies } } as unknown as GetServerSidePropsContext);
  const originalStaticExport = process.env.STATIC_EXPORT;

  afterEach(() => {
    process.env.STATIC_EXPORT = originalStaticExport;
  });

  it('404s when LaunchDarkly is unavailable and the default is off', async () => {
    expect(await flagGate('v4Migration')?.(ctx())).toEqual({ notFound: true });
  });

  it('opens the page with a toolbar override', async () => {
    const cookie = encodeURIComponent(JSON.stringify({ 'v4-migration': true }));
    expect(await flagGate('v4Migration')?.(ctx({ 'flag-overrides': cookie }))).toEqual({
      props: {},
    });
  });

  it('is left out of a static export', () => {
    process.env.STATIC_EXPORT = 'true';
    expect(flagGate('v4Migration')).toBeUndefined();
  });
});

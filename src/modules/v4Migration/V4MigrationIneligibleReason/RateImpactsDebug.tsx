import { Box } from '@mui/material';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';

import {
  MigrationRateImpact,
  MigrationRateImpactsRequest,
  useMigrationRateImpacts,
} from '../hooks/useMigrationApi';
import { IneligibleReasonDebug } from '../V4MigrationPage/utils/types';

/**
 * On for `next dev` and Vercel preview builds, never for production: see `devEnv` in
 * `next.config.js`.
 */
export const DEV_TOOLS = process.env.NEXT_PUBLIC_DEV_TOOLS === 'true';

const PANEL_SX = {
  mt: '0.5rem',
  pt: '0.5rem',
  borderTop: '1px dashed',
  borderColor: 'border-1',
  textAlign: 'start',
  fontFamily: 'monospace',
  fontSize: '0.6875rem',
  lineHeight: 1.45,
  whiteSpace: 'pre',
  color: 'fg-3',
} as const;

const percent = (value?: { value: string } | null) =>
  value ? `${(Number(value.value) * 100).toFixed(3)}%` : '—';

const change = (variation: MigrationRateImpact['supplyApy']) =>
  variation ? `${percent(variation.current)} → ${percent(variation.after)}` : '—';

const toRequest = (debug: IneligibleReasonDebug, user: string): MigrationRateImpactsRequest => {
  const { market, spoke } = debug;
  return debug.kind === 'earn'
    ? {
        kind: 'earn',
        request: {
          user,
          market,
          spoke,
          currency: debug.currency,
          amount: debug.amount,
          useAsCollateral: false,
        },
      }
    : { kind: 'borrow', request: { user, market, spoke, percentage: '100' } };
};

const Impact = ({ side, impact }: { side: string; impact: MigrationRateImpact }) => (
  <Box sx={{ mt: '0.375rem' }}>
    <Box sx={{ color: 'fg-1' }}>
      {side} · {impact.currency.symbol}
      {impact.hub ? ` · hub ${impact.hub.slice(0, 6)}…${impact.hub.slice(-4)}` : ''}
    </Box>
    {`supply  ${change(impact.supplyApy)}\n`}
    {`borrow  ${change(impact.borrowApy)}\n`}
    {`util    ${change(impact.utilization)}\n`}
    {`kink    ${percent(impact.optimalUtilization)}`}
  </Box>
);

/**
 * Development only. The figures behind a reason: how moving the whole position to the spoke that
 * turned it down shifts the rates on both sides, read from that move's preview once the tooltip
 * opens.
 */
export const RateImpactsDebug = ({ debug }: { debug: IneligibleReasonDebug }) => {
  const { currentAccount } = useWeb3Context();
  const { data, loading, error } = useMigrationRateImpacts(toRequest(debug, currentAccount));
  const impacts = data && [
    ...data.sourceRateImpacts.map((impact) => ({ side: 'V3', impact })),
    ...data.targetRateImpacts.map((impact) => ({ side: 'V4', impact })),
  ];

  return (
    <Box sx={PANEL_SX}>
      <Box sx={{ color: 'fg-4' }}>DEV · rate impact, whole move</Box>
      {loading && 'loading…'}
      {error && 'preview failed'}
      {data && data.target.status !== 'PREVIEWED' && `target ${data.target.status}`}
      {impacts?.map(({ side, impact }) => (
        <Impact
          key={`${side}:${impact.currency.symbol}:${impact.hub}`}
          side={side}
          impact={impact}
        />
      ))}
    </Box>
  );
};

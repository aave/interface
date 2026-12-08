import { Box } from '@mui/material';
import { useRouter } from 'next/router';
import { useMemo } from 'react';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { ROUTES } from 'src/components/primitives/Link';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';

import { MigrationOpportunity, useMigrationOpportunities } from '../hooks/useMigrationApi';
import { MIGRATION_BANNER } from '../utils/copy';
import { V4MigrationBanner, V4MigrationBannerStat } from '../V4MigrationBanner';
import { MIGRATION_MARKETS } from '../V4MigrationPage/utils/markets';

/** What the positions with a V4 spoke to move to add up to. */
const summarize = (opportunities: MigrationOpportunity[]) => {
  const eligible = opportunities.filter((opportunity) => opportunity.bestTarget);
  const markets = new Set(
    eligible.map(({ market }) => `${market.chain.chainId}:${market.address.toLowerCase()}`)
  );

  let extraEarningsUSD = 0;
  let eligibleUSD = 0;
  for (const { bestTarget, yearlyEarningsUsd, netBalanceUsd } of eligible) {
    // A borrow position counts for what is left once its debt is paid, not for its collateral.
    eligibleUSD += Number(netBalanceUsd ?? 0);
    const projected = bestTarget?.yearlyEarningsUsd;
    if (projected !== null && projected !== undefined && yearlyEarningsUsd !== null) {
      extraEarningsUSD += Number(projected) - Number(yearlyEarningsUsd);
    }
  }

  return { markets: markets.size, extraEarningsUSD, eligibleUSD };
};

/**
 * The same gap above the banner as below it: 40px on desktop, where the page's own top padding is
 * 48px and the banner is pulled up by the difference, and the page's 24px on mobile.
 */
const BANNER_SX = {
  mt: { xsm: '-0.5rem' },
  mb: { xs: '1.5rem', xsm: '2.5rem' },
} as const;

const usd = (value: number) => <FormattedNumber value={value} symbol="USD" variant="inherit" />;

const ConnectedBanner = ({ user }: { user: string }) => {
  const router = useRouter();
  const { data } = useMigrationOpportunities({ markets: MIGRATION_MARKETS, user });
  const summary = useMemo(() => summarize(data ?? []), [data]);

  // Nothing while it loads or if it fails: the banner is an invitation, never a blocker.
  if (summary.markets === 0) return null;

  const stats: V4MigrationBannerStat[] = [
    // Moving is not worth more to everyone, and a zero or a loss is no reason to migrate.
    ...(summary.extraEarningsUSD > 0
      ? [{ label: MIGRATION_BANNER.earnExtra, value: usd(summary.extraEarningsUSD) }]
      : []),
    { label: MIGRATION_BANNER.eligibleToMigrate, value: usd(summary.eligibleUSD) },
  ];

  return (
    <Box sx={BANNER_SX}>
      <V4MigrationBanner
        description={MIGRATION_BANNER.eligibleDescription(summary.markets)}
        stats={stats}
        onMigrate={() => router.push(ROUTES.migrationToolV4)}
      />
    </Box>
  );
};

/**
 * The dashboard's invitation to the migrate page, shown to a wallet with V3 positions that can
 * move to V4. A watched wallet cannot migrate, so it is not invited.
 */
export const V4MigrationDashboardBanner = () => {
  const { currentAccount, readOnlyMode } = useWeb3Context();

  if (!currentAccount || readOnlyMode) return null;

  return <ConnectedBanner user={currentAccount} />;
};

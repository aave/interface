import { Box } from '@mui/material';
import { useRouter } from 'next/router';
import { useMemo } from 'react';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { ROUTES } from 'src/components/primitives/Link';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';

import { MigrationOpportunity, useMigrationOpportunities } from '../hooks/useMigrationApi';
import { MIGRATION_BANNER } from '../utils/copy';
import { V4MigrationBanner, V4MigrationBannerStat } from '../V4MigrationBanner';
import { MIGRATION_MARKETS } from '../V4MigrationPage/utils/markets';

interface V4MigrationAssetCardProps {
  /** The asset whose page this is. */
  underlyingAsset: string;
}

interface Rate {
  current: number | null;
  after: number;
}

const sameAddress = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const holds = (legs: Array<{ currency: { address: string } }>, asset: string) =>
  legs.some(({ currency }) => sameAddress(currency.address, asset));

const toRate = (
  current: { value: string } | null,
  after: { value: string } | null | undefined
): Rate | undefined =>
  after
    ? { current: current ? Number(current.value) : null, after: Number(after.value) }
    : undefined;

/**
 * The rates a migration changes for `asset`. A borrow position moves whole, so its rates are the
 * position's and not the asset's alone, and supplying to one counts as both earning and borrowing:
 * the supply cannot move without the debt it backs.
 */
const toRates = (opportunities: MigrationOpportunity[], asset: string) => {
  const borrow = opportunities.find(
    ({ kind, supplies, debts }) =>
      kind === 'BORROW' && (holds(supplies, asset) || holds(debts, asset))
  );
  const earn =
    opportunities.find(({ kind, supplies }) => kind === 'EARN' && holds(supplies, asset)) ??
    (borrow && holds(borrow.supplies, asset) ? borrow : undefined);

  return {
    earn: earn && toRate(earn.apy, earn.bestTarget?.apy),
    borrow: borrow && toRate(borrow.borrowApy, borrow.bestTarget?.borrowApy),
  };
};

const percent = (value: number) => <FormattedNumber value={value} percent variant="inherit" />;

const toStat = (
  copy: Pick<V4MigrationBannerStat, 'label' | 'tooltip'>,
  { current, after }: Rate
): V4MigrationBannerStat => ({
  ...copy,
  value: percent(after),
  prevValue: current === null ? undefined : percent(current),
});

const ConnectedCard = ({ user, underlyingAsset }: V4MigrationAssetCardProps & { user: string }) => {
  const router = useRouter();
  const currentMarketData = useRootStore((store) => store.currentMarketData);
  // The same request as the dashboard banner and the migrate page, so it is only made once.
  const { data } = useMigrationOpportunities({ markets: MIGRATION_MARKETS, user });

  const rates = useMemo(() => {
    // Only what the wallet holds in the market this page shows, and only what has a spoke to go to.
    const opportunities = (data ?? []).filter(
      ({ market, bestTarget }) =>
        bestTarget &&
        market.chain.chainId === currentMarketData.chainId &&
        sameAddress(market.address, currentMarketData.addresses.LENDING_POOL)
    );
    return toRates(opportunities, underlyingAsset);
  }, [data, currentMarketData, underlyingAsset]);

  // Nothing while it loads or if it fails: the card is an invitation, never a blocker.
  if (!rates.earn && !rates.borrow) return null;

  const description =
    rates.earn && rates.borrow
      ? MIGRATION_BANNER.compact.earnAndBorrow
      : rates.earn
      ? MIGRATION_BANNER.compact.earn
      : MIGRATION_BANNER.compact.borrow;

  const stats = [
    ...(rates.earn ? [toStat(MIGRATION_BANNER.earnApy, rates.earn)] : []),
    ...(rates.borrow ? [toStat(MIGRATION_BANNER.borrowApy, rates.borrow)] : []),
  ];

  return (
    <Box sx={{ mt: '2rem' }}>
      <V4MigrationBanner
        compact
        description={description}
        stats={stats}
        onMigrate={() => router.push(ROUTES.migrationToolV4)}
      />
    </Box>
  );
};

/**
 * The asset page's invitation to the migrate page, shown under "Your Position" to a wallet whose
 * V3 position in this asset can move to V4. A watched wallet cannot migrate, so it is not invited.
 */
export const V4MigrationAssetCard = ({ underlyingAsset }: V4MigrationAssetCardProps) => {
  const { currentAccount, readOnlyMode } = useWeb3Context();

  if (!currentAccount || readOnlyMode) return null;

  return <ConnectedCard user={currentAccount} underlyingAsset={underlyingAsset} />;
};

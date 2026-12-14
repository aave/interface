import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { useRouter } from 'next/router';
import { ReactNode, useEffect, useMemo } from 'react';
import { ConnectWalletPaper } from 'src/components/ConnectWalletPaper';
import { EmptyStatePaper } from 'src/components/EmptyStatePaper';
import { ROUTES } from 'src/components/primitives/Link';
import { Spinner } from 'src/components/Spinner';
import { usePoolsFormattedReserves } from 'src/hooks/pool/usePoolFormattedReserves';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';

import { MigrationOpportunity, useMigrationOpportunities } from '../hooks/useMigrationApi';
import { useV4ReservesByChain } from '../hooks/useV4Reserves';
import { V4MigrationPage } from '../V4MigrationPage';
import { getMigrationMarketData, MIGRATION_MARKETS } from '../V4MigrationPage/utils/markets';
import { collateralFactorKey, toMigrationPositions } from '../V4MigrationPage/utils/opportunities';

const Placeholder = ({ children }: { children: ReactNode }) => (
  <V4MigrationPage earnPositions={[]} borrowPositions={[]} placeholder={children} />
);

/** The migrate page on live data: the connected wallet's V3 positions that can move to V4. */
export const V4MigrationPageContainer = () => {
  const { currentAccount } = useWeb3Context();
  const trackEvent = useRootStore((store) => store.trackEvent);

  useEffect(() => {
    trackEvent('Page Viewed', { 'Page Name': 'V4 Migration' });
  }, [trackEvent]);

  if (!currentAccount) {
    return (
      <Placeholder>
        <ConnectWalletPaper
          description={
            <Trans>Please connect your wallet to see the positions you can migrate.</Trans>
          }
        />
      </Placeholder>
    );
  }

  return <ConnectedV4MigrationPage user={currentAccount} />;
};

const unique = <T,>(items: T[]) => Array.from(new Set(items));

/**
 * What the tables' hover cards add to the opportunities: the reward campaigns on the V4 side of an
 * earn position, and the collateral factors of a borrow position's V3 collateral. Each is asked
 * for only where the wallet has such a position, and the tables do not wait for it.
 */
const usePositionsContext = (opportunities: MigrationOpportunity[] | undefined) => {
  const earnChains = useMemo(
    () =>
      unique(
        (opportunities ?? [])
          .filter(({ kind, bestTarget }) => kind === 'EARN' && bestTarget)
          .map(({ market }) => market.chain.chainId)
      ),
    [opportunities]
  );
  const borrowMarkets = useMemo(
    () =>
      unique(
        (opportunities ?? [])
          .filter(({ kind }) => kind === 'BORROW')
          .flatMap(({ market }) => getMigrationMarketData(market) ?? [])
      ),
    [opportunities]
  );

  const v4Reserves = useV4ReservesByChain(earnChains);
  const v3Reserves = usePoolsFormattedReserves(borrowMarkets);
  // The queries' results are new objects on every render; their data is what changes.
  const v3Data = v3Reserves.map((query) => query.data);
  const v3CollateralFactors = useMemo(() => {
    const factors = new Map<string, number>();
    borrowMarkets.forEach((market, index) => {
      for (const reserve of v3Data[index] ?? []) {
        // V3's counterpart of a V4 collateral factor: what the health factor weighs collateral by.
        const factor = Number(reserve.formattedReserveLiquidationThreshold);
        if (factor > 0) {
          factors.set(
            collateralFactorKey(
              market.chainId,
              market.addresses.LENDING_POOL,
              reserve.underlyingAsset
            ),
            factor
          );
        }
      }
    });
    return factors;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [borrowMarkets, ...v3Data]);

  return useMemo(() => ({ v4Reserves, v3CollateralFactors }), [v4Reserves, v3CollateralFactors]);
};

const ConnectedV4MigrationPage = ({ user }: { user: string }) => {
  const router = useRouter();
  const { data, loading, error } = useMigrationOpportunities({
    markets: MIGRATION_MARKETS,
    user: user,
  });

  const context = usePositionsContext(data);
  const positions = useMemo(() => toMigrationPositions(data ?? [], context), [data, context]);

  if (loading) {
    return (
      <Placeholder>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: '4rem' }}>
          <Spinner size={24} />
        </Box>
      </Placeholder>
    );
  }

  if (error) {
    return (
      <Placeholder>
        <EmptyStatePaper
          title={<Trans>Something went wrong</Trans>}
          description={<Trans>We couldn&apos;t load your positions. Please try again later.</Trans>}
        />
      </Placeholder>
    );
  }

  if (positions.earnPositions.length === 0 && positions.borrowPositions.length === 0) {
    return (
      <Placeholder>
        <EmptyStatePaper
          title={<Trans>Nothing to migrate</Trans>}
          description={<Trans>You have no Aave V3 positions that can move to Aave V4.</Trans>}
        />
      </Placeholder>
    );
  }

  return (
    <V4MigrationPage
      {...positions}
      onMigrateEarn={(position) => router.push(ROUTES.migrationEarnV4(position.id))}
      onMigrateBorrow={(position) => router.push(ROUTES.migrationBorrowV4(position.id))}
    />
  );
};

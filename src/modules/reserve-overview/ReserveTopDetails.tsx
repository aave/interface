import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { ArrowUpRightIcon } from 'src/components/icons/ArrowUpRightIcon';
import { PageHeaderStat } from 'src/components/PageHeader/PageHeaderStat';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Link } from 'src/components/primitives/Link';
import { TextWithTooltip } from 'src/components/TextWithTooltip';
import { useReserveOracle } from 'src/hooks/useReserveOracle';
import { useRootStore } from 'src/store/root';
import { GENERAL } from 'src/utils/events';
import { assetIsBorrowableOnMarket } from 'src/utils/getMaxAmountAvailableToBorrow';
import { useShallow } from 'zustand/shallow';

import {
  ComputedReserveData,
  ReserveWithId,
  useAppDataContext,
} from '../../hooks/app-data-provider/useAppDataProvider';
import { ReserveHeaderIconButton } from './ReserveHeaderIconButton';
import { ORACLE_CARD_ID } from './ReserveOracleCard';
import { usdPriceDecimals } from './ReserveOracleCard/oracleUtils';

interface ReserveTopDetailsProps {
  underlyingAsset: string;
  reserve: ReserveWithId;
  onShowOracle?: () => void;
}

export const ReserveTopDetails = ({
  underlyingAsset,
  reserve,
  onShowOracle,
}: ReserveTopDetailsProps) => {
  const { reserves, supplyReserves, loading } = useAppDataContext();
  const [trackEvent, currentNetworkConfig] = useRootStore(
    useShallow((store) => [store.trackEvent, store.currentNetworkConfig])
  );
  const { data: oracle } = useReserveOracle(reserve);

  const poolReserve = reserves.find(
    (reserve) => reserve.underlyingAsset === underlyingAsset
  ) as ComputedReserveData;
  const sdkReserve = supplyReserves.find(
    (reserve) => reserve.underlyingToken.address.toLowerCase() === underlyingAsset?.toLowerCase()
  );
  // Use the backend's instant borrow liquidity (min of pool liquidity and remaining borrow cap)
  // so the header matches the borrow card, rather than the raw aToken balance.
  const instantBorrowLiquidityUSD = sdkReserve?.borrowInfo?.instantBorrowLiquidity.amount.usd;

  return (
    <>
      <PageHeaderStat label={<Trans>Reserve size</Trans>} loading={loading} gap="0.75rem">
        <FormattedNumber
          value={Math.max(Number(poolReserve?.totalLiquidityUSD), 0)}
          symbol="USD"
          variant="h2"
        />
      </PageHeaderStat>

      <PageHeaderStat label={<Trans>Available to borrow</Trans>} loading={loading} gap="0.75rem">
        <FormattedNumber
          value={
            poolReserve && assetIsBorrowableOnMarket(poolReserve)
              ? Math.max(Number(instantBorrowLiquidityUSD ?? 0), 0)
              : 0
          }
          symbol="USD"
          variant="h2"
        />
      </PageHeaderStat>

      <PageHeaderStat
        label={
          <TextWithTooltip
            text={<Trans>Available liquidity</Trans>}
            sx={{ lineHeight: '0.875rem', letterSpacing: 0 }}
          >
            <Trans>
              Assets in the pool that are not borrowed and can be used for withdrawals and
              liquidations.
            </Trans>
          </TextWithTooltip>
        }
        loading={loading}
        gap="0.75rem"
      >
        <FormattedNumber
          value={Math.max(
            Number(poolReserve?.unborrowedLiquidity) * Number(poolReserve?.priceInUSD),
            0
          )}
          symbol="USD"
          variant="h2"
        />
      </PageHeaderStat>

      <PageHeaderStat label={<Trans>Utilization rate</Trans>} loading={loading} gap="0.75rem">
        <FormattedNumber value={poolReserve?.borrowUsageRatio} percent variant="h2" />
      </PageHeaderStat>

      <PageHeaderStat label={<Trans>Oracle price</Trans>} loading={loading} gap="0.75rem">
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
          <FormattedNumber
            value={poolReserve?.priceInUSD}
            symbol="USD"
            visibleDecimals={usdPriceDecimals(poolReserve?.priceInUSD ?? 0)}
            compact={false}
            variant="h2"
          />
          <ReserveHeaderIconButton
            tooltipText={oracle ? 'View oracle configuration' : 'View oracle contract'}
            size="1.25rem"
          >
            {/* Without oracle data the card is empty, so the icon keeps opening the explorer. */}
            <Link
              {...(oracle
                ? {
                    href: `#${ORACLE_CARD_ID}`,
                    onClick: (event: React.MouseEvent) => {
                      event.preventDefault();
                      // On mobile the card is hidden under the Your Position tab until Overview shows.
                      onShowOracle?.();
                      requestAnimationFrame(() =>
                        document
                          .getElementById(ORACLE_CARD_ID)
                          ?.scrollIntoView({ behavior: 'smooth' })
                      );
                    },
                  }
                : {
                    href: currentNetworkConfig.explorerLinkBuilder({
                      address: poolReserve?.priceOracle,
                    }),
                    onClick: () =>
                      trackEvent(GENERAL.EXTERNAL_LINK, {
                        Link: 'Oracle Price',
                        oracle: poolReserve?.priceOracle,
                        assetName: poolReserve.name,
                        asset: poolReserve.underlyingAsset,
                      }),
                  })}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '100%',
                height: '100%',
                color: 'inherit',
              }}
            >
              <ArrowUpRightIcon sx={{ fontSize: '16px' }} />
            </Link>
          </ReserveHeaderIconButton>
        </Box>
      </PageHeaderStat>
    </>
  );
};

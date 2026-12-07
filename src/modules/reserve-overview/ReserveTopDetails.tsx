import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { ArrowUpRightIcon } from 'src/components/icons/ArrowUpRightIcon';
import { PageHeaderStat } from 'src/components/PageHeader/PageHeaderStat';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Link } from 'src/components/primitives/Link';
import { TextWithTooltip } from 'src/components/TextWithTooltip';
import { useRootStore } from 'src/store/root';
import { GENERAL } from 'src/utils/events';
import { assetIsBorrowableOnMarket } from 'src/utils/getMaxAmountAvailableToBorrow';
import { useShallow } from 'zustand/shallow';

import {
  ComputedReserveData,
  useAppDataContext,
} from '../../hooks/app-data-provider/useAppDataProvider';
import { ReserveHeaderIconButton } from './ReserveHeaderIconButton';

interface ReserveTopDetailsProps {
  underlyingAsset: string;
}

export const ReserveTopDetails = ({ underlyingAsset }: ReserveTopDetailsProps) => {
  const { reserves, supplyReserves, loading } = useAppDataContext();
  const [trackEvent, currentNetworkConfig] = useRootStore(
    useShallow((store) => [store.trackEvent, store.currentNetworkConfig])
  );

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
          <FormattedNumber value={poolReserve?.priceInUSD} symbol="USD" variant="h2" />
          <ReserveHeaderIconButton tooltipText="View oracle contract" size="1.25rem">
            <Link
              onClick={() =>
                trackEvent(GENERAL.EXTERNAL_LINK, {
                  Link: 'Oracle Price',
                  oracle: poolReserve?.priceOracle,
                  assetName: poolReserve.name,
                  asset: poolReserve.underlyingAsset,
                })
              }
              href={currentNetworkConfig.explorerLinkBuilder({
                address: poolReserve?.priceOracle,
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

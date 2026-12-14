import { Skeleton } from '@mui/material';
import { NoData } from 'src/components/primitives/NoData';
import { usePoolFormattedReserves } from 'src/hooks/pool/usePoolFormattedReserves';
import { MarketDataType } from 'src/ui-config/marketsConfig';

import { EXPOSURE_CARD } from '../../../utils/copy';
import { V4MigrationExposure } from '../../../V4MigrationExposure';

/** V3 gives a collateral one factor per market: its liquidation threshold. */
const toFactorRange = (threshold: string) => ({
  lowest: Number(threshold),
  highest: Number(threshold),
});

interface V3CollateralExposureProps {
  market: MarketDataType;
  max?: number;
}

/**
 * The assets that back debt on a V3 market, the most supplied first: the V3 counterpart of a V4
 * hub's collateral assets, told the same way. An asset counts while it has a liquidation
 * threshold, whether or not new debt can be taken against it, since what was supplied before it
 * was closed to new borrowing is still behind loans.
 */
export const V3CollateralExposure = ({ market, max }: V3CollateralExposureProps) => {
  const { data, isPending } = usePoolFormattedReserves(market);

  if (isPending) {
    return (
      <Skeleton variant="rectangular" width={64} height={12} sx={{ borderRadius: '0.5rem' }} />
    );
  }

  const reserves = (data ?? [])
    .filter((reserve) => reserve.reserveLiquidationThreshold !== '0')
    .sort((a, b) => Number(b.totalLiquidityUSD) - Number(a.totalLiquidityUSD));

  const total = reserves.reduce((sum, reserve) => sum + Number(reserve.totalLiquidityUSD), 0);

  return reserves.length ? (
    <V4MigrationExposure
      assets={reserves.map((reserve) => ({
        symbol: reserve.symbol,
        name: reserve.name,
        iconSymbol: reserve.iconSymbol,
        share: total > 0 ? Number(reserve.totalLiquidityUSD) / total : 0,
        usd: Number(reserve.totalLiquidityUSD),
        collateralFactorRange: toFactorRange(reserve.formattedReserveLiquidationThreshold),
      }))}
      description={EXPOSURE_CARD.market(market.marketTitle)}
      max={max}
    />
  ) : (
    <NoData color="fg-4" />
  );
};

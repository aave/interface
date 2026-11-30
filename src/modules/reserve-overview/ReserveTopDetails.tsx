import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { ArrowUpRightIcon } from 'src/components/icons/ArrowUpRightIcon';
import { PageHeaderStat } from 'src/components/PageHeader/PageHeaderStat';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Link } from 'src/components/primitives/Link';
import { assetIsBorrowableOnMarket } from 'src/utils/getMaxAmountAvailableToBorrow';

import {
  ComputedReserveData,
  useAppDataContext,
} from '../../hooks/app-data-provider/useAppDataProvider';
import { ReserveHeaderIconButton } from './ReserveHeaderIconButton';
import { ORACLE_CARD_ID } from './ReserveOracleCard';

interface ReserveTopDetailsProps {
  underlyingAsset: string;
  onShowOracle?: () => void;
}

export const ReserveTopDetails = ({ underlyingAsset, onShowOracle }: ReserveTopDetailsProps) => {
  const { reserves, loading } = useAppDataContext();

  const poolReserve = reserves.find(
    (reserve) => reserve.underlyingAsset === underlyingAsset
  ) as ComputedReserveData;

  return (
    <>
      <PageHeaderStat label={<Trans>Reserve size</Trans>} loading={loading} gap="0.75rem">
        <FormattedNumber
          value={Math.max(Number(poolReserve?.totalLiquidityUSD), 0)}
          symbol="USD"
          variant="h2"
        />
      </PageHeaderStat>

      <PageHeaderStat label={<Trans>Available liquidity</Trans>} loading={loading} gap="0.75rem">
        <FormattedNumber
          value={
            poolReserve && assetIsBorrowableOnMarket(poolReserve)
              ? Math.max(Number(poolReserve?.availableLiquidityUSD), 0)
              : 0
          }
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
          <ReserveHeaderIconButton tooltipText="View oracle configuration" size="1.25rem">
            <Link
              href={`#${ORACLE_CARD_ID}`}
              onClick={(event) => {
                event.preventDefault();
                // On mobile the card is hidden under the Your Position tab until Overview shows.
                onShowOracle?.();
                requestAnimationFrame(() =>
                  document.getElementById(ORACLE_CARD_ID)?.scrollIntoView({ behavior: 'smooth' })
                );
              }}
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

import { ProtocolAction } from '@aave/contract-helpers';
import { Trans } from '@lingui/macro';
import { Box, Divider } from '@mui/material';
import { ReactNode } from 'react';
import { mapAaveProtocolIncentives } from 'src/components/incentives/incentives.helper';
import { IncentivesCard } from 'src/components/incentives/IncentivesCard';
import { GhoRateTooltip } from 'src/components/infoTooltips/GhoRateTooltip';
import { tooltipLabelProps } from 'src/components/infoTooltips/tooltipLabelProps';
import { VariableAPYTooltip } from 'src/components/infoTooltips/VariableAPYTooltip';
import { TextWithTooltip } from 'src/components/TextWithTooltip';
import { ReserveWithId } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useCurrentTimestamp } from 'src/hooks/useCurrentTimestamp';
import { useRootStore } from 'src/store/root';
import {
  BorrowCapSummary,
  borrowCapSummaryInput,
  getBorrowCapSummary,
} from 'src/utils/borrowCapSummary';
import { getNextUpdateAt, getStepPercent } from 'src/utils/dynamicBorrowCap';
import { GENERAL } from 'src/utils/events';
import { formatDuration } from 'src/utils/formatDuration';
import { displayGhoForMintableMarket } from 'src/utils/ghoUtilities';

import { BorrowApyGraph } from '../graphs/ApyGraphContainer';
import { ReserveApyRow } from '../ReserveApyRow';
import { ReserveCard } from '../ReserveCard';
import { ReserveCollectorInfo } from '../ReserveCollectorInfo';
import { ReserveConfigSection } from '../ReserveConfigSection';
import { ConfigSort } from '../ReserveConfigSection/components/ConfigTable';
import { useBorrowableConfigRows } from '../ReserveConfigSection/hooks/useBorrowableConfigRows';
import { ReserveStat } from '../ReserveStat';
import { CapTooltipLabel } from '../ReserveStat/components/CapTooltipLabel';
import { ReserveStatAmount } from '../ReserveStat/components/ReserveStatAmount';
import { ReserveStatsRow } from '../ReserveStatsRow';
import { DynamicBorrowCapBanner } from './components/DynamicBorrowCapBanner';

const BORROWABLE_DEFAULT_SORT: ConfigSort = { key: 'supplied', desc: true };

interface ReserveBorrowCardProps {
  reserve: ReserveWithId;
  showStats: boolean;
  showChart: boolean;
  showCollectorInfo: boolean;
}

export const ReserveBorrowCard = ({
  reserve,
  showStats,
  showChart,
  showCollectorInfo,
}: ReserveBorrowCardProps) => {
  const currentMarketData = useRootStore((store) => store.currentMarketData);
  // The hook returns 0 until its first effect runs; fall back to the wall clock.
  const timestamp = useCurrentTimestamp(15);
  const now = timestamp ? timestamp * 1000 : Date.now();
  const borrowableRows = useBorrowableConfigRows(reserve);

  const symbol = reserve.underlyingToken.symbol;
  const isGho = displayGhoForMintableMarket({ symbol, currentMarket: currentMarketData.market });
  const borrowInfo = reserve.borrowInfo;
  const canBeBorrowed = borrowableRows.length > 0;

  const statTooltip = (label: ReactNode, tooltip: string, content: ReactNode) => (
    <TextWithTooltip
      {...tooltipLabelProps}
      text={label}
      event={{
        eventName: GENERAL.TOOL_TIP,
        eventParams: {
          tooltip,
          asset: reserve.underlyingToken.address,
          assetName: reserve.underlyingToken.name,
        },
      }}
    >
      <>{content}</>
    </TextWithTooltip>
  );

  const capTooltip = (label: ReactNode, tooltip: string) => (
    <CapTooltipLabel label={label} tooltip={tooltip} reserve={reserve}>
      <Trans>
        Borrowing of this asset is limited to a certain amount to minimize liquidity pool
        insolvency.
      </Trans>
    </CapTooltipLabel>
  );

  const renderStats = () => {
    if (!borrowInfo) return null;

    const dynamicCap = borrowInfo.dynamicCap ?? null;
    const nextUpdateAt = dynamicCap ? getNextUpdateAt(dynamicCap, now) : null;
    const apyValue = Number(borrowInfo.apy.value);
    const summary = getBorrowCapSummary(borrowCapSummaryInput(borrowInfo));
    const toUsdAmount = (amount: BorrowCapSummary['borrowLimit']) => ({
      usd: amount.multipliedBy(reserve.usdExchangeRate).toFixed(),
      amount: { value: amount.toFixed() },
    });
    const borrowLimit = toUsdAmount(summary.borrowLimit);
    const available = toUsdAmount(summary.availableToBorrow);

    const apyLabel = isGho ? (
      <GhoRateTooltip {...tooltipLabelProps} text={<Trans>APY</Trans>} />
    ) : (
      <VariableAPYTooltip
        {...tooltipLabelProps}
        text={<Trans>APY</Trans>}
        event={{
          eventName: GENERAL.TOOL_TIP,
          eventParams: {
            tooltip: 'APY, variable',
            asset: reserve.underlyingToken.address,
            assetName: reserve.underlyingToken.name,
          },
        }}
      />
    );
    const apyCard = (
      <IncentivesCard
        value={Number.isFinite(apyValue) ? apyValue : '-1'}
        incentives={mapAaveProtocolIncentives(reserve.incentives, 'borrow')}
        address={reserve.vToken.address}
        symbol={symbol}
        variant="h2"
        market={currentMarketData.market}
        protocolAction={ProtocolAction.borrow}
        inlineIncentives
      />
    );

    return (
      <>
        {dynamicCap && (
          <Box sx={{ mt: '1.5rem' }}>
            <DynamicBorrowCapBanner dynamicCap={dynamicCap} symbol={symbol} />
          </Box>
        )}

        <Box sx={{ mt: dynamicCap ? '2.5rem' : '1.5rem' }}>
          <ReserveStatsRow>
            <ReserveStat label={capTooltip(<Trans>Total Borrowed</Trans>, 'Total borrowed')}>
              <ReserveStatAmount
                usd={borrowInfo.total.usd}
                amount={borrowInfo.total.amount.value}
                symbol={symbol}
                cap={borrowLimit}
              />
            </ReserveStat>

            <ReserveStat
              label={statTooltip(
                <Trans>Available to Borrow</Trans>,
                'Available to borrow',
                <Trans>
                  The amount that can be borrowed right now. Limited by the borrow cap and the
                  liquidity supplied to the market.
                </Trans>
              )}
            >
              <ReserveStatAmount
                usd={available.usd}
                amount={available.amount.value}
                symbol={symbol}
              />
            </ReserveStat>

            {dynamicCap && nextUpdateAt !== null && summary.next && (
              <ReserveStat
                label={statTooltip(
                  <Trans>
                    Available to Borrow in{' '}
                    <Box component="span" sx={{ color: 'fg-1', fontWeight: 500 }}>
                      {formatDuration(nextUpdateAt - now)}
                    </Box>
                  </Trans>,
                  'Available to borrow next',
                  <Trans>
                    The amount that will be available to borrow once the dynamic cap next rises. The
                    cap rises by {getStepPercent(dynamicCap)}% of total borrowed, up to the maximum
                    increase or the maximum cap limit, whichever is lower.
                  </Trans>
                )}
              >
                <ReserveStatAmount
                  usd={toUsdAmount(summary.next.availableToBorrow).usd}
                  amount={summary.next.availableToBorrow.toFixed()}
                  symbol={symbol}
                  increase={
                    summary.next.increase.gt(0) ? toUsdAmount(summary.next.increase) : undefined
                  }
                />
              </ReserveStat>
            )}

            {dynamicCap && (
              <ReserveStat label={capTooltip(<Trans>Maximum Cap Limit</Trans>, 'Borrow cap')}>
                <ReserveStatAmount
                  usd={dynamicCap.maxCap.usd}
                  amount={dynamicCap.maxCap.amount.value}
                  symbol={symbol}
                />
              </ReserveStat>
            )}
          </ReserveStatsRow>
        </Box>

        <Divider sx={{ my: '2.5rem' }} />

        {showChart ? (
          <BorrowApyGraph
            chain={currentMarketData.chainId}
            underlyingToken={reserve.underlyingToken.address}
            market={currentMarketData.addresses.LENDING_POOL}
            renderHeader={({ average, timeRange, loading }) => (
              <ReserveApyRow
                apyLabel={apyLabel}
                apy={apyCard}
                average={average}
                timeRange={timeRange}
                loading={loading}
                averageTooltip={
                  <Trans>
                    Average variable borrow APY over the selected time period, matching the chart
                    above.
                  </Trans>
                }
              />
            )}
          />
        ) : (
          <>
            <ReserveApyRow apyLabel={apyLabel} apy={apyCard} />
          </>
        )}

        {showCollectorInfo && (
          <ReserveCollectorInfo
            reserve={reserve}
            variant="row"
            sx={{ mt: '2.5rem', minHeight: '1.25rem' }}
          />
        )}

        <Divider sx={{ mt: '2.5rem' }} />
      </>
    );
  };

  const stats = showStats ? renderStats() : null;

  return (
    <ReserveCard title={<Trans>Borrow</Trans>}>
      {stats}

      <Box sx={{ mt: stats ? '2.5rem' : '1.375rem' }}>
        <ReserveConfigSection
          enabled={canBeBorrowed}
          title={
            canBeBorrowed ? (
              <Trans>{symbol} can be borrowed against supplied collateral</Trans>
            ) : (
              <Trans>{symbol} cannot be borrowed against any collateral</Trans>
            )
          }
          description={
            canBeBorrowed ? (
              <Trans>
                {symbol} can be borrowed against supported collateral assets. Available collateral
                and risk parameters vary by market and E-Mode configuration.
              </Trans>
            ) : (
              <Trans>
                {symbol} is not available to borrow in any market or E-Mode configuration.
              </Trans>
            )
          }
          rows={borrowableRows}
          assetsTitle={<Trans>Collateral</Trans>}
          assetsFilterLabel={<Trans>Collateral</Trans>}
          columnWeights={{ label: 208, value: 94 }}
          sortSource="reserve_overview_borrowable"
          sortStorageKey="reserveOverviewBorrowableTableSort"
          showSupplied
          defaultSort={BORROWABLE_DEFAULT_SORT}
        />
      </Box>
    </ReserveCard>
  );
};

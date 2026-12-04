import { ProtocolAction } from '@aave/contract-helpers';
import { valueToBigNumber } from '@aave/math-utils';
import { Trans } from '@lingui/macro';
import { Alert, AlertTitle, Box, Divider } from '@mui/material';
import { BigNumber } from 'bignumber.js';
import { ReactNode } from 'react';
import { DebtCeilingStatus } from 'src/components/caps/DebtCeilingStatus';
import { mapAaveProtocolIncentives } from 'src/components/incentives/incentives.helper';
import { IncentivesCard } from 'src/components/incentives/IncentivesCard';
import { Link } from 'src/components/primitives/Link';
import { ReserveOverviewBox } from 'src/components/ReserveOverviewBox';
import { ReserveWithId } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useAssetCapsSDK } from 'src/hooks/useAssetCapsSDK';
import { useRootStore } from 'src/store/root';

import { SupplyApyGraph } from '../graphs/ApyGraphContainer';
import { ReserveApyRow } from '../ReserveApyRow';
import { ReserveCard } from '../ReserveCard';
import { ReserveConfigSection } from '../ReserveConfigSection';
import { useCollateralConfigRows } from '../ReserveConfigSection/hooks/useCollateralConfigRows';
import { ReserveStat } from '../ReserveStat';
import { CapTooltipLabel } from '../ReserveStat/components/CapTooltipLabel';
import { ReserveStatAmount } from '../ReserveStat/components/ReserveStatAmount';
import { ReserveStatsRow } from '../ReserveStatsRow';
import { ReserveStatusAlerts } from './components/ReserveStatusAlerts';

interface ReserveSupplyCardProps {
  reserve: ReserveWithId;
  showChart: boolean;
}

export const ReserveSupplyCard = ({ reserve, showChart }: ReserveSupplyCardProps) => {
  const currentMarketData = useRootStore((store) => store.currentMarketData);
  const { debtCeiling } = useAssetCapsSDK();
  const collateralRows = useCollateralConfigRows(reserve);

  const symbol = reserve.underlyingToken.symbol;
  const hasSupplyCap = reserve.supplyInfo.supplyCap.amount.value !== '0';
  const supplyProtocolIncentives = mapAaveProtocolIncentives(reserve.incentives, 'supply');
  const apyValue = Number(reserve.supplyInfo?.apy.value);
  const canBeCollateral = collateralRows.some((row) => row.maxLTV > 0);
  const availableToDeposit = hasSupplyCap
    ? BigNumber.max(
        valueToBigNumber(reserve.supplyInfo.supplyCap.amount.value).minus(
          reserve.supplyInfo.total.value
        ),
        0
      )
    : undefined;

  const capTooltip = (
    label: ReactNode,
    tooltip: string,
    content: ReactNode = (
      <Trans>
        Asset supply is limited to a certain amount to reduce protocol exposure to the asset and to
        help manage risks involved.
      </Trans>
    )
  ) => (
    <CapTooltipLabel label={label} tooltip={tooltip} reserve={reserve}>
      {content}
    </CapTooltipLabel>
  );

  const apyCard = (
    <IncentivesCard
      value={Number.isFinite(apyValue) ? apyValue : '-1'}
      incentives={supplyProtocolIncentives}
      address={reserve.aToken.address}
      symbol={symbol}
      variant="h3"
      market={currentMarketData.market}
      protocolAction={ProtocolAction.supply}
      inlineIncentives
    />
  );

  return (
    <ReserveCard title={<Trans>Supply</Trans>}>
      <ReserveStatusAlerts reserve={reserve} />

      <Box sx={{ mt: '1.375rem' }}>
        <ReserveStatsRow>
          <ReserveStat
            label={
              hasSupplyCap ? (
                capTooltip(<Trans>Total Deposits</Trans>, 'Total Supply')
              ) : (
                <Trans>Total Deposits</Trans>
              )
            }
          >
            <ReserveStatAmount
              usd={reserve.size.usd}
              amount={reserve.supplyInfo.total.value}
              symbol={symbol}
              cap={hasSupplyCap ? reserve.supplyInfo.supplyCap : undefined}
            />
          </ReserveStat>

          {availableToDeposit && (
            <ReserveStat
              label={capTooltip(
                <Trans>Available to Deposit</Trans>,
                'Available to deposit',
                <Trans>
                  The amount that can still be supplied before the supply cap is reached.
                </Trans>
              )}
            >
              <ReserveStatAmount
                usd={availableToDeposit.multipliedBy(reserve.usdExchangeRate).toFixed()}
                amount={availableToDeposit.toFixed()}
                symbol={symbol}
              />
            </ReserveStat>
          )}
        </ReserveStatsRow>
      </Box>

      {showChart ? (
        <SupplyApyGraph
          chain={currentMarketData.chainId}
          underlyingToken={reserve.underlyingToken.address}
          market={currentMarketData.addresses.LENDING_POOL}
          renderFooter={({ average, timeRange, loading }) => (
            <ReserveApyRow
              apyLabel={<Trans>APY</Trans>}
              apy={apyCard}
              average={average}
              timeRange={timeRange}
              loading={loading}
              averageTooltip={
                <Trans>
                  Average supply APY over the selected time period, matching the chart above.
                </Trans>
              }
              sx={{ mt: '1rem' }}
            />
          )}
        />
      ) : (
        <>
          <Divider sx={{ mt: '2rem' }} />
          <ReserveApyRow apyLabel={<Trans>APY</Trans>} apy={apyCard} sx={{ mt: '1.5rem' }} />
        </>
      )}

      <Divider sx={{ mt: '2.5rem' }} />

      <Box sx={{ mt: '2.375rem' }}>
        <ReserveConfigSection
          enabled={canBeCollateral}
          title={
            canBeCollateral ? (
              <Trans>{symbol} can be supplied as collateral</Trans>
            ) : (
              <Trans>{symbol} cannot be supplied as collateral</Trans>
            )
          }
          description={
            canBeCollateral ? (
              <Trans>
                {symbol} can be used as collateral to borrow supported assets. Borrowing power and
                risk parameters vary by market and E-Mode configuration.
              </Trans>
            ) : (
              <Trans>
                {symbol} can be supplied to earn yield but is not eligible as collateral in any
                available market or E-Mode configuration.
              </Trans>
            )
          }
          rows={collateralRows}
          assetsTitle={<Trans>Borrowable Assets</Trans>}
          assetsFilterLabel={<Trans>Borrowable</Trans>}
          columnWeights={{ label: 148, value: 137 }}
          sortSource="reserve_overview_collateral"
          sortStorageKey="reserveOverviewCollateralTableSort"
        >
          {reserve.isolationModeConfig?.canBeCollateral && (
            <Box sx={{ mt: '1.5rem' }}>
              <Alert severity="warning" sx={{ mb: '1rem' }}>
                <AlertTitle>
                  <Trans>Asset can only be used as collateral in isolation mode only.</Trans>
                </AlertTitle>
                In Isolation mode you cannot supply other assets as collateral for borrowing. Assets
                used as collateral in Isolation mode can only be borrowed to a specific debt
                ceiling.{' '}
                <Link href="https://docs.aave.com/faq/aave-v3-features#isolation-mode">
                  Learn more
                </Link>
              </Alert>
              <ReserveOverviewBox fullWidth>
                <DebtCeilingStatus
                  debt={reserve.isolationModeConfig.totalBorrows.usd}
                  ceiling={reserve.isolationModeConfig.debtCeiling.usd}
                  usageData={debtCeiling}
                />
              </ReserveOverviewBox>
            </Box>
          )}
        </ReserveConfigSection>
      </Box>

      {symbol === 'stETH' && (
        <Alert severity="info" sx={{ mt: '1.5rem' }}>
          <AlertTitle>
            <Trans>Staking Rewards</Trans>
          </AlertTitle>
          <Trans>
            stETH supplied as collateral will continue to accrue staking rewards provided by daily
            rebases.
          </Trans>{' '}
          <Link
            href="https://blog.lido.fi/aave-integrates-lidos-steth-as-collateral/"
            underline="always"
          >
            <Trans>Learn more</Trans>
          </Link>
        </Alert>
      )}
    </ReserveCard>
  );
};

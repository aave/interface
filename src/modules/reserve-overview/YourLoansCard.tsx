import { ProtocolAction } from '@aave/contract-helpers';
import { Trans } from '@lingui/macro';
import { Button } from '@mui/material';
import { ReactNode } from 'react';
import { CapType } from 'src/components/caps/helper';
import { IncentivesCard } from 'src/components/incentives/IncentivesCard';
import { AvailableTooltip } from 'src/components/infoTooltips/AvailableTooltip';
import { GhoRateTooltip } from 'src/components/infoTooltips/GhoRateTooltip';
import { VariableAPYTooltip } from 'src/components/infoTooltips/VariableAPYTooltip';
import { useSwapEligibility } from 'src/components/transactions/Swap/hooks/useSwapEligibility';
import { isDebtSwapBlockedByEMode } from 'src/components/transactions/Swap/hooks/useSwappablePositions';
import { SwapClosedTooltip } from 'src/components/transactions/Swap/shared/SwapClosedTooltip';
import { SwapType } from 'src/components/transactions/Swap/types';
import {
  ComputedReserveData,
  useAppDataContext,
} from 'src/hooks/app-data-provider/useAppDataProvider';
import { useModalContext } from 'src/hooks/useModal';
import { useRootStore } from 'src/store/root';
import { GENERAL } from 'src/utils/events';
import { displayGhoForMintableMarket } from 'src/utils/ghoUtilities';
import { isFeatureEnabled } from 'src/utils/marketsAndNetworksConfig';
import { useShallow } from 'zustand/shallow';

import {
  PositionActions,
  PositionAmount,
  PositionBalance,
  PositionRow,
  PositionRows,
  ReservePositionCard,
} from './ReservePositionCard';

interface YourLoansCardProps {
  reserve: ComputedReserveData;
  symbol: string;
  availableToBorrow: string;
  availableToBorrowUsd: string;
  disableBorrow: boolean;
  alerts?: ReactNode;
}

export const YourLoansCard = ({
  reserve,
  symbol,
  availableToBorrow,
  availableToBorrowUsd,
  disableBorrow,
  alerts,
}: YourLoansCardProps) => {
  const { user, reserves } = useAppDataContext();
  const { openBorrow, openRepay, openDebtSwitch } = useModalContext();
  const [trackEvent, currentMarket, currentMarketData] = useRootStore(
    useShallow((store) => [store.trackEvent, store.currentMarket, store.currentMarketData])
  );
  const debtSwap = useSwapEligibility(SwapType.DebtSwap);

  const { underlyingAsset, name, isActive, isPaused, isFrozen } = reserve;
  const position = user?.userReservesData.find((r) => r.underlyingAsset === underlyingAsset);
  const debt = position?.variableBorrows ?? '0';
  const hasDebt = Number(debt) > 0;

  // Same rules as the dashboard's Your Borrows rows.
  const swapBlocked =
    currentMarket === 'proto_mainnet' ||
    currentMarket === 'proto_polygon' ||
    !isActive ||
    isPaused ||
    reserve.symbol === 'stETH' ||
    isDebtSwapBlockedByEMode(user, reserves);
  const swapClosedReason = swapBlocked ? undefined : debtSwap.closedReason(underlyingAsset);

  const tooltipEvent = (tooltip: string) => ({
    eventName: GENERAL.TOOL_TIP,
    eventParams: { tooltip, asset: underlyingAsset, assetName: name },
  });
  const APYTooltip = displayGhoForMintableMarket({ symbol: reserve.symbol, currentMarket })
    ? GhoRateTooltip
    : VariableAPYTooltip;

  return (
    <ReservePositionCard title={<Trans>Your Loans</Trans>}>
      <PositionBalance
        value={debt}
        usdValue={position?.variableBorrowsUSD ?? '0'}
        symbol={symbol}
        iconSymbol={symbol === reserve.symbol ? reserve.iconSymbol : symbol}
      />

      <PositionRows>
        <PositionRow
          label={
            <APYTooltip
              variant="description"
              textColor="fg-3"
              text={<Trans>Borrow APY</Trans>}
              event={tooltipEvent('Borrow APY: your loans')}
            />
          }
        >
          <IncentivesCard
            value={Number(reserve.variableBorrowAPY)}
            incentives={reserve.vIncentivesData}
            address={reserve.variableDebtTokenAddress}
            symbol={reserve.symbol}
            variant="h5"
            align="flex-end"
            market={currentMarket}
            protocolAction={ProtocolAction.borrow}
          />
        </PositionRow>
        <PositionRow
          label={
            <AvailableTooltip
              variant="description"
              textColor="fg-3"
              text={<Trans>Available to Borrow</Trans>}
              capType={CapType.borrowCap}
              event={tooltipEvent('Available to borrow: your info')}
            />
          }
        >
          <PositionAmount
            value={availableToBorrow}
            usdValue={availableToBorrowUsd}
            symbol={symbol}
          />
        </PositionRow>
      </PositionRows>

      <PositionActions
        primary={
          Number(availableToBorrow) > 0 && (
            <Button
              variant="contained"
              size="medium"
              fullWidth
              disabled={disableBorrow}
              onClick={() => openBorrow(underlyingAsset, currentMarket, name, 'reserve', true)}
              data-cy="borrowButton"
            >
              <Trans>Borrow</Trans>
            </Button>
          )
        }
        secondary={
          hasDebt && (
            <>
              <Button
                variant="tertiary"
                size="medium"
                fullWidth
                disabled={!isActive || isPaused}
                onClick={() => openRepay(underlyingAsset, isFrozen, currentMarket, name, 'reserve')}
                data-cy="repayButton"
              >
                <Trans>Repay</Trans>
              </Button>
              {isFeatureEnabled.debtSwitch(currentMarketData) && (
                <SwapClosedTooltip reason={swapClosedReason} symbol={reserve.symbol} fullWidth>
                  <Button
                    variant="tertiary"
                    size="medium"
                    fullWidth
                    disabled={swapBlocked || !!swapClosedReason}
                    onClick={() => {
                      trackEvent(GENERAL.OPEN_MODAL, {
                        modal: 'Debt Switch',
                        market: currentMarket,
                        assetName: name,
                        asset: underlyingAsset,
                        source: 'reserve',
                      });
                      openDebtSwitch(underlyingAsset);
                    }}
                    data-cy="swapDebtButton"
                  >
                    <Trans>Swap Debt</Trans>
                  </Button>
                </SwapClosedTooltip>
              )}
            </>
          )
        }
      />
      {alerts}
    </ReservePositionCard>
  );
};

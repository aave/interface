import { ProtocolAction } from '@aave/contract-helpers';
import { Trans } from '@lingui/macro';
import { Button } from '@mui/material';
import { ReactNode } from 'react';
import { CapType } from 'src/components/caps/helper';
import { IncentivesCard } from 'src/components/incentives/IncentivesCard';
import { AvailableTooltip } from 'src/components/infoTooltips/AvailableTooltip';
import { CollateralSwitchTooltip } from 'src/components/infoTooltips/CollateralSwitchTooltip';
import { TextWithTooltip } from 'src/components/TextWithTooltip';
import { FunSupplyButton } from 'src/components/transactions/FunCheckout/FunSupplyButton';
import { useSwapEligibility } from 'src/components/transactions/Swap/hooks/useSwapEligibility';
import { SwapClosedTooltip } from 'src/components/transactions/Swap/shared/SwapClosedTooltip';
import { SwapType } from 'src/components/transactions/Swap/types';
import {
  ComputedReserveData,
  useAppDataContext,
} from 'src/hooks/app-data-provider/useAppDataProvider';
import { useAssetCaps } from 'src/hooks/useAssetCaps';
import { useModalContext } from 'src/hooks/useModal';
import { ListItemUsedAsCollateral } from 'src/modules/dashboard/lists/ListItemUsedAsCollateral';
import { useRootStore } from 'src/store/root';
import { canBeEnabledAsCollateral } from 'src/utils/canBeEnabledAsCollateral';
import { GENERAL } from 'src/utils/events';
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

interface YourSuppliesCardProps {
  reserve: ComputedReserveData;
  /** The asset's own symbol, or the native one when the ETH/WETH selector picks it. */
  symbol: string;
  /** What the supply modal opens on: the native token's mock address when it is picked. */
  supplyUnderlyingAsset: string;
  availableToSupply: string;
  availableToSupplyUsd: string;
  walletBalance: string;
  disableSupply: boolean;
  /** Replaces the Supply button on a frozen or paused reserve. */
  warning?: ReactNode;
  assetSelector?: ReactNode;
  alerts?: ReactNode;
}

export const YourSuppliesCard = ({
  reserve,
  symbol,
  supplyUnderlyingAsset,
  availableToSupply,
  availableToSupplyUsd,
  walletBalance,
  disableSupply,
  warning,
  assetSelector,
  alerts,
}: YourSuppliesCardProps) => {
  const { user } = useAppDataContext();
  const { openWithdraw, openCollateralSwap, openCollateralChange } = useModalContext();
  const { debtCeiling } = useAssetCaps();
  const [trackEvent, currentMarket, currentMarketData] = useRootStore(
    useShallow((store) => [store.trackEvent, store.currentMarket, store.currentMarketData])
  );
  const collateralSwap = useSwapEligibility(SwapType.CollateralSwap);

  const { underlyingAsset, name, isActive, isPaused } = reserve;
  const position = user?.userReservesData.find((r) => r.underlyingAsset === underlyingAsset);
  const balance = position?.underlyingBalance ?? '0';
  const hasSupply = Number(balance) > 0;

  const usedAsCollateral = hasSupply && !!position?.usageAsCollateralEnabledOnUser;
  const canBeCollateral = hasSupply && canBeEnabledAsCollateral(reserve, user, debtCeiling.isMaxed);

  // Same rules as the dashboard's Your Supplies rows.
  const swapBlocked = !isActive || isPaused || reserve.symbol === 'stETH';
  const swapClosedReason = swapBlocked ? undefined : collateralSwap.closedReason(underlyingAsset);

  const tooltipEvent = (tooltip: string) => ({
    eventName: GENERAL.TOOL_TIP,
    eventParams: { tooltip, asset: underlyingAsset, assetName: name },
  });

  return (
    <ReservePositionCard title={<Trans>Your Supplies</Trans>}>
      <PositionBalance
        value={balance}
        usdValue={position?.underlyingBalanceUSD ?? '0'}
        symbol={symbol}
        iconSymbol={symbol === reserve.symbol ? reserve.iconSymbol : symbol}
      />
      {assetSelector}

      {/* The design also has an Earnings row. It waits on the backend: V3 has no figure for it. */}
      <PositionRows>
        <PositionRow
          label={
            <TextWithTooltip
              variant="description"
              textColor="fg-3"
              text={<Trans>Your APY</Trans>}
              event={tooltipEvent('Your APY: your supplies')}
            >
              <Trans>
                The yearly rate your supply earns right now, including incentives. It changes with
                market conditions.
              </Trans>
            </TextWithTooltip>
          }
        >
          <IncentivesCard
            value={Number(reserve.supplyAPY)}
            incentives={reserve.aIncentivesData}
            address={reserve.aTokenAddress}
            symbol={reserve.symbol}
            variant="h5"
            align="flex-end"
            market={currentMarket}
            protocolAction={ProtocolAction.supply}
          />
        </PositionRow>
        <PositionRow
          label={
            <AvailableTooltip
              variant="description"
              textColor="fg-3"
              text={<Trans>Available to Supply</Trans>}
              capType={CapType.supplyCap}
              event={tooltipEvent('Available to supply: your info')}
            />
          }
        >
          <PositionAmount
            value={availableToSupply}
            usdValue={availableToSupplyUsd}
            symbol={symbol}
          />
        </PositionRow>
        <PositionRow
          label={
            <CollateralSwitchTooltip
              variant="description"
              textColor="fg-3"
              text={<Trans>Enabled as Collateral</Trans>}
              event={tooltipEvent('Collateral Switch')}
            />
          }
        >
          <ListItemUsedAsCollateral
            disabled={isPaused}
            isIsolated={hasSupply && reserve.isIsolated}
            usageAsCollateralEnabledOnUser={usedAsCollateral}
            canBeEnabledAsCollateral={canBeCollateral}
            onToggleSwitch={() =>
              openCollateralChange(
                underlyingAsset,
                currentMarket,
                name,
                'reserve',
                usedAsCollateral
              )
            }
          />
        </PositionRow>
      </PositionRows>

      <PositionActions
        primary={
          warning ?? (
            <FunSupplyButton
              disabled={disableSupply}
              fullWidth
              variant="contained"
              size="medium"
              data-cy="supplyButton"
              underlyingAsset={supplyUnderlyingAsset}
              name={name}
              symbol={symbol}
              iconSymbol={reserve.iconSymbol}
              supplyAPY={reserve.supplyAPY}
              // The user's own switch when they hold a position, else what a first supply gets.
              collateralEnabled={
                position?.usageAsCollateralEnabledOnUser ?? reserve.usageAsCollateralEnabled
              }
              walletBalance={walletBalance}
              funnel="reserve"
              isReserve
            />
          )
        }
        secondary={
          hasSupply && (
            <>
              <Button
                variant="tertiary"
                size="medium"
                fullWidth
                disabled={!isActive || isPaused}
                onClick={() => openWithdraw(underlyingAsset, currentMarket, name, 'reserve')}
                data-cy="withdrawButton"
              >
                <Trans>Withdraw</Trans>
              </Button>
              {isFeatureEnabled.liquiditySwap(currentMarketData) && (
                <SwapClosedTooltip reason={swapClosedReason} symbol={reserve.symbol} fullWidth>
                  <Button
                    variant="tertiary"
                    size="medium"
                    fullWidth
                    disabled={swapBlocked || !!swapClosedReason}
                    onClick={() => {
                      trackEvent(GENERAL.OPEN_MODAL, {
                        modal: 'Swap Collateral',
                        market: currentMarket,
                        assetName: name,
                        asset: underlyingAsset,
                        source: 'reserve',
                      });
                      openCollateralSwap(underlyingAsset);
                    }}
                    data-cy="swapSupplyButton"
                  >
                    <Trans>Swap Supply</Trans>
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

import { ArrowCircleDownIcon, TrendingUpIcon } from '@heroicons/react/outline';
import { Trans } from '@lingui/macro';
import { Button, SvgIcon } from '@mui/material';
import { SwapIcon } from 'src/components/icons/SwapIcon';
import { isChainIdSupportedByCoWProtocol } from 'src/components/transactions/Swap/constants/cow.constants';
import { useSwapEligibility } from 'src/components/transactions/Swap/hooks/useSwapEligibility';
import { SwapType } from 'src/components/transactions/Swap/types';
import { useModalContext } from 'src/hooks/useModal';
import { useRootStore } from 'src/store/root';
import { DashboardReserve } from 'src/utils/dashboardSortUtils';
import { GENERAL } from 'src/utils/events';
import { isFeatureEnabled } from 'src/utils/marketsAndNetworksConfig';
import { useShallow } from 'zustand/shallow';

import { ExtraAction, ListItemExtraActions } from '../ListItemExtraActions';

type SuppliedPositionActionsProps = Pick<
  DashboardReserve,
  'reserve' | 'underlyingAsset' | 'usageAsCollateralEnabledOnUser'
> & { mobile?: boolean };

/** Supply as the main action of a supplied position, everything else in the "…" menu. */
export const SuppliedPositionActions = ({
  reserve,
  underlyingAsset,
  usageAsCollateralEnabledOnUser,
  mobile,
}: SuppliedPositionActionsProps) => {
  const { openSupply, openWithdraw, openCollateralSwap, openLeverage } = useModalContext();
  const [trackEvent, currentMarketData, currentMarket] = useRootStore(
    useShallow((store) => [store.trackEvent, store.currentMarketData, store.currentMarket])
  );
  const collateralSwap = useSwapEligibility(SwapType.CollateralSwap);
  const leverage = useSwapEligibility(SwapType.Leverage);

  const { isActive, isFrozen, isPaused } = reserve;
  const swapBlocked = !isActive || isPaused || reserve.symbol == 'stETH';
  const swapClosedReason = swapBlocked ? undefined : collateralSwap.closedReason(underlyingAsset);
  const leverageClosedReason = swapBlocked ? undefined : leverage.closedReason(underlyingAsset);

  const showSwap = !!isFeatureEnabled.liquiditySwap(currentMarketData);
  // The backend only leverages a position that already counts as collateral, and only through CoW.
  const showLeverage =
    showSwap &&
    usageAsCollateralEnabledOnUser &&
    isChainIdSupportedByCoWProtocol(currentMarketData.chainId);

  const trackOpenModal = (modal: string) =>
    trackEvent(GENERAL.OPEN_MODAL, {
      modal,
      market: currentMarket,
      assetName: reserve.name,
      asset: underlyingAsset,
    });

  const actions: ExtraAction[] = [
    {
      label: <Trans>Withdraw</Trans>,
      icon: (
        <SvgIcon fontSize="small">
          <ArrowCircleDownIcon />
        </SvgIcon>
      ),
      disabled: !isActive || isPaused,
      onClick: () => openWithdraw(underlyingAsset, currentMarket, reserve.name, 'dashboard'),
      'data-cy': 'withdrawButton',
    },
  ];
  if (showSwap) {
    actions.push({
      label: <Trans>Swap supply</Trans>,
      icon: <SwapIcon fontSize="small" />,
      disabled: swapBlocked || !!swapClosedReason,
      closedReason: swapClosedReason,
      onClick: () => {
        trackOpenModal('Swap Collateral');
        openCollateralSwap(underlyingAsset);
      },
      'data-cy': 'swapButton',
    });
  }
  if (showLeverage) {
    actions.push({
      label: <Trans>Leverage</Trans>,
      icon: (
        <SvgIcon fontSize="small">
          <TrendingUpIcon />
        </SvgIcon>
      ),
      disabled: swapBlocked || !!leverageClosedReason,
      closedReason: leverageClosedReason,
      onClick: () => {
        trackOpenModal('Leverage');
        openLeverage(underlyingAsset);
      },
      'data-cy': 'leverageButton',
    });
  }

  return (
    <>
      <Button
        size={mobile ? undefined : 'small'}
        fullWidth={mobile}
        disabled={!isActive || isFrozen || isPaused}
        variant="contained"
        onClick={() => openSupply(underlyingAsset, currentMarket, reserve.name, 'dashboard')}
      >
        <Trans>Supply</Trans>
      </Button>
      <ListItemExtraActions
        id={`supplied-${underlyingAsset}`}
        symbol={reserve.symbol}
        actions={actions}
        size={mobile ? 'medium' : 'small'}
        data-cy="suppliedExtraActionsButton"
      />
    </>
  );
};

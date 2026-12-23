import { Trans } from '@lingui/macro';
import { Button } from '@mui/material';
import { useSwappablePositions } from 'src/components/transactions/Swap/hooks/useSwappablePositions';
import { SwapType } from 'src/components/transactions/Swap/types';
import { useModalContext } from 'src/hooks/useModal';
import { useRootStore } from 'src/store/root';
import { GENERAL } from 'src/utils/events';
import { useShallow } from 'zustand/shallow';

interface DashboardSwapButtonProps {
  swapType: SwapType.CollateralSwap | SwapType.DebtSwap;
}

/**
 * Opens the supply or debt swap without a preselected position, so the user picks it there.
 * Hidden on markets without the swap, disabled when no position can be swapped.
 */
export const DashboardSwapButton = ({ swapType }: DashboardSwapButtonProps) => {
  const { openCollateralSwap, openDebtSwitch } = useModalContext();
  const [trackEvent, currentMarket] = useRootStore(
    useShallow((store) => [store.trackEvent, store.currentMarket])
  );
  const { marketSupported, eligible } = useSwappablePositions(swapType);
  const isDebt = swapType === SwapType.DebtSwap;

  if (!marketSupported) return null;

  return (
    <Button
      variant="tertiary"
      size="medium"
      disabled={!eligible.length}
      onClick={() => {
        trackEvent(GENERAL.OPEN_MODAL, {
          modal: isDebt ? 'Debt Switch' : 'Swap Collateral',
          market: currentMarket,
          source: 'dashboard-header',
        });
        if (isDebt) openDebtSwitch();
        else openCollateralSwap();
      }}
      data-cy={isDebt ? 'dashboardSwapDebtButton' : 'dashboardSwapSupplyButton'}
    >
      {isDebt ? <Trans>Swap Debt</Trans> : <Trans>Swap Supply</Trans>}
    </Button>
  );
};

import { ChevronDoubleUpIcon } from '@heroicons/react/outline';
import { Trans } from '@lingui/macro';
import { Button, SvgIcon } from '@mui/material';
import { useLeverageCollaterals } from 'src/components/transactions/Swap/hooks/useLeverageCollaterals';
import { useModalContext } from 'src/hooks/useModal';
import { useRootStore } from 'src/store/root';
import { GENERAL } from 'src/utils/events';
import { useShallow } from 'zustand/shallow';

/**
 * Opens the leverage modal without a preselected asset, so the user picks the collateral there.
 * Shown only when at least one supplied collateral can be leveraged in this market.
 */
export const DashboardLeverageButton = () => {
  const { openLeverage } = useModalContext();
  const [trackEvent, currentMarket] = useRootStore(
    useShallow((store) => [store.trackEvent, store.currentMarket])
  );
  const { eligible } = useLeverageCollaterals();

  if (!eligible.length) return null;

  return (
    <Button
      variant="outlined"
      size="medium"
      startIcon={
        <SvgIcon sx={{ fontSize: 16 }}>
          <ChevronDoubleUpIcon />
        </SvgIcon>
      }
      onClick={() => {
        trackEvent(GENERAL.OPEN_MODAL, {
          modal: 'Leverage',
          market: currentMarket,
          source: 'dashboard-cta',
        });
        openLeverage();
      }}
      data-cy="dashboardLeverageButton"
    >
      <Trans>Leverage</Trans>
    </Button>
  );
};

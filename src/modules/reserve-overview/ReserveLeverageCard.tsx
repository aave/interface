import { Trans } from '@lingui/macro';
import { Box, Button, Divider, Paper, Typography } from '@mui/material';
import { LeverageIcon } from 'src/components/icons/LeverageIcon';
import { useLeverageCollaterals } from 'src/components/transactions/Swap/hooks/useLeverageCollaterals';
import { SwapClosedTooltip } from 'src/components/transactions/Swap/shared/SwapClosedTooltip';
import { ComputedReserveData } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useModalContext } from 'src/hooks/useModal';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';
import { GENERAL } from 'src/utils/events';
import { figVars } from 'src/utils/figmaColors';
import { useShallow } from 'zustand/shallow';

/**
 * The asset page's invitation to leverage, shown under the position cards when the wallet supplies
 * this asset as collateral in a market where leverage runs.
 */
export const ReserveLeverageCard = ({ reserve }: { reserve: ComputedReserveData }) => {
  const { currentAccount } = useWeb3Context();
  const { openLeverage } = useModalContext();
  const [trackEvent, currentMarket] = useRootStore(
    useShallow((store) => [store.trackEvent, store.currentMarket])
  );
  const { findCollateral, closedReason, canLeverage } = useLeverageCollaterals();

  if (!currentAccount || !findCollateral(reserve.underlyingAsset)) return null;

  const reason = closedReason(reserve.underlyingAsset);

  return (
    <Paper
      variant="card"
      sx={{
        position: 'relative',
        mt: '2rem',
        p: { xs: '1rem', xsm: '1.25rem' },
        boxShadow: `0px 2px 24px 0px ${figVars['migration-banner-shadow']}, 0px 0px 0px 1px ${figVars['shadow-stroke-1']}`,
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          top: '-0.5rem',
          right: { xs: '-0.25rem', xsm: '-0.5rem' },
          px: '0.5rem',
          py: '0.3125rem',
          borderRadius: '30px',
          background: `linear-gradient(to left, ${figVars['purple-1']}, ${figVars['purple-2']})`,
          color: 'common.white',
          fontSize: '0.75rem',
          fontWeight: 600,
          lineHeight: '0.875rem',
        }}
      >
        <Trans>NEW</Trans>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
        <Box
          sx={{
            flexShrink: 0,
            width: '2.75rem',
            height: '2.75rem',
            borderRadius: '0.825rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: `color-mix(in srgb, ${figVars['purple-1']} 8%, transparent)`,
          }}
        >
          <LeverageIcon sx={{ fontSize: 24 }} />
        </Box>
        <Box>
          <Typography variant="h4" component="h3" color="fg-1">
            <Trans>Leverage your collateral exposure</Trans>
          </Typography>
          <Typography variant="description" component="p" color="fg-3" sx={{ mt: '0.5rem' }}>
            <Trans>
              Use your existing supplied collateral to increase or decrease your exposure in a
              single transaction.
            </Trans>
          </Typography>
        </Box>
      </Box>

      <Divider sx={{ my: '1.25rem' }} />

      <SwapClosedTooltip reason={reason} symbol={reserve.symbol} fullWidth>
        <Button
          fullWidth
          variant="tertiary"
          size="medium"
          disabled={!canLeverage(reserve.underlyingAsset)}
          onClick={() => {
            trackEvent(GENERAL.OPEN_MODAL, {
              modal: 'Leverage',
              market: currentMarket,
              assetName: reserve.name,
              asset: reserve.underlyingAsset,
              source: 'reserve-cta',
            });
            openLeverage(reserve.underlyingAsset);
          }}
          data-cy="reserveLeverageButton"
        >
          <Trans>Leverage</Trans>
        </Button>
      </SwapClosedTooltip>
    </Paper>
  );
};

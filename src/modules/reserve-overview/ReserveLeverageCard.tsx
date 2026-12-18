import { ChevronDoubleUpIcon } from '@heroicons/react/outline';
import { Trans } from '@lingui/macro';
import { Box, Button, Paper, SvgIcon, Typography } from '@mui/material';
import { useLeverageCollaterals } from 'src/components/transactions/Swap/hooks/useLeverageCollaterals';
import { SwapClosedTooltip } from 'src/components/transactions/Swap/shared/SwapClosedTooltip';
import { ComputedReserveData } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useModalContext } from 'src/hooks/useModal';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';
import { cardPaddingSx } from 'src/utils/cardStyles';
import { GENERAL } from 'src/utils/events';
import { useShallow } from 'zustand/shallow';

/**
 * The asset page's invitation to leverage, shown under "Your Position" when the wallet supplies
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
    <Paper variant="card" sx={{ ...cardPaddingSx, position: 'relative', mt: '2rem' }}>
      <Box
        sx={{
          position: 'absolute',
          top: '-0.5rem',
          right: { xs: '-0.25rem', xsm: '-0.5rem' },
          px: '0.5rem',
          py: '0.125rem',
          borderRadius: '999px',
          bgcolor: 'purple-1',
          color: 'common.white',
          fontSize: '0.625rem',
          fontWeight: 600,
          lineHeight: '1rem',
          letterSpacing: '0.02em',
        }}
      >
        <Trans>NEW</Trans>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
        <Box
          sx={{
            flexShrink: 0,
            width: '2rem',
            height: '2rem',
            borderRadius: '0.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'purple-3',
            color: 'purple-1',
          }}
        >
          <SvgIcon sx={{ fontSize: 16 }}>
            <ChevronDoubleUpIcon />
          </SvgIcon>
        </Box>
        <Box>
          <Typography variant="subheader1" component="h3" color="fg-1">
            <Trans>Leverage your collateral exposure</Trans>
          </Typography>
          <Typography variant="caption" component="p" color="fg-2" sx={{ mt: '0.25rem' }}>
            <Trans>
              Use your existing supplied collateral to increase or decrease your exposure in a
              single transaction.
            </Trans>
          </Typography>
        </Box>
      </Box>

      <Box sx={{ mt: '1.25rem' }}>
        <SwapClosedTooltip reason={reason} symbol={reserve.symbol} fullWidth>
          <Button
            fullWidth
            variant="outlined"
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
      </Box>
    </Paper>
  );
};

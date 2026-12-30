import { Trans } from '@lingui/macro';
import { Box, Button, Divider, keyframes, Paper, Typography } from '@mui/material';
import { LeverageIcon } from 'src/components/icons/LeverageIcon';
import { useLeverageCollaterals } from 'src/components/transactions/Swap/hooks/useLeverageCollaterals';
import { SwapClosedReason } from 'src/components/transactions/Swap/hooks/useSwapEligibility';
import { SwapClosedTooltip } from 'src/components/transactions/Swap/shared/SwapClosedTooltip';
import { ComputedReserveData } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useModalContext } from 'src/hooks/useModal';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';
import { cardHeaderTitleSx } from 'src/utils/cardStyles';
import { GENERAL } from 'src/utils/events';
import { figVars } from 'src/utils/figmaColors';
import { useShallow } from 'zustand/shallow';

const DESCRIPTION_SX = { mt: '0.5rem', lineHeight: '1.1875rem' } as const;

const SLIDE_REM = 8.5;

const slide = keyframes`
  from { transform: translateX(-${SLIDE_REM}rem); }
  to { transform: translateX(0); }
`;

const alongDiagonal = (share: number) => `${(SLIDE_REM * Math.SQRT1_2 * share).toFixed(4)}rem`;

const NEW_TAG_SX = {
  position: 'absolute',
  top: '-0.5rem',
  right: { xs: '-0.25rem', xsm: '-0.5rem' },
  isolation: 'isolate',
  overflow: 'hidden',
  px: '0.5rem',
  py: '0.34375rem',
  borderRadius: '30px',
  boxShadow: `0 2px 24px 0 ${figVars['migration-banner-shadow']}`,
  color: 'common.white',
  fontSize: '0.75rem',
  fontWeight: 600,
  lineHeight: '0.8125rem',
  textShadow: `0 0 0.35rem color-mix(in srgb, ${figVars['purple-1']} 85%, black), 0 0 1rem ${figVars['purple-1']}`,
  '&::before': {
    content: '""',
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    zIndex: -1,
    width: `calc(100% + ${SLIDE_REM}rem)`,
    background: `repeating-linear-gradient(45deg, ${figVars['purple-2']}, ${
      figVars['purple-1']
    } ${alongDiagonal(0.5)}, ${figVars['purple-2']} ${alongDiagonal(1)})`,
    animation: `${slide} 6s linear infinite`,
  },
  '&::after': {
    content: '""',
    position: 'absolute',
    inset: 0,
    borderRadius: 'inherit',
    boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.05)',
  },
} as const;

interface LeverageCardProps {
  symbol: string;
  reason?: SwapClosedReason;
  disabled?: boolean;
  onLeverage: () => void;
}

export const LeverageCard = ({ symbol, reason, disabled, onLeverage }: LeverageCardProps) => (
  <Paper
    variant="card"
    sx={{
      position: 'relative',
      mt: '2rem',
      p: { xs: '1rem', xsm: '1.25rem' },
      borderRadius: '0.5rem',
      boxShadow: `0px 2px 24px 0px ${figVars['migration-banner-shadow']}, 0px 0px 0px 1px ${figVars['migration-banner-ring']}`,
    }}
  >
    <Box data-mui-color-scheme="light" sx={NEW_TAG_SX}>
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
        <Typography variant="inherit" component="h3" sx={cardHeaderTitleSx}>
          <Trans>Leverage your collateral exposure</Trans>
        </Typography>
        <Typography variant="base" component="p" color="fg-3" sx={DESCRIPTION_SX}>
          <Trans>
            Use your existing supplied collateral to increase or decrease your exposure in a single
            transaction.
          </Trans>
        </Typography>
      </Box>
    </Box>

    <Divider sx={{ mt: '1.1875rem', mb: '1.25rem' }} />

    <SwapClosedTooltip reason={reason} symbol={symbol} fullWidth>
      <Button
        fullWidth
        variant="tertiary"
        size="medium"
        disabled={disabled}
        onClick={onLeverage}
        data-cy="reserveLeverageButton"
      >
        <Trans>Leverage</Trans>
      </Button>
    </SwapClosedTooltip>
  </Paper>
);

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

  return (
    <LeverageCard
      symbol={reserve.symbol}
      reason={closedReason(reserve.underlyingAsset)}
      disabled={!canLeverage(reserve.underlyingAsset)}
      onLeverage={() => {
        trackEvent(GENERAL.OPEN_MODAL, {
          modal: 'Leverage',
          market: currentMarket,
          assetName: reserve.name,
          asset: reserve.underlyingAsset,
          source: 'reserve-cta',
        });
        openLeverage(reserve.underlyingAsset);
      }}
    />
  );
};

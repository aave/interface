import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { ReactElement } from 'react';
import { DarkTooltip } from 'src/components/infoTooltips/DarkTooltip';

import { SwapClosedReason } from '../hooks/useSwapEligibility';

const ReasonText = ({ reason, symbol }: { reason: SwapClosedReason; symbol: string }) => {
  switch (reason) {
    case SwapClosedReason.AssetOff:
      return <Trans>Swaps are not available for {symbol} on this market.</Trans>;
    case SwapClosedReason.ZeroLtvHold:
      return (
        <Trans>
          You have assets with zero LTV that are blocking this operation. Please withdraw them or
          disable them as collateral first.
        </Trans>
      );
    case SwapClosedReason.NoBorrowingPower:
      return (
        <Trans>
          Insufficient collateral to cover new borrow position. Wallet must have borrowing power
          remaining to perform debt switch.
        </Trans>
      );
    case SwapClosedReason.NoLeverageRoom:
      return (
        <Trans>This position has no borrowing power left, so it cannot take more leverage.</Trans>
      );
    case SwapClosedReason.NothingToSwap:
      return <Trans>No asset can be swapped with this position right now.</Trans>;
  }
};

/** Explains on hover why a disabled swap action can't start. */
export const SwapClosedTooltip = ({
  reason,
  symbol,
  fullWidth,
  children,
}: {
  reason: SwapClosedReason | undefined;
  symbol: string;
  fullWidth?: boolean;
  children: ReactElement;
}) => {
  if (!reason) return children;
  return (
    <Box sx={fullWidth ? { width: '100%' } : undefined}>
      <DarkTooltip wrap enterTouchDelay={0} title={<ReasonText reason={reason} symbol={symbol} />}>
        {/* A disabled button fires no pointer events, so the tooltip listens on its wrapper. */}
        <Box component="span" sx={{ display: fullWidth ? 'block' : 'inline-block' }}>
          {children}
        </Box>
      </DarkTooltip>
    </Box>
  );
};

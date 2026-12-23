import { Trans } from '@lingui/macro';
import { Alert } from '@mui/material';
import { Dispatch } from 'react';

import { SwapParams, SwapState, SwapType } from '../../types';

export function LiquidationCriticalWarning({
  state,
}: {
  params: SwapParams;
  state: SwapState;
  setState: Dispatch<Partial<SwapState>>;
}) {
  const isLeverage = state.swapType === SwapType.Leverage;
  const visible = state.isLiquidatable && !(isLeverage && state.hfPreviewLoading);

  // TODO: move to be an error not a warning and remove isLiquidatable from state.
  return (
    <Alert
      severity="error"
      data-size="small"
      sx={{
        width: '100%',
        display: visible ? 'flex' : 'none',
        mt: 2,
        mb: 2,
      }}
    >
      {isLeverage ? (
        <Trans>
          Your health factor after this leverage will be critically low and may result in
          liquidation. Please choose a different asset or reduce the leverage to stay safe.
        </Trans>
      ) : (
        <Trans>
          Your health factor after this swap will be critically low and may result in liquidation.
          Please choose a different asset or reduce the swap amount to stay safe.
        </Trans>
      )}
    </Alert>
  );
}

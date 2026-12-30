import { valueToBigNumber } from '@aave/math-utils';
import { Trans } from '@lingui/macro';
import { Alert, AlertTitle, Box, Checkbox } from '@mui/material';
import { BigNumber } from 'bignumber.js';
import { Dispatch, useEffect, useState } from 'react';
import { useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';

import { ActionsBlockedReason, SwapParams, SwapState, SwapType } from '../../types';
import { shouldRequireConfirmationHFlow, shouldWarnLeverageHF } from '../helpers';

export function LowHealthFactorWarning({
  state,
  setState,
}: {
  params: SwapParams;
  state: SwapState;
  setState: Dispatch<Partial<SwapState>>;
}) {
  const { user } = useAppDataContext();
  const [lowHFConfirmed, setLowHFConfirmed] = useState<boolean>(false);
  const requireConfirmationHFlow = state.isHFLow
    ? shouldRequireConfirmationHFlow(Number(state.hfAfterSwap))
    : false;
  const isLeverage = state.swapType === SwapType.Leverage;
  const warnsLeverage =
    isLeverage && shouldWarnLeverageHF(Number(state.hfAfterSwap), user?.userEmodeCategoryId ?? 0);

  useEffect(() => {
    if (requireConfirmationHFlow && !lowHFConfirmed) {
      setState({
        actionsBlocked: {
          [ActionsBlockedReason.LOW_HEALTH_FACTOR]: true,
        },
      });
    } else {
      setState({
        actionsBlocked: {
          [ActionsBlockedReason.LOW_HEALTH_FACTOR]: undefined,
        },
      });
    }
  }, [requireConfirmationHFlow, lowHFConfirmed, state.quoteLastUpdatedAt]);

  if (state.isLiquidatable || !(requireConfirmationHFlow || warnsLeverage)) return null;

  // Rounded down like the health factor row, so both show the same number.
  const healthFactor = valueToBigNumber(state.hfAfterSwap).toFixed(2, BigNumber.ROUND_DOWN);

  return (
    <Alert severity="warning" data-size="small" sx={{ width: '100%', mt: 2, mb: 2 }}>
      {isLeverage ? (
        <>
          <AlertTitle>
            <Trans>Low health factor</Trans>
          </AlertTitle>
          <Trans>
            Your health factor will drop to {healthFactor}. This is critically low and puts your
            position at risk of liquidation.
          </Trans>
        </>
      ) : (
        <Trans>
          Low health factor after swap. Your position will carry a higher risk of liquidation.
        </Trans>
      )}
      {requireConfirmationHFlow && !state.actionsBlocked[ActionsBlockedReason.IS_LIQUIDATABLE] && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            mt: '0.13rem',
          }}
        >
          <Trans>I understand the liquidation risk and want to proceed</Trans>
          <Checkbox
            checked={lowHFConfirmed}
            onChange={() => {
              setLowHFConfirmed(!lowHFConfirmed);
            }}
            size="small"
            sx={{ p: 0, ml: 2 }}
            data-cy={'low-hf-checkbox'}
          />
        </Box>
      )}
    </Alert>
  );
}

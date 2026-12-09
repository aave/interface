import { valueToBigNumber } from '@aave/math-utils';
import { SxProps } from '@mui/material';
import React, { Dispatch, useEffect } from 'react';

import { ActionsBlockedReason, SwapError, SwapState, SwapType } from '../../types';
import { BalanceLowerThanInput } from './BalanceLowerThanInput';

export const hasInsufficientBalance = (state: SwapState) => {
  // A leverage pays with a flash loan of the debt it draws; the backend sizes it to the position.
  if (state.swapType === SwapType.Leverage) return false;
  // A debt swap repays the input debt. Its buy leg adds an interest buffer past that debt, so the
  // check uses the amount chosen to repay.
  if (state.swapType === SwapType.DebtSwap) {
    return valueToBigNumber(state.inputAmount || 0).isGreaterThan(
      valueToBigNumber(state.sourceToken?.balance || 0)
    );
  }
  // Otherwise the sell side pays; inverted flows (e.g., RepayWithCollateral) sell the destination token.
  return valueToBigNumber(state.sellAmountFormatted || 0).isGreaterThan(
    valueToBigNumber(state.sellAmountToken?.balance || 0)
  );
};

export const InsufficientBalanceGuard = ({
  state,
  setState,
  sx,
  isSwapFlowSelected,
}: {
  state: SwapState;
  setState: Dispatch<Partial<SwapState>>;
  sx?: SxProps;
  isSwapFlowSelected: boolean;
}) => {
  useEffect(() => {
    const insufficient = hasInsufficientBalance(state);

    if (insufficient) {
      const isAlreadyBalanceError =
        state.error?.rawError instanceof Error &&
        state.error.rawError.message === 'BalanceLowerThanInput';

      if (!isAlreadyBalanceError) {
        const balanceError: SwapError = {
          rawError: new Error('BalanceLowerThanInput'),
          message: 'Your balance is lower than the selected amount.',
          actionBlocked: true,
        };
        setState({
          error: balanceError,
          actionsBlocked: {
            [ActionsBlockedReason.INSUFFICIENT_BALANCE]: true,
          },
        });
      }
    } else {
      // Clear error and actionsBlocked if balance is sufficient
      // Check both error and actionsBlocked to handle cases where error was cleared elsewhere
      const isBalanceError =
        state.error?.rawError instanceof Error &&
        state.error.rawError.message === 'BalanceLowerThanInput';
      const isBalanceBlocked = state.actionsBlocked?.[ActionsBlockedReason.INSUFFICIENT_BALANCE];

      if (isBalanceError || isBalanceBlocked) {
        setState({
          ...(isBalanceError ? { error: undefined } : {}),
          actionsBlocked: {
            [ActionsBlockedReason.INSUFFICIENT_BALANCE]: undefined,
          },
        });
      }
    }
  }, [
    state.inputAmount,
    state.outputAmount,
    state.debouncedInputAmount,
    state.debouncedOutputAmount,
    state.sourceToken.balance,
    state.destinationToken.balance,
    state.sellAmountFormatted,
    state.buyAmountFormatted,
    state.sellAmountToken,
    state.buyAmountToken,
    state.isInvertedSwap,
    state.side,
    state.swapType,
    state.error,
    state.actionsBlocked,
  ]);

  if (hasInsufficientBalance(state)) {
    return (
      <BalanceLowerThanInput
        sx={{ mb: !isSwapFlowSelected ? 0 : 4, ...sx }}
        swapType={state.swapType}
      />
    );
  }

  return null;
};

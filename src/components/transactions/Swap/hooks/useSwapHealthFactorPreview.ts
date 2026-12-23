import { healthFactorPreview } from '@aave/client/actions';
import type { HealthFactorPreviewRequest } from '@aave/graphql';
import { useAaveClient } from '@aave/react';
import { useQuery } from '@tanstack/react-query';
import { queryKeysFactory } from 'src/ui-config/queries';

import {
  BackendRatesType,
  isBackendRates,
  isFastQuote,
  isSwapQuote,
  SwapState,
  SwapType,
} from '../types';

/** The backend's health factor after a quoted position swap, for the route it will run. */
export type SwapHealthFactorPreview = {
  /** '-1' when the account ends with no debt; undefined while pending or after a failure. */
  after?: string;
  pending: boolean;
  failed: boolean;
};

const previewAction = (
  swapType: SwapType,
  quote: BackendRatesType['backendQuote']
): HealthFactorPreviewRequest['action'] | undefined => {
  // Leverage is quoted as an order, every other flow as a swap.
  if (!isSwapQuote(quote)) {
    return swapType === SwapType.Leverage
      ? { leverage: { fromQuote: { quoteId: quote.quoteId } } }
      : undefined;
  }
  const fromQuote = { fromQuote: { quoteId: quote.quoteId } };
  switch (swapType) {
    case SwapType.CollateralSwap:
      return { supplySwap: fromQuote };
    case SwapType.WithdrawAndSwap:
      return { withdrawSwap: fromQuote };
    case SwapType.DebtSwap:
      return { borrowSwap: fromQuote };
    case SwapType.RepayWithCollateral:
      return { repayWithSupply: fromQuote };
    default:
      return undefined;
  }
};

// What the user asked for; a refreshed quote for the same inputs reuses the last preview.
const previewInputs = (state: SwapState) => [
  state.chainId,
  state.swapType,
  state.side,
  state.sourceToken?.underlyingAddress,
  state.destinationToken?.underlyingAddress,
  // The leverage quote writes its amounts back, so its multiplier keys it instead: the chosen one
  // changes before the quote does, which would file the old quote's preview under it.
  state.swapType === SwapType.Leverage
    ? isBackendRates(state.swapRate) && state.swapRate.leverage?.multiplier
    : state.debouncedInputAmount,
  state.swapType === SwapType.Leverage ? '' : state.debouncedOutputAmount,
];

/** Undefined unless the swap is a position swap quoted by the backend. */
export const useSwapHealthFactorPreview = (
  state: SwapState
): SwapHealthFactorPreview | undefined => {
  const client = useAaveClient();
  const quote = isBackendRates(state.swapRate) ? state.swapRate.backendQuote : undefined;
  const quoteId = quote?.quoteId;
  const action = quote ? previewAction(state.swapType, quote) : undefined;
  const inputsKey = queryKeysFactory.swapHealthFactorPreview(state.user, previewInputs(state));

  const query = useQuery({
    queryKey: [...inputsKey, quoteId],
    queryFn: async () => {
      if (!action) throw new Error('No backend quote to preview');
      const result = await healthFactorPreview(client, { action });
      if (result.isErr()) throw result.error;
      return result.value;
    },
    // A fast quote is replaced within seconds, so only the accurate one is previewed.
    enabled: !!action && !state.ratesLoading && !isFastQuote(state.swapRate),
    staleTime: Infinity,
    retry: 0,
    refetchOnWindowFocus: false,
    placeholderData: (previous, previousQuery) =>
      previousQuery &&
      JSON.stringify(previousQuery.queryKey.slice(0, -1)) === JSON.stringify(inputsKey)
        ? previous
        : undefined,
  });

  if (!action) return undefined;
  if (query.isError) return { pending: false, failed: true };
  if (!query.data) return { pending: true, failed: false };
  return { after: query.data.after?.toString() ?? '-1', pending: false, failed: false };
};

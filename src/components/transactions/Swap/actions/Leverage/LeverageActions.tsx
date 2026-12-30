import { Trans } from '@lingui/macro';
import { Dispatch } from 'react';

import { TrackAnalyticsHandlers } from '../../analytics/useTrackAnalytics';
import {
  isLeverageHealthFactorLoading,
  isQuotePending,
  ProtocolSwapParams,
  ProtocolSwapState,
  SwapProvider,
  SwapState,
} from '../../types';
import { ActionsLoading } from '../ActionsSkeleton';
import { InactiveButton } from '../InactiveButton';
import { PositionSwapActionsViaBackend } from '../PositionSwapActionsViaBackend';

export const LeverageActions = ({
  params,
  state,
  setState,
  trackingHandlers,
}: {
  params: ProtocolSwapParams;
  state: ProtocolSwapState;
  setState: Dispatch<Partial<SwapState>>;
  trackingHandlers: TrackAnalyticsHandlers;
}) => {
  const isLoading =
    isLeverageHealthFactorLoading(state) ||
    (state.leverageMultiplier !== undefined && isQuotePending(state)) ||
    (!state.leverageRange && !state.error);

  if (isLoading) return <ActionsLoading type="quote" pinned />;

  if (state.error?.actionBlocked || !state.swapRate) {
    return (
      <InactiveButton pinned>
        {state.error ? <Trans>Check errors</Trans> : <Trans>Choose a multiplier</Trans>}
      </InactiveButton>
    );
  }

  // Only the backend places a leverage; ParaSwap has no equivalent route.
  if (state.provider !== SwapProvider.COW_PROTOCOL) return null;

  return (
    <PositionSwapActionsViaBackend
      params={params}
      state={state}
      setState={setState}
      trackingHandlers={trackingHandlers}
    />
  );
};

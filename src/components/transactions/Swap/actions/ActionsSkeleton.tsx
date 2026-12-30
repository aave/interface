import { Trans } from '@lingui/macro';
import { CircularProgress } from '@mui/material';
import React, { useEffect, useRef, useState } from 'react';

import { SwapState } from '../types';
import { InactiveButton } from './InactiveButton';

export type LoadingType = 'quote' | 'actions' | 'other';
export const stateToLoadingType = (state: SwapState): LoadingType => {
  if (state.ratesLoading) return 'quote';
  if (state.actionsLoading) return 'actions';
  return 'other';
};

export const ActionsLoading: React.FC<{ type: LoadingType; pinned?: boolean }> = ({
  type: loadingType,
  pinned,
}) => {
  const [quoteTimeElapsed, setQuoteTimeElapsed] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Timer logic for updating the loading text after 2 seconds when loadingType is 'quote'
  // Trick to change quote loading trick to make it feel more smooth
  useEffect(() => {
    if (loadingType === 'quote') {
      setQuoteTimeElapsed(false);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setQuoteTimeElapsed(true);
      }, 2000);
    } else {
      // In case the loading type changes, clear timer and reset state
      setQuoteTimeElapsed(false);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }
    // Cleanup on unmount
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [loadingType]);

  return (
    <InactiveButton pinned={pinned}>
      <CircularProgress color="inherit" size="16px" sx={{ mr: 2 }} />
      {loadingType === 'quote' ? (
        quoteTimeElapsed ? (
          <Trans>Comparing best rates...</Trans>
        ) : (
          <Trans>Loading quote...</Trans>
        )
      ) : loadingType === 'actions' ? (
        <Trans>Waiting for actions...</Trans>
      ) : (
        <Trans>Loading...</Trans>
      )}
    </InactiveButton>
  );
};

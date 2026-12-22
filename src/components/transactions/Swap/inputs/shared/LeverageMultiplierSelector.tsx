import { Trans } from '@lingui/macro';
import { Alert, Box, Button, Skeleton, Slider, Typography } from '@mui/material';
import { Dispatch, SyntheticEvent, useEffect, useRef, useState } from 'react';

import { isBackendRates, SwapState } from '../../types';

const PRESET_MULTIPLIERS = [1.5, 2, 3];
// The quote's maxSafeMultiplier is the liquidation edge; the selector stops short of it.
const SAFETY_BUFFER = 0.9;
// Every arrow key press commits a value, so a held key waits for the last one.
const KEYBOARD_DEBOUNCE_MS = 400;
// A small outlined button's height.
const BUTTON_HEIGHT = 30;

// Two decimals, so the next stop up clears the unrounded value the backend checks against.
const usableMin = (minMultiplier: number) => Math.round(minMultiplier * 100) / 100;
const usableMax = (maxSafeMultiplier: number) =>
  Math.floor(maxSafeMultiplier * SAFETY_BUFFER * 100) / 100;

const formatMultiplier = (value: number) => `${value.toFixed(2)}x`;

const SelectorTitle = () => (
  <Typography variant="h5" color="fg-2">
    <Trans>Target leverage</Trans>
  </Typography>
);

// The selector's shape until the first quote brings the range, so nothing shifts when it does.
const PendingSelector = () => (
  <Box sx={{ mb: 4 }} aria-busy="true" data-cy="leverageMultiplierPending">
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <SelectorTitle />
      <Skeleton width={48} />
    </Box>
    <Box sx={{ px: 2, py: '13px' }}>
      <Skeleton variant="rounded" height={4} />
    </Box>
    <Box sx={{ display: 'flex', gap: 1.5 }}>
      {[...PRESET_MULTIPLIERS, 'max'].map((key) => (
        <Skeleton key={key} variant="rounded" height={BUTTON_HEIGHT} sx={{ flex: 1 }} />
      ))}
    </Box>
  </Box>
);

/**
 * Picks the target multiplier of the whole position. The range comes from the latest leverage
 * quote and is kept through a failed one; at or below the current multiplier nothing is chosen.
 * A drag only moves the slider: the quote is requested for the value it is released on.
 */
export const LeverageMultiplierSelector = ({
  state,
  setState,
}: {
  state: SwapState;
  setState: Dispatch<Partial<SwapState>>;
}) => {
  const rates = isBackendRates(state.swapRate) ? state.swapRate : undefined;
  const quoted = rates?.leverage;
  const range = state.leverageRange;
  const chosen = state.leverageMultiplier;
  const [dragValue, setDragValue] = useState<number>();
  const quoteDelay = useRef(0);

  useEffect(() => {
    if (!quoted) return;
    const min = usableMin(quoted.minMultiplier);
    const max = usableMax(quoted.maxSafeMultiplier);
    if (range?.min !== min || range?.max !== max) setState({ leverageRange: { min, max } });
  }, [quoted]);

  // Another debt asset has another range.
  useEffect(() => {
    setDragValue(undefined);
    setState({
      leverageRange: undefined,
      leverageMultiplier: undefined,
      debouncedLeverageMultiplier: undefined,
    });
  }, [state.destinationToken.underlyingAddress]);

  useEffect(() => {
    if (!range || chosen === undefined) return;
    const clamped = Math.min(chosen, range.max);
    const next = clamped > range.min ? clamped : undefined;
    if (next !== chosen) setState({ leverageMultiplier: next });
  }, [range]);

  useEffect(() => {
    const timeout = setTimeout(
      () => setState({ debouncedLeverageMultiplier: chosen }),
      quoteDelay.current
    );
    return () => clearTimeout(timeout);
  }, [chosen]);

  const toMultiplier = (value: number) =>
    range && value > range.min ? Math.min(value, range.max) : undefined;

  const choose = (value: number, delay = 0) => {
    quoteDelay.current = delay;
    setState({ leverageMultiplier: toMultiplier(value), quoteRefreshPaused: false });
  };

  const release = (event: Event | SyntheticEvent, value: number) => {
    setDragValue(undefined);
    if (toMultiplier(value) === chosen) return;
    // The slider reports a key press as a change of its hidden input.
    choose(value, event.type === 'change' ? KEYBOARD_DEBOUNCE_MS : 0);
  };

  if (!range) return state.error ? null : <PendingSelector />;

  const cannotLeverage = range.max <= Math.max(1, range.min);
  const shown = dragValue === undefined ? chosen : toMultiplier(dragValue);
  const presets = PRESET_MULTIPLIERS.filter((preset) => preset > range.min && preset < range.max);

  return (
    <Box sx={{ mb: 4 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <SelectorTitle />
        <Typography variant="h5" color="fg-1" data-cy="leverageMultiplierValue">
          {formatMultiplier(range.min)}
          {shown !== undefined && ` → ${formatMultiplier(shown)}`}
        </Typography>
      </Box>

      {cannotLeverage ? (
        <Alert severity="info" data-size="small" sx={{ mt: 2 }}>
          <Trans>This position cannot be leveraged further with this debt asset.</Trans>
        </Alert>
      ) : (
        <>
          <Box sx={{ px: 2 }}>
            <Slider
              value={shown ?? range.min}
              min={range.min}
              max={range.max}
              step={0.01}
              valueLabelDisplay="auto"
              valueLabelFormat={formatMultiplier}
              onChange={(_, value) => setDragValue(value as number)}
              onChangeCommitted={(event, value) => release(event, value as number)}
              disabled={state.actionsLoading || state.mainTxState.loading}
              data-cy="leverageMultiplierSlider"
            />
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            {[...presets, range.max].map((preset, index) => (
              <Button
                key={preset}
                size="small"
                fullWidth
                variant={chosen === preset ? 'contained' : 'outlined'}
                onClick={() => choose(preset)}
                disabled={state.actionsLoading || state.mainTxState.loading}
                data-cy={`leverageMultiplier_${index === presets.length ? 'max' : preset}`}
              >
                {index === presets.length ? <Trans>Max</Trans> : formatMultiplier(preset)}
              </Button>
            ))}
          </Box>
        </>
      )}
    </Box>
  );
};

import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { Dispatch, useEffect, useMemo, useRef, useState } from 'react';
import { InputRange } from 'src/components/InputRange';

import {
  buildScale,
  formatMultiplier,
  stepFrom,
  toPosition,
  usableRange,
  valueAtPosition,
} from '../../helpers/leverage/multiplierScale.helpers';
import { isBackendRates, SwapState } from '../../types';

// Every arrow key press commits a value, so a held key waits for the last one.
const KEYBOARD_DEBOUNCE_MS = 400;

const LABEL = <Trans>Leverage</Trans>;
const TOOLTIP = <Trans>Your position&apos;s total collateral divided by its net equity</Trans>;

const MaxLabel = ({ max }: { max: number }) => (
  <>
    <Box component="span" sx={{ display: { xs: 'none', xsm: 'inline' } }}>
      <Trans>Max</Trans>{' '}
    </Box>
    {formatMultiplier(max)}
  </>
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
    const next = usableRange(quoted);
    if (range?.min !== next.min || range?.max !== next.max) setState({ leverageRange: next });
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

  const release = (value: number, viaKeyboard?: boolean) => {
    setDragValue(undefined);
    const next = toMultiplier(value);
    if (next === chosen) return;
    quoteDelay.current = viaKeyboard ? KEYBOARD_DEBOUNCE_MS : 0;
    setState({ leverageMultiplier: next, quoteRefreshPaused: false });
  };

  const cannotLeverage = !!range && range.max <= Math.max(1, range.min);
  const min = range?.min ?? 1;
  const max = range && !cannotLeverage ? range.max : min + 1;
  const { scale, stops } = useMemo(() => {
    const multipliers = buildScale(max, min);
    return {
      scale: {
        toPosition: (value: number) => toPosition(multipliers, value),
        toValue: (position: number) => valueAtPosition(multipliers, position),
        nudge: (value: number, steps: number) => stepFrom(multipliers, value, steps),
      },
      stops: [
        { value: min, label: formatMultiplier(min) },
        ...multipliers.ticks.map((value) => ({ value, label: formatMultiplier(value) })),
        { value: max, label: <MaxLabel max={max} /> },
      ],
    };
  }, [min, max]);

  const shown = dragValue === undefined ? chosen : toMultiplier(dragValue);

  return (
    <InputRange
      label={LABEL}
      tooltip={TOOLTIP}
      value={range && (shown ?? min)}
      min={min}
      max={max}
      step={0.01}
      scale={scale}
      stops={!range ? [] : cannotLeverage ? stops.slice(0, 1) : stops}
      unit="x"
      description={
        cannotLeverage && (
          <Trans>This position cannot be leveraged further with this debt asset.</Trans>
        )
      }
      loading={!range && !state.error}
      disabled={cannotLeverage || state.actionsLoading || state.mainTxState.loading}
      onValueChange={setDragValue}
      onValueCommit={release}
      data-cy="leverageMultiplierSlider"
    />
  );
};

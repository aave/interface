import { Box, Skeleton, Slider, Typography } from '@mui/material';
import { KeyboardEvent, memo, ReactNode, useId } from 'react';
import { InfoLabel } from 'src/components/InfoLabel';
import { decimalsOf, ValueInput } from 'src/components/ValueInput';
import { figVars, onAccent } from 'src/utils/figmaColors';
import { motion } from 'src/utils/motion';

const THUMB_INSET = 6;
const TRACK_HEIGHT = 6;
const THUMB_RING = `0 0 0 1px ${figVars['border-2']}`;

const VALUE_BOX_SX = {
  ml: 'auto',
  height: '2rem',
  p: '0.4375rem 0.625rem 0.4375rem 0.75rem',
  borderRadius: '0.5rem',
  boxShadow: `inset 0 0 0 1px ${figVars['border-1']}`,
  fontVariantNumeric: 'tabular-nums',
  color: 'fg-1',
  transition: `background-color ${motion.duration.hover}ms ${motion.easing.standard}`,
  '&:focus-within': { backgroundColor: figVars['bg-3'] },
} as const;

const SLIDER_SX = {
  display: 'block',
  width: 'auto',
  height: '1.125rem',
  mt: '1rem',
  mx: `${THUMB_INSET}px`,
  p: 0,
  '@media (pointer: coarse)': { p: 0 },
  '& .MuiSlider-rail': {
    left: -THUMB_INSET,
    right: -THUMB_INSET,
    width: 'auto',
    height: TRACK_HEIGHT,
    borderRadius: '99px',
    backgroundColor: 'bg-4',
    opacity: 1,
  },
  '& .MuiSlider-track': {
    height: TRACK_HEIGHT,
    border: 'none',
    borderRadius: '99px',
    backgroundColor: 'fg-1',
    boxSizing: 'content-box',
    ml: `${-THUMB_INSET}px`,
    pl: `${THUMB_INSET}px`,
  },
  '& .MuiSlider-thumb': {
    width: 18,
    height: 18,
    backgroundColor: onAccent,
    boxShadow: THUMB_RING,
    '&::before': { boxShadow: 'none' },
    '&:hover, &.Mui-focusVisible, &.Mui-active': { boxShadow: THUMB_RING },
    '&.Mui-focusVisible': { outline: `2px solid ${figVars['fg-1']}`, outlineOffset: '2px' },
  },
} as const;

const ROOT_SX = {
  display: 'flex',
  flexDirection: 'column',
  p: 'var(--input-range-padding, 1rem 1.25rem 1.5rem)',
} as const;
const ROOT_DISABLED_SX = { ...ROOT_SX, opacity: 0.4 } as const;
const HEADER_SX = { display: 'flex', alignItems: 'center', gap: '1rem' } as const;

const STOPS_SX = {
  position: 'relative',
  height: '0.875rem',
  mt: '0.4375rem',
  typography: 'base',
  lineHeight: 1,
  color: 'fg-4',
  userSelect: 'none',
} as const;
const STOP_SX = { position: 'absolute', top: 0, whiteSpace: 'nowrap' } as const;

const NOTE_SX = { mt: '1rem', fontSize: '0.75rem', lineHeight: 1.35 } as const;

const SKELETON_BOX_SX = { ml: 'auto', borderRadius: '0.5rem' } as const;
const SKELETON_TRACK_SX = {
  display: 'flex',
  alignItems: 'center',
  height: SLIDER_SX.height,
  mt: SLIDER_SX.mt,
} as const;
const SKELETON_STOPS_SX = {
  ...STOPS_SX,
  display: 'flex',
  justifyContent: 'space-between',
} as const;

const NUDGES: Record<string, number> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: 10,
  PageDown: -10,
};

interface RangeScale {
  toPosition: (value: number) => number;
  toValue: (position: number) => number;
  nudge: (value: number, steps: number) => number;
}

interface RangeStop {
  value: number;
  label: ReactNode;
}

const StopLabels = memo(function StopLabels({
  stops,
  min,
  max,
  unit,
  decimals,
  scale,
}: {
  stops: (number | RangeStop)[];
  min: number;
  max: number;
  unit: string;
  decimals: number;
  scale?: RangeScale;
}) {
  const positionOf = (value: number) =>
    scale ? scale.toPosition(value) : (value - min) / (max - min);

  return (
    <Box aria-hidden sx={STOPS_SX}>
      {stops.map((stop) => {
        const { value, label } =
          typeof stop === 'number'
            ? { value: stop, label: `${stop.toFixed(decimals)}${unit}` }
            : stop;

        return (
          <Box
            key={value}
            component="span"
            sx={STOP_SX}
            style={
              value <= min
                ? { left: 0 }
                : value >= max
                ? { right: 0 }
                : {
                    left: `calc(${THUMB_INSET}px + (100% - ${2 * THUMB_INSET}px) * ${positionOf(
                      value
                    )})`,
                    transform: 'translateX(-50%)',
                  }
            }
          >
            {label}
          </Box>
        );
      })}
    </Box>
  );
});

interface InputRangeProps {
  label?: ReactNode;
  tooltip?: ReactNode;
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  scale?: RangeScale;
  stops?: (number | RangeStop)[];
  unit?: string;
  description?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  onValueChange: (value: number) => void;
  onValueCommit?: (value: number, viaKeyboard?: boolean) => void;
  'data-cy'?: string;
}

export const InputRange = ({
  label,
  tooltip,
  value,
  min = 0,
  max = 100,
  step = 1,
  scale,
  stops,
  unit = '',
  description,
  loading,
  disabled: disabledProp,
  onValueChange,
  onValueCommit,
  'data-cy': dataCy,
}: InputRangeProps) => {
  const labelId = useId();
  const labelledBy = label ? labelId : undefined;
  const decimals = decimalsOf(step);
  const disabled = disabledProp || value === undefined;
  const shown = value ?? min;
  const toValue = (position: number) => (scale ? scale.toValue(position) : position);
  const header = label && (
    <InfoLabel id={labelId} label={label} tooltip={tooltip} iconMargin={1.5} />
  );

  const onKeyDownCapture = (event: KeyboardEvent) => {
    if (!scale || disabled) return;
    const steps = NUDGES[event.key];
    const next =
      event.key === 'Home'
        ? min
        : event.key === 'End'
        ? max
        : steps && scale.nudge(shown, event.shiftKey ? steps * 10 : steps);
    if (next === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    if (next === shown) return;
    onValueChange(next);
    onValueCommit?.(next, true);
  };

  if (loading) {
    return (
      <Box sx={ROOT_SX} aria-busy="true">
        <Box sx={HEADER_SX}>
          {header}
          <Skeleton variant="rectangular" width={62} height={32} sx={SKELETON_BOX_SX} />
        </Box>
        <Box sx={SKELETON_TRACK_SX}>
          <Skeleton
            variant="rectangular"
            width="100%"
            height={TRACK_HEIGHT}
            sx={{ borderRadius: '99px' }}
          />
        </Box>
        <Box sx={SKELETON_STOPS_SX}>
          {[12, 12, 12, 40].map((width, index) => (
            <Skeleton
              key={index}
              variant="rectangular"
              width={width}
              height={14}
              sx={{ borderRadius: '0.25rem' }}
            />
          ))}
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={disabled ? ROOT_DISABLED_SX : ROOT_SX}>
      <Box sx={HEADER_SX}>
        {header}
        <ValueInput
          value={value}
          min={min}
          max={max}
          step={step}
          unit={unit}
          disabled={disabled}
          aria-labelledby={labelledBy}
          onCommit={(next) => {
            if (next !== value) onValueChange(next);
            onValueCommit?.(next);
          }}
          sx={VALUE_BOX_SX}
        />
      </Box>

      <Slider
        value={scale ? scale.toPosition(shown) : shown}
        min={scale ? 0 : min}
        max={scale ? 1 : max}
        step={scale ? 0.001 : step}
        disabled={disabled}
        onChange={(_, next) => onValueChange(toValue(next as number))}
        onChangeCommitted={(event, next) =>
          onValueCommit?.(toValue(next as number), event.type === 'change')
        }
        onKeyDownCapture={onKeyDownCapture}
        aria-labelledby={labelledBy}
        getAriaValueText={(next) => `${toValue(next).toFixed(decimals)}${unit}`}
        slotProps={
          scale && {
            input: { 'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': shown },
          }
        }
        data-cy={dataCy}
        sx={SLIDER_SX}
      />

      {stops && (
        <StopLabels
          stops={stops}
          min={min}
          max={max}
          unit={unit}
          decimals={decimals}
          scale={scale}
        />
      )}
      {description && (
        <Typography variant="base" component="p" color="fg-3" sx={NOTE_SX}>
          {description}
        </Typography>
      )}
    </Box>
  );
};

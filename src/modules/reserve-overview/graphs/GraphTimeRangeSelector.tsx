import { TimeWindow } from '@aave/react';
import { Box, ButtonBase } from '@mui/material';
import { motion } from 'src/utils/motion';

export const TIME_RANGES: { value: TimeWindow; label: string }[] = [
  { value: TimeWindow.LastDay, label: '1D' },
  { value: TimeWindow.LastWeek, label: '1W' },
  { value: TimeWindow.LastMonth, label: '1M' },
  { value: TimeWindow.LastSixMonths, label: '6M' },
  { value: TimeWindow.LastYear, label: '1Y' },
];

export interface GraphTimeRangeSelectorProps {
  disabled: boolean;
  timeRange: TimeWindow;
  onTimeRangeChanged: (value: TimeWindow) => void;
}

export const GraphTimeRangeSelector = ({
  disabled,
  timeRange,
  onTimeRangeChanged,
}: GraphTimeRangeSelectorProps) => (
  <Box role="group" aria-label="Date range" sx={{ display: 'flex', mx: '-0.5rem', my: '-0.25rem' }}>
    {TIME_RANGES.map(({ value, label }) => {
      const selected = value === timeRange;
      return (
        <ButtonBase
          key={value}
          disabled={disabled}
          aria-pressed={selected}
          onClick={() => onTimeRangeChanged(value)}
          sx={{
            typography: 'caption',
            px: '0.5rem',
            py: '0.25rem',
            borderRadius: '0.25rem',
            fontWeight: selected ? 500 : 400,
            color: selected ? 'fg-1' : 'fg-4',
            transition: `color ${motion.duration.hover}ms ${motion.easing.standard}`,
            '&:hover': { color: 'fg-1' },
          }}
        >
          {label}
        </ButtonBase>
      );
    })}
  </Box>
);

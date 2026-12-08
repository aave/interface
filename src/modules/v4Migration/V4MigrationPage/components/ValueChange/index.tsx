import { Box, Typography, TypographyProps } from '@mui/material';
import { ReactNode } from 'react';
import { ArrowRightIcon } from 'src/components/icons/ArrowRightIcon';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';

import { Variation } from '../../utils/types';

interface ValueChangeProps {
  current: ReactNode;
  /** Omit when there is no migrated value to compare to; only `current` is shown. */
  after?: ReactNode;
  variant?: TypographyProps['variant'];
  /** The value after is the worse of the two, and is drawn in red. */
  worse?: boolean;
}

const ROW_SX = { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 } as const;

const H3_ROW_SX = { ...ROW_SX, gap: '0.625rem' } as const;

export const ValueChange = ({ current, after, variant = 'h5', worse }: ValueChangeProps) => (
  <Box sx={variant === 'h3' ? H3_ROW_SX : ROW_SX}>
    <Typography variant={variant} color="fg-3" component="div" sx={{ display: 'flex' }}>
      {current}
    </Typography>
    {after !== undefined && (
      <>
        <ArrowRightIcon />
        <Typography
          variant={variant}
          color={worse ? 'error.main' : 'fg-1'}
          component="div"
          sx={{ display: 'flex' }}
        >
          {after}
        </Typography>
      </>
    )}
  </Box>
);

/** Both sides at the two decimals they are shown with, so equal-looking figures compare equal. */
const shown = (value: number, percent?: boolean) => Math.round(value * (percent ? 10_000 : 100));

export const NumberChange = ({
  value,
  percent,
  symbol,
  better,
}: {
  value: Variation<number>;
  percent?: boolean;
  symbol?: string;
  /** Which way is an improvement. A change the other way is drawn in red; unset, none is. */
  better?: 'higher' | 'lower';
}) => (
  <ValueChange
    worse={
      better !== undefined &&
      value.after !== undefined &&
      (better === 'higher'
        ? shown(value.after, percent) < shown(value.current, percent)
        : shown(value.after, percent) > shown(value.current, percent))
    }
    current={
      <FormattedNumber value={value.current} percent={percent} symbol={symbol} variant="inherit" />
    }
    after={
      value.after !== undefined ? (
        <FormattedNumber value={value.after} percent={percent} symbol={symbol} variant="inherit" />
      ) : undefined
    }
  />
);

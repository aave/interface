import { Box, Typography, TypographyProps } from '@mui/material';
import { createContext, ReactNode, useContext } from 'react';
import { ArrowRightIcon } from 'src/components/icons/ArrowRightIcon';
import { flushSymbolsSx, FormattedNumber } from 'src/components/primitives/FormattedNumber';

import { Variation } from '../../utils/types';

interface ValueChangeProps {
  current: ReactNode;
  /** Omit when there is no migrated value to compare to; only `current` is shown. */
  after?: ReactNode;
  variant?: TypographyProps['variant'];
  /** The value after is the worse of the two, and is drawn in red. */
  worse?: boolean;
}

/** False where only the value after is wanted: the value before and the arrow are left out. */
export const ShowChangesContext = createContext(true);

const ROW_SX = { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 } as const;

const H3_ROW_SX = { ...ROW_SX, gap: '0.625rem' } as const;

export const ValueChange = ({ current, after, variant = 'h5', worse }: ValueChangeProps) => {
  const showChanges = useContext(ShowChangesContext);
  const before = showChanges || after === undefined;

  return (
    <Box sx={variant === 'h3' ? H3_ROW_SX : ROW_SX}>
      {before && (
        <Typography
          variant={variant}
          color={showChanges ? 'fg-3' : 'fg-1'}
          component="div"
          sx={{ display: 'flex' }}
        >
          {current}
        </Typography>
      )}
      {after !== undefined && (
        <>
          {before && <ArrowRightIcon />}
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
};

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
}) => {
  const formatted = (amount: number) => (
    <FormattedNumber
      value={amount}
      percent={percent}
      symbol={symbol}
      variant="inherit"
      sx={flushSymbolsSx}
    />
  );

  return (
    <ValueChange
      worse={
        better !== undefined &&
        value.after !== undefined &&
        (better === 'higher'
          ? shown(value.after, percent) < shown(value.current, percent)
          : shown(value.after, percent) > shown(value.current, percent))
      }
      current={formatted(value.current)}
      after={value.after !== undefined ? formatted(value.after) : undefined}
    />
  );
};

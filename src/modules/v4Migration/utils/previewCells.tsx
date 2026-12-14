import { Box } from '@mui/material';
import { ReactNode } from 'react';
import { HealthFactorNumber } from 'src/components/HealthFactorNumber';
import { flushSymbolsSx, FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { TokenIcon } from 'src/components/primitives/TokenIcon';

import { NumberChange, ValueChange } from '../V4MigrationPage/components/ValueChange';

/** Cells for the migration preview table, shared by the earn and borrow review steps. */

export const pct = (value: number) => (
  <FormattedNumber value={value} percent variant="inherit" sx={flushSymbolsSx} />
);

export const usd = (value: number) => (
  <FormattedNumber value={value} symbol="USD" variant="inherit" sx={flushSymbolsSx} />
);

/** A before/after cell, or nothing when the API has no figure for the "before" side. */
export const change = (
  variation: { current: string | null; after: string | null } | undefined,
  format: 'percent' | 'usd' | 'number'
): ReactNode => {
  if (!variation || variation.current === null) return undefined;
  const value = {
    current: Number(variation.current),
    after: variation.after === null ? undefined : Number(variation.after),
  };
  if (format === 'number') return <NumberChange value={value} />;
  return format === 'percent' ? (
    <NumberChange value={value} percent />
  ) : (
    <NumberChange value={value} symbol="USD" />
  );
};

/**
 * How many decimals a token amount is shown with: up to four below 10, two from there on, so a
 * long fraction cannot push a row past its width. Trailing zeros past the second are dropped, and
 * an amount too small for four decimals keeps them to read as "<0.0001".
 */
export const tokenDecimals = (amount: string | number) => {
  const value = Math.abs(Number(amount));
  if (!(value < 10)) return 2;
  if (value > 0 && value < 0.0001) return 4;
  const fraction = value.toFixed(4).split('.')[1].replace(/0+$/, '');
  return Math.max(2, fraction.length);
};

const TOKENS_SX = { display: 'inline-flex', alignItems: 'center', gap: '0.5rem' } as const;

/** A token amount, with the token's icon in front when `iconSymbol` is given. */
export const tokens = (symbol: string, amount: string, iconSymbol?: string) => (
  <Box component="span" sx={TOKENS_SX}>
    {iconSymbol ? <TokenIcon symbol={iconSymbol} sx={{ fontSize: '1.25rem' }} /> : null}
    <FormattedNumber
      value={amount}
      symbol={symbol}
      visibleDecimals={tokenDecimals(amount)}
      variant="inherit"
    />
  </Box>
);

export const healthFactor = (value: string) => (
  <HealthFactorNumber
    value={value}
    variant="inherit"
    withHeart
    heartGap="0.375rem"
    sx={{ color: 'inherit' }}
  />
);

/** A health factor before and after, or nothing when there is no "before" to show. */
export const healthFactorChange = (
  variation: { current: string | null; after: string | null } | undefined
): ReactNode => {
  if (!variation || variation.current === null) return undefined;
  return (
    <ValueChange
      current={healthFactor(variation.current)}
      after={variation.after === null ? undefined : healthFactor(variation.after)}
    />
  );
};

import { Box } from '@mui/material';
import { ReactNode } from 'react';
import { flushSymbolsSx, FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { tokenDecimals } from 'src/modules/v4Migration/utils/previewCells';

const ROW_SX = { display: 'inline-flex', alignItems: 'center', gap: '0.375rem' } as const;

const STACKED_SX = {
  ...ROW_SX,
  flexDirection: { xs: 'column', xsm: 'row' },
  alignItems: { xs: 'flex-end', xsm: 'center' },
} as const;

interface AmountWithFiatProps {
  symbol: string;
  amount: string;
  usd: string;
  icon?: ReactNode;
  stacked?: boolean;
}

export const AmountWithFiat = ({ symbol, amount, usd, icon, stacked }: AmountWithFiatProps) => (
  <Box component="span" sx={stacked ? STACKED_SX : ROW_SX}>
    <Box component="span" sx={ROW_SX}>
      {icon}
      <span>
        <FormattedNumber
          component="span"
          value={amount}
          visibleDecimals={tokenDecimals(amount)}
          compact
          variant="inherit"
        />{' '}
        {symbol}
      </span>
    </Box>
    <FormattedNumber
      component="span"
      value={usd}
      symbol="USD"
      compact
      variant="base"
      color="fg-3"
      sx={flushSymbolsSx}
    />
  </Box>
);

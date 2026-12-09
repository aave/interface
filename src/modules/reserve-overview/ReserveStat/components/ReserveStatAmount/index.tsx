import { Trans } from '@lingui/macro';
import { Box, Typography } from '@mui/material';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';

type UsdAmount = { usd: string; amount: { value: string } };

interface ReserveStatAmountProps {
  usd: string;
  amount: string;
  symbol: string;
  cap?: UsdAmount;
  /** Positive change shown in green beside the value, e.g. "+$3.28M". */
  increase?: UsdAmount;
}

export const ReserveStatAmount = ({
  usd,
  amount,
  symbol,
  cap,
  increase,
}: ReserveStatAmountProps) => (
  <>
    <Box sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap' }}>
      <FormattedNumber value={usd} symbol="USD" compact variant="h2" />
      {cap && (
        <>
          <Typography variant="h3" component="span" color="fg-3" sx={{ mx: '0.375rem' }}>
            <Trans>of</Trans>
          </Typography>
          <FormattedNumber value={cap.usd} symbol="USD" compact variant="h2" />
        </>
      )}
      {increase && (
        <Typography variant="h5" component="span" color="data-green" sx={{ ml: '0.5rem' }}>
          +
          <FormattedNumber
            value={increase.usd}
            symbol="USD"
            compact
            variant="h5"
            color="data-green"
          />
        </Typography>
      )}
    </Box>
    <Typography
      variant="description"
      color="fg-3"
      component="div"
      sx={{ display: 'flex', alignItems: 'baseline', gap: '0.25rem', mt: '0.375rem' }}
    >
      <FormattedNumber value={amount} compact variant="description" color="fg-3" />
      {cap && (
        <>
          <Trans>of</Trans>
          <FormattedNumber value={cap.amount.value} compact variant="description" color="fg-3" />
        </>
      )}
      <span>{symbol}</span>
      {increase && (
        <Box component="span" sx={{ color: 'data-green', ml: '0.25rem' }}>
          +
          <FormattedNumber
            value={increase.amount.value}
            compact
            variant="description"
            color="data-green"
          />{' '}
          {symbol}
        </Box>
      )}
    </Typography>
  </>
);

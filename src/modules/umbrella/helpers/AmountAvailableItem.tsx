import { Stack, Typography } from '@mui/material';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Row } from 'src/components/primitives/Row';
import { TokenIcon } from 'src/components/primitives/TokenIcon';

export const AmountAvailableItem = ({
  symbol,
  name,
  value,
  valueUsd,
  aToken,
  waToken,
}: {
  symbol: string;
  name: string;
  value: string;
  valueUsd?: string;
  aToken?: boolean;
  waToken?: boolean;
}) => {
  return (
    <Row
      sx={{ mb: 2 }}
      caption={
        <Stack direction="row" alignItems="center">
          <TokenIcon
            symbol={symbol}
            sx={{ fontSize: '20px', mr: 1 }}
            aToken={aToken}
            waToken={waToken}
          />
          <Typography variant="subheader2">{name}</Typography>
        </Stack>
      }
      width="100%"
    >
      <Stack direction="column" alignItems="flex-end">
        <FormattedNumber value={value} compact variant="subheader2" />
        {valueUsd !== undefined && (
          <FormattedNumber
            value={valueUsd}
            compact
            symbol="USD"
            variant="helperText"
            color="fg-2"
            symbolsColor="fg-2"
          />
        )}
      </Stack>
    </Row>
  );
};

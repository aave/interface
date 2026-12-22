import { Box, Divider, Paper, Skeleton, Stack, Typography } from '@mui/material';
import { ReactNode } from 'react';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Row } from 'src/components/primitives/Row';
import { TokenIcon } from 'src/components/primitives/TokenIcon';
import { cardPaddingSx } from 'src/utils/cardStyles';

const CARD_SX = {
  ...cardPaddingSx,
  pt: { xs: '1rem', xsm: '1.25rem' },
  '& + &': { mt: '2rem' },
};

interface ReservePositionCardProps {
  title: ReactNode;
  children: ReactNode;
}

/** Shell of the cards in the asset page's right column. */
export const ReservePositionCard = ({ title, children }: ReservePositionCardProps) => (
  <Paper variant="card" sx={CARD_SX}>
    <Typography variant="h5" component="h2">
      {title}
    </Typography>
    {children}
  </Paper>
);

interface PositionBalanceProps {
  value: string;
  usdValue: string;
  symbol: string;
  iconSymbol: string;
}

/** What the user holds in the reserve, closed by the card's divider. */
export const PositionBalance = ({ value, usdValue, symbol, iconSymbol }: PositionBalanceProps) => (
  <>
    <Stack direction="row" alignItems="center" gap="0.5rem" sx={{ mt: '0.625rem', minWidth: 0 }}>
      {Number(value) > 0 && <TokenIcon symbol={iconSymbol} sx={{ fontSize: '1.5rem' }} />}
      <Stack direction="row" alignItems="baseline" gap="0.5rem" sx={{ minWidth: 0 }}>
        <FormattedNumber
          value={value}
          symbol={symbol}
          variant="h3"
          color="fg-1"
          symbolsColor="fg-1"
        />
        <FormattedNumber
          value={usdValue}
          symbol="USD"
          variant="description"
          color="fg-3"
          symbolsColor="fg-3"
        />
      </Stack>
    </Stack>
    <Divider sx={{ my: '1.25rem' }} />
  </>
);

export const PositionRows = ({ children }: { children: ReactNode }) => (
  <Stack gap="1.25rem">{children}</Stack>
);

export const PositionRow = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <Row caption={label} captionVariant="description" captionColor="fg-3">
    {children}
  </Row>
);

interface PositionAmountProps {
  value: string;
  usdValue: string;
  symbol: string;
}

export const PositionAmount = ({ value, usdValue, symbol }: PositionAmountProps) => (
  <Stack
    direction="row"
    alignItems="baseline"
    justifyContent="flex-end"
    flexWrap="wrap"
    gap="0.375rem"
  >
    <FormattedNumber value={value} symbol={symbol} variant="h5" color="fg-1" symbolsColor="fg-1" />
    <FormattedNumber
      value={usdValue}
      symbol="USD"
      variant="description"
      color="fg-3"
      symbolsColor="fg-3"
    />
  </Stack>
);

interface PositionActionsProps {
  /** The full-width button. */
  primary?: ReactNode;
  /** Buttons sharing the row under it. */
  secondary?: ReactNode;
}

export const PositionActions = ({ primary, secondary }: PositionActionsProps) => {
  if (!primary && !secondary) return null;

  return (
    <Stack gap="1.25rem" sx={{ mt: '1.25rem' }}>
      {primary}
      {secondary && (
        <Box sx={{ display: 'grid', gridAutoFlow: 'column', gridAutoColumns: '1fr', gap: '1rem' }}>
          {secondary}
        </Box>
      )}
    </Stack>
  );
};

export const ReservePositionCardSkeleton = ({ title }: { title: ReactNode }) => (
  <ReservePositionCard title={title}>
    <Skeleton width={160} height={24} sx={{ mt: '0.625rem' }} />
    <Divider sx={{ my: '1.25rem' }} />
    <PositionRows>
      {[0, 1].map((row) => (
        <Stack key={row} direction="row" justifyContent="space-between">
          <Skeleton width={120} height={18} />
          <Skeleton width={80} height={18} />
        </Stack>
      ))}
    </PositionRows>
    <Skeleton height={36} sx={{ mt: '1.25rem' }} />
  </ReservePositionCard>
);

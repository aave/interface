import { Trans } from '@lingui/macro';
import { Box, Typography } from '@mui/material';
import { ReactNode } from 'react';
import { ContentWithTooltip } from 'src/components/ContentWithTooltip';
import { Row } from 'src/components/primitives/Row';
import { TextWithTooltip } from 'src/components/TextWithTooltip';

import { PriceDifference } from '../helpers/leverage/priceDifference.helpers';

const Percent = ({ value, variant }: { value: number; variant: 'h5' | 'caption' }) => (
  <Typography variant={variant} color={value < 0 ? 'error.main' : 'success.main'} noWrap>
    {`${value > 0 ? '+' : ''}${value.toFixed(2)}%`}
  </Typography>
);

const Breakdown = ({ priceImpact, fees, slippage }: PriceDifference) => {
  const parts: [ReactNode, number][] = [
    [<Trans key="impact">Price impact</Trans>, priceImpact],
    [<Trans key="fees">Fees</Trans>, fees],
    [<Trans key="slippage">Slippage tolerance</Trans>, slippage],
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: '200px' }}>
      {parts.map(([label, value], index) => (
        <Row key={index} caption={label} captionVariant="caption" captionColor="fg-2">
          <Percent value={value} variant="caption" />
        </Row>
      ))}
    </Box>
  );
};

/** The most the order can lose between what it sells and what it buys, split on hover or tap. */
export const LeveragePriceDifference = ({
  difference,
  loading,
}: {
  difference?: PriceDifference;
  loading: ReactNode;
}) => (
  <Row
    caption={
      <TextWithTooltip variant="description" text={<Trans>Max Price Difference</Trans>}>
        <Trans>
          The difference between the USD value you send and receive, including price impact, fees
          and slippage tolerance
        </Trans>
      </TextWithTooltip>
    }
    captionVariant="description"
    mb={4}
    data-cy="leveragePriceDifference"
  >
    {difference ? (
      <ContentWithTooltip
        openOnHover
        withoutHover
        variant="card"
        placement="top"
        tooltipContent={<Breakdown {...difference} />}
      >
        <Box
          sx={{
            textDecorationLine: 'underline',
            textDecorationStyle: 'dotted',
            textDecorationColor: (theme) => theme.palette['fg-5'],
            textUnderlinePosition: 'from-font',
          }}
        >
          <Percent value={difference.total} variant="h5" />
        </Box>
      </ContentWithTooltip>
    ) : (
      loading
    )}
  </Row>
);

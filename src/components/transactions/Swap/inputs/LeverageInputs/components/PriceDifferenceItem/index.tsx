import { Trans } from '@lingui/macro';
import { Box, Typography } from '@mui/material';
import { BreakdownCard } from 'src/components/BreakdownCard';
import { DescriptionItem } from 'src/components/DynamicCard/DescriptionItem';
import { HoverCard } from 'src/components/HoverCard';
import { dottedUnderlineSx } from 'src/utils/figmaColors';

import { PriceDifference } from '../../../../helpers/leverage/priceDifference.helpers';

const Percent = ({ value }: { value: number }) => (
  <Typography component="span" variant="h5" color={value < 0 ? 'data-red' : 'data-green'} noWrap>
    {`${value > 0 ? '+' : ''}${value.toFixed(2)}%`}
  </Typography>
);

const LABEL = <Trans>Maximum price difference</Trans>;
const TOOLTIP = (
  <Trans>
    The difference between the USD value you send and receive, including price impact, fees and
    slippage tolerance
  </Trans>
);

export const PriceDifferenceCard = ({ total, priceImpact, fees, slippage }: PriceDifference) => (
  <BreakdownCard
    title={<Trans>Price difference</Trans>}
    total={<Percent value={total} />}
    rows={[
      {
        id: 'impact',
        label: <Trans>Price impact</Trans>,
        value: <Percent value={priceImpact} />,
      },
      { id: 'fees', label: <Trans>Fees</Trans>, value: <Percent value={fees} /> },
      {
        id: 'slippage',
        label: <Trans>Slippage tolerance</Trans>,
        value: <Percent value={slippage} />,
      },
    ]}
  />
);

export const PriceDifferenceItem = ({
  difference,
  loading,
}: {
  difference?: PriceDifference;
  loading: boolean;
}) => (
  <DescriptionItem
    label={LABEL}
    labelTooltip={TOOLTIP}
    iconMargin={1.5}
    isLoading={loading}
    value={
      difference && (
        <HoverCard card={<PriceDifferenceCard {...difference} />}>
          <Box
            component="span"
            sx={{ display: 'flex', ...dottedUnderlineSx }}
            data-cy="leveragePriceDifference"
          >
            <Percent value={difference.total} />
          </Box>
        </HoverCard>
      )
    }
  />
);

import { TimeWindow } from '@aave/react';
import { Trans } from '@lingui/macro';
import { Box, Divider, Skeleton, Stack, SxProps, Theme } from '@mui/material';
import { ReactNode } from 'react';
import { tooltipLabelProps } from 'src/components/infoTooltips/tooltipLabelProps';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { NoData } from 'src/components/primitives/NoData';
import { TextWithTooltip } from 'src/components/TextWithTooltip';

import { TIME_RANGES } from '../../graphs/GraphTimeRangeSelector';

interface ReserveApyRowProps {
  apyLabel: ReactNode;
  apy: ReactNode;
  /** Omit timeRange to hide the time-averaged APY (e.g. when no chart is shown). */
  timeRange?: TimeWindow;
  average?: number;
  loading?: boolean;
  sx?: SxProps<Theme>;
}

const Item = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <Box sx={{ display: 'flex', alignItems: 'baseline', gap: '0.375rem' }}>
    <Box sx={{ display: 'flex', alignItems: 'center', alignSelf: 'center' }}>{label}</Box>
    {children}
  </Box>
);

export const ReserveApyRow = ({
  apyLabel,
  apy,
  timeRange,
  average,
  loading,
  sx,
}: ReserveApyRowProps) => {
  const rangeLabel = TIME_RANGES.find((range) => range.value === timeRange)?.label;

  return (
    <Stack
      direction="row"
      divider={<Divider orientation="vertical" flexItem />}
      sx={[
        { flexWrap: 'wrap', columnGap: '2rem', rowGap: '1rem' },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Item label={apyLabel}>{apy}</Item>
      {rangeLabel && (
        <Item
          label={
            <TextWithTooltip {...tooltipLabelProps} text={<Trans>{rangeLabel} Average</Trans>}>
              <Trans>
                Average variable borrow APY over the selected time period, matching the chart above.
              </Trans>
            </TextWithTooltip>
          }
        >
          {loading ? (
            <Skeleton width={56} height={22} />
          ) : average === undefined ? (
            <NoData variant="h3" color="fg-3" />
          ) : (
            <FormattedNumber value={average} percent variant="h3" />
          )}
        </Item>
      )}
    </Stack>
  );
};

import { TimeWindow } from '@aave/react';
import { Trans } from '@lingui/macro';
import { Box, Divider, Skeleton, Stack, SxProps, Theme } from '@mui/material';
import { ReactNode } from 'react';
import { tooltipLabelProps } from 'src/components/infoTooltips/tooltipLabelProps';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { NoData } from 'src/components/primitives/NoData';
import { TextWithTooltip } from 'src/components/TextWithTooltip';

import { TIME_RANGES } from '../graphs/GraphTimeRangeSelector';

interface ReserveApyRowProps {
  apyLabel: ReactNode;
  apy: ReactNode;
  /** Omit timeRange to hide the time-averaged APY (e.g. when no chart is shown). */
  timeRange?: TimeWindow;
  average?: number;
  /** Tooltip for the average, e.g. which APY it averages. */
  averageTooltip?: ReactNode;
  loading?: boolean;
  sx?: SxProps<Theme>;
}

const Item = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: '0.525rem' }}>
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        lineHeight: '1.125rem',
        '& .MuiTypography-root': { lineHeight: 'inherit' },
      }}
    >
      {label}
    </Box>
    <Box sx={{ '& .MuiTypography-h2': { lineHeight: '2rem' } }}>{children}</Box>
  </Box>
);

export const ReserveApyRow = ({
  apyLabel,
  apy,
  timeRange,
  average,
  averageTooltip,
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
              <>{averageTooltip}</>
            </TextWithTooltip>
          }
        >
          {loading ? (
            <Skeleton width={72} height={32} />
          ) : average === undefined ? (
            <NoData variant="h2" color="fg-3" />
          ) : (
            <FormattedNumber value={average} percent variant="h2" />
          )}
        </Item>
      )}
    </Stack>
  );
};

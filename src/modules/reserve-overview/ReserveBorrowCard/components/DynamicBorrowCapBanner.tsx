import { Trans } from '@lingui/macro';
import { Box, Typography } from '@mui/material';
import { DynamicCapIcon } from 'src/components/icons/DynamicCapIcon';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Link } from 'src/components/primitives/Link';
import { DynamicBorrowCap } from 'src/hooks/useDynamicBorrowCap';
import { figSurfaceShadow, figVars } from 'src/utils/figmaColors';

import { formatDuration } from '../formatDuration';

// TODO(AAVEV3-185): point at the dynamic caps guide/blog post once published.
export const DYNAMIC_BORROW_CAP_LEARN_MORE_URL =
  'https://docs.aave.com/developers/whats-new/supply-borrow-caps';

interface DynamicBorrowCapBannerProps {
  dynamicCap: DynamicBorrowCap;
  symbol: string;
}

export const DynamicBorrowCapBanner = ({ dynamicCap, symbol }: DynamicBorrowCapBannerProps) => {
  const delay = formatDuration(dynamicCap.updateIntervalSeconds * 1000, {
    adjective: true,
  });

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '1rem',
        p: '0.75rem',
        borderRadius: '0.375rem',
        bgcolor: 'surface-elevated',
        backgroundImage: `linear-gradient(90deg, ${figVars['data-orange-wash']} 0%, transparent 100%)`,
        boxShadow: figSurfaceShadow('shadow-stroke-1'),
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          width: '2rem',
          height: '2rem',
          borderRadius: '0.375rem',
          bgcolor: 'data-orange-tint',
          boxShadow: `inset 0 0 0 1px ${figVars['border-0']}`,
          color: 'data-orange',
        }}
      >
        <DynamicCapIcon />
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '0.375rem', minWidth: 0 }}>
        <Typography variant="h5" color="fg-1">
          <Trans>This asset has a dynamic borrow cap</Trans>
        </Typography>
        <Typography variant="description" color="fg-3" sx={{ lineHeight: '1.1875rem' }}>
          <Trans>
            The cap rises automatically as borrowing grows, in steps of {dynamicCap.stepPercent}%,
            up to a maximum increase of{' '}
            <FormattedNumber
              value={dynamicCap.maxIncrease}
              compact
              variant="description"
              color="fg-3"
            />{' '}
            {symbol} with a {delay} delay between updates.
          </Trans>{' '}
          <Link
            href={DYNAMIC_BORROW_CAP_LEARN_MORE_URL}
            sx={{
              color: 'fg-1',
              textDecorationLine: 'underline',
              textDecorationStyle: 'dotted',
              textDecorationColor: figVars['fg-4'],
              textUnderlinePosition: 'from-font',
            }}
          >
            <Trans>Learn more</Trans>
          </Link>
        </Typography>
      </Box>
    </Box>
  );
};

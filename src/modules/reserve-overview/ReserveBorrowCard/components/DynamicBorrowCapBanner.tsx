import { Trans } from '@lingui/macro';
import { Box, Typography } from '@mui/material';
import { DynamicCapIcon } from 'src/components/icons/DynamicCapIcon';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Link } from 'src/components/primitives/Link';
import {
  DYNAMIC_BORROW_CAP_LEARN_MORE_URL,
  DynamicBorrowCap,
  getStepPercent,
} from 'src/utils/dynamicBorrowCap';
import { figSurfaceShadow, figVars } from 'src/utils/figmaColors';
import { formatDuration } from 'src/utils/formatDuration';

interface DynamicBorrowCapBannerProps {
  dynamicCap: DynamicBorrowCap;
  symbol: string;
}

export const DynamicBorrowCapBanner = ({ dynamicCap, symbol }: DynamicBorrowCapBannerProps) => {
  const stepPercent = getStepPercent(dynamicCap);
  const maxIncrease = (
    <FormattedNumber
      value={dynamicCap.maxIncrease.amount.value}
      compact
      variant="description"
      color="fg-3"
      sx={{ lineHeight: 'inherit' }}
    />
  );
  const delay =
    dynamicCap.updateIntervalSeconds !== null
      ? formatDuration(dynamicCap.updateIntervalSeconds * 1000, { adjective: true })
      : null;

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
          {delay ? (
            <Trans>
              The cap rises automatically as borrowing grows, in steps of {stepPercent}%, up to a
              maximum increase of {maxIncrease} {symbol} with a {delay} delay between updates.
            </Trans>
          ) : (
            <Trans>
              The cap rises automatically as borrowing grows, in steps of {stepPercent}%, up to a
              maximum increase of {maxIncrease} {symbol}.
            </Trans>
          )}{' '}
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

import { Trans } from '@lingui/macro';
import { Typography } from '@mui/material';
import { DeFiSaverIcon } from 'src/components/icons/DeFiSaverIcon';

const POWERED_BY_SX = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.5rem',
  mt: '0.5rem',
} as const;

/** The DeFi Saver credit at the bottom of both migration review steps. */
export const V4MigrationPoweredBy = () => (
  <Typography variant="base" color="migration-fg-5" sx={POWERED_BY_SX}>
    <DeFiSaverIcon sx={{ fontSize: '1rem' }} />
    <Trans>Migration powered by DeFi Saver</Trans>
  </Typography>
);

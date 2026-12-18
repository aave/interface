import { ChainId } from '@aave/contract-helpers';
import { Box } from '@mui/material';
import { ReactNode } from 'react';
import { ChainIcon } from 'src/components/ChainIcon';

export const ChainBadge = ({
  chainId,
  size,
  children,
}: {
  chainId: ChainId;
  size: number;
  children: ReactNode;
}) => (
  <Box
    component="span"
    sx={{
      '--size': `${size}px`,
      position: 'relative',
      display: 'inline-flex',
      flexShrink: 0,
      width: 'var(--size)',
      height: 'var(--size)',
    }}
  >
    <Box
      component="span"
      sx={{
        display: 'flex',
        width: '100%',
        height: '100%',
        maskImage:
          'radial-gradient(circle at calc(75% + var(--size) * 0.0417) calc(75% + var(--size) * 0.0417), transparent 0 calc(var(--size) * 0.25 + 1.5px), #000 calc(var(--size) * 0.25 + 1.5px) 100%)',
        maskRepeat: 'no-repeat',
      }}
    >
      {children}
    </Box>
    <Box
      component="span"
      aria-hidden="true"
      sx={{
        zIndex: 1,
        position: 'absolute',
        bottom: 'calc(var(--size) * -0.0417)',
        right: 'calc(var(--size) * -0.0417)',
        width: '50%',
        height: '50%',
        borderRadius: '100%',
      }}
    >
      <ChainIcon chainId={chainId} size="100%" />
    </Box>
  </Box>
);

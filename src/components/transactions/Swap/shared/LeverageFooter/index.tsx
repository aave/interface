import { Box } from '@mui/material';
import { Dispatch, ReactNode, useState } from 'react';
import { AutoResizer } from 'src/components/AutoResizer';
import { PINNED_FOOTER_SX } from 'src/components/transactions/TxActionsWrapper';
import { motion } from 'src/utils/motion';

import { isLeverageHealthFactorLoading, SwapParams, SwapState } from '../../types';
import { SwapPostInputWarnings } from '../../warnings/SwapPostInputWarnings';

const ROOT_SX = {
  ...PINNED_FOOTER_SX,
  bottom: 0,
  display: 'flex',
  flexDirection: 'column',
} as const;

const EDGE = '0.25rem';

const ALERTS_FRAME_SX = { mx: `-${EDGE}`, mb: `-${EDGE}` } as const;

const ALERTS_SX = {
  display: 'flex',
  flexDirection: 'column',
  px: EDGE,
  pb: EDGE,
  '&& > .MuiBox-root': { m: 0 },
  '&&& .MuiAlert-root': {
    mt: '1.5rem',
    mb: 0,
    p: '1rem 1.25rem',
    gap: '0.88rem',
    borderRadius: '0.75rem',
  },
  '&&& .MuiAlert-icon': { width: '2.5rem', height: '2.5rem', p: '0.625rem' },
  '&&& .MuiAlert-icon .MuiSvgIcon-root': { fontSize: '1.25rem' },
  '&&& .MuiAlert-message, &&& .MuiAlertTitle-root': {
    fontSize: '0.875rem',
    lineHeight: '1.1875rem',
  },
} as const;

interface LeverageFooterProps {
  params: SwapParams;
  state: SwapState;
  setState: Dispatch<Partial<SwapState>>;
  alerts?: ReactNode;
  children: ReactNode;
}

export const LeverageFooter = ({
  params,
  state,
  setState,
  alerts,
  children,
}: LeverageFooterProps) => {
  const [settled, setSettled] = useState(state);
  if (settled !== state && !isLeverageHealthFactorLoading(state)) setSettled(state);

  return (
    <Box sx={ROOT_SX}>
      <Box sx={ALERTS_FRAME_SX}>
        <AutoResizer duration={300} ease={motion.easing.standard}>
          <Box sx={ALERTS_SX}>
            {alerts}
            <SwapPostInputWarnings
              key={settled.leverageMultiplier}
              params={params}
              state={settled}
              setState={setState}
            />
          </Box>
        </AutoResizer>
      </Box>
      {children}
    </Box>
  );
};

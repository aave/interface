import { Button } from '@mui/material';
import { ReactNode } from 'react';
import { TxActionsFooter } from 'src/components/transactions/TxActionsWrapper';

const BUTTON_SX = { minHeight: '44px', width: '100%' } as const;

export const InactiveButton = ({ pinned, children }: { pinned?: boolean; children: ReactNode }) => {
  const button = (
    <Button
      variant="contained"
      disabled
      size="large"
      sx={pinned ? BUTTON_SX : { ...BUTTON_SX, marginTop: '20px' }}
      data-cy="actionButton"
    >
      {children}
    </Button>
  );

  return pinned ? <TxActionsFooter>{button}</TxActionsFooter> : button;
};

import { Button, ListItemText, Menu, MenuItem } from '@mui/material';
import { ReactNode, useState } from 'react';
import { DotsHorizontalIcon } from 'src/components/icons/DotsHorizontalIcon';
import { Link } from 'src/components/primitives/Link';
import { SwapClosedReason } from 'src/components/transactions/Swap/hooks/useSwapEligibility';
import { SwapClosedTooltip } from 'src/components/transactions/Swap/shared/SwapClosedTooltip';
import { iconButtonSx } from 'src/utils/buttonStyles';

export interface ExtraAction {
  label: ReactNode;
  icon: ReactNode;
  disabled: boolean;
  /** Explains a disabled swap action on hover. */
  closedReason?: SwapClosedReason;
  /** Makes the item a link; `onClick` still runs. */
  href?: string;
  onClick: () => void;
  'data-cy': string;
}

interface ListItemExtraActionsProps {
  id: string;
  symbol: string;
  actions: ExtraAction[];
  size?: 'small' | 'medium';
  'data-cy': string;
}

/** The "…" button of a dashboard row, with every action other than the main one. */
export const ListItemExtraActions = ({
  id,
  symbol,
  actions,
  size = 'small',
  'data-cy': dataCy,
}: ListItemExtraActionsProps) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const buttonId = `${id}-extra-button`;
  const menuId = `${id}-extra-menu`;

  return (
    <>
      <Button
        id={buttonId}
        sx={{ ...iconButtonSx, flexShrink: 0 }}
        size={size}
        variant="tertiary"
        onClick={(event) => setAnchorEl(event.currentTarget)}
        aria-label="More actions"
        aria-controls={open ? menuId : undefined}
        aria-haspopup="true"
        aria-expanded={open ? 'true' : undefined}
        data-cy={dataCy}
      >
        <DotsHorizontalIcon sx={{ fontSize: 20, color: 'fg-3' }} />
      </Button>
      <Menu
        id={menuId}
        anchorEl={anchorEl}
        open={open}
        MenuListProps={{ 'aria-labelledby': buttonId, sx: { py: 0 } }}
        onClose={() => setAnchorEl(null)}
        keepMounted={true}
        PaperProps={{ sx: { minWidth: '120px', py: 0 } }}
      >
        {actions.map((action) => (
          <SwapClosedTooltip
            key={action['data-cy']}
            reason={action.closedReason}
            symbol={symbol}
            fullWidth
          >
            <MenuItem
              sx={{ gap: 2 }}
              disabled={action.disabled}
              {...(action.href && { component: Link, href: action.href })}
              onClick={() => {
                setAnchorEl(null);
                action.onClick();
              }}
              data-cy={action['data-cy']}
            >
              {action.icon}
              <ListItemText>{action.label}</ListItemText>
            </MenuItem>
          </SwapClosedTooltip>
        ))}
      </Menu>
    </>
  );
};

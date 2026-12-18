import { Trans } from '@lingui/macro';
import { Box, ButtonBase, Skeleton, Theme, Typography } from '@mui/material';
import { SystemStyleObject } from '@mui/system';
import { ReactNode } from 'react';
import { InfoCircleIcon } from 'src/components/icons/InfoCircleIcon';
import { TextWithTooltip } from 'src/components/TextWithTooltip';
import { edgeLine, scrollEdgeVisibility } from 'src/utils/edges';
import { figVars } from 'src/utils/figmaColors';
import { insetHighlightActive, insetHighlightBase } from 'src/utils/insetHighlight';

const LIST_PAD_Y = '0.25rem';
const LIST_PAD_X = '0.625rem';
const LIST_GAP = '1rem';

const LIST_SX = {
  display: 'flex',
  flexDirection: 'column',
  gap: LIST_GAP,
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  m: `-${LIST_PAD_Y} -${LIST_PAD_X}`,
  p: `${LIST_PAD_Y} ${LIST_PAD_X}`,
} as const;

const EDGE_SX = {
  ...edgeLine,
  display: 'block',
  flex: 'none',
  position: 'sticky',
  zIndex: 5,
  mx: `-${LIST_PAD_X}`,
} as const;

const SCROLL_EDGES_SX = {
  '&::before': {
    ...EDGE_SX,
    top: `-${LIST_PAD_Y}`,
    mb: `calc(-1px - ${LIST_GAP})`,
    ...scrollEdgeVisibility('top'),
  },
  '&::after': {
    ...EDGE_SX,
    bottom: `-${LIST_PAD_Y}`,
    mt: `calc(-1px - ${LIST_GAP})`,
    ...scrollEdgeVisibility('bottom'),
  },
} as const;

const GROUP_HEADING_SX = {
  fontSize: '0.6875rem',
  fontWeight: 600,
  lineHeight: 1.2,
  textTransform: 'uppercase',
  color: 'fg-3',
} as const;

const GROUP_LABEL_SX = { ...GROUP_HEADING_SX, display: 'block' } as const;

const GROUP_TOOLTIP_WRAPPER = {
  sx: { '& .MuiIconButton-root': { height: 0, transform: 'translateY(-0.5px)' } },
} as const;

const GROUP_HEADER_SX = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '1rem',
  mb: '0.25rem',
} as const;

const INFO_ICON = <InfoCircleIcon />;

const rowSx = (theme: Theme): SystemStyleObject<Theme> => ({
  ...insetHighlightBase({
    theme,
    radius: '0.5rem',
    left: `-${LIST_PAD_X}`,
    right: `-${LIST_PAD_X}`,
  }),
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-start',
  gap: '0.75rem',
  width: '100%',
  height: '4rem',
  textAlign: 'left',
  '&:hover::before, &.Mui-focusVisible::before': insetHighlightActive(
    figVars['table-item-hover-2']
  ),
  '&::after': {
    content: '""',
    position: 'absolute',
    left: '3.5rem',
    right: 0,
    bottom: 0,
    height: '1px',
    backgroundColor: figVars['border-0'],
  },
  '&:last-of-type::after, &:hover::after, &:has(+ :hover)::after': { display: 'none' },
  '&.Mui-disabled': { opacity: 0.5 },
});

const CONTENT_SX = {
  flex: 1,
  minWidth: 0,
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: '0.5rem',
} as const;

const LEFT_SX = { display: 'flex', flexDirection: 'column', gap: '0.375rem', minWidth: 0 } as const;
const RIGHT_SX = { ...LEFT_SX, alignItems: 'flex-end' } as const;

const EMPTY_SX = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '0.5rem',
  py: '3rem',
  textAlign: 'center',
} as const;

export const AssetList = ({
  children,
  scrollEdges,
}: {
  children: ReactNode;
  scrollEdges?: boolean;
}) => <Box sx={[LIST_SX, !!scrollEdges && SCROLL_EDGES_SX]}>{children}</Box>;

export const AssetListGroup = ({
  label,
  tooltip,
  action,
  children,
}: {
  label: ReactNode;
  tooltip?: ReactNode;
  /** On the heading's far end, such as a toggle for what the rows show. */
  action?: ReactNode;
  children: ReactNode;
}) => (
  <Box>
    <Box sx={GROUP_HEADER_SX}>
      {tooltip ? (
        <TextWithTooltip
          component="h3"
          variant="inherit"
          text={label}
          sx={GROUP_HEADING_SX}
          icon={INFO_ICON}
          iconSize={16}
          iconColor="fg-4"
          iconMargin={1.5}
          wrapperProps={GROUP_TOOLTIP_WRAPPER}
        >
          <>{tooltip}</>
        </TextWithTooltip>
      ) : (
        <Typography variant="inherit" component="h3" sx={GROUP_LABEL_SX}>
          {label}
        </Typography>
      )}
      {action}
    </Box>
    {children}
  </Box>
);

export const AssetListItem = ({
  icon,
  left,
  right,
  onClick,
  disabled,
}: {
  icon: ReactNode;
  left: ReactNode;
  right?: ReactNode;
  /** Left out, the row is something to read rather than to press. */
  onClick?: () => void;
  disabled?: boolean;
}) => (
  <ButtonBase
    {...(onClick ? { onClick } : { component: 'div', disableRipple: true, tabIndex: -1 })}
    disabled={disabled}
    sx={onClick ? rowSx : [rowSx, { cursor: 'default' }]}
  >
    {icon}
    <Box sx={CONTENT_SX}>
      <Box sx={LEFT_SX}>{left}</Box>
      {right ? <Box sx={RIGHT_SX}>{right}</Box> : null}
    </Box>
  </ButtonBase>
);

export const AssetListItemSkeleton = () => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: '0.75rem', height: '4rem' }}>
    <Skeleton variant="circular" width={44} height={44} />
    <Box sx={{ ...LEFT_SX, flex: 1 }}>
      <Skeleton variant="rectangular" width={96} height={14} sx={{ borderRadius: '0.25rem' }} />
      <Skeleton variant="rectangular" width={48} height={14} sx={{ borderRadius: '0.25rem' }} />
    </Box>
  </Box>
);

export const AssetListEmpty = ({ query, fallback }: { query: string; fallback?: ReactNode }) => {
  const trimmed = query.trim();

  return (
    <Box sx={EMPTY_SX}>
      <Typography variant="h5" color="fg-1">
        {trimmed ? <Trans>No Results Found for “{trimmed}”</Trans> : fallback}
      </Typography>
      {trimmed && (
        <Typography variant="base" color="fg-3">
          <Trans>Try adjusting your search</Trans>
        </Typography>
      )}
    </Box>
  );
};

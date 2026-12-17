import { Tooltip } from '@mui/material';
import { ReactElement, ReactNode } from 'react';
import { CARD_CLASS, PopperComponent, TOOLTIP_SURFACE_SX } from 'src/components/ContentWithTooltip';
import { darkScheme } from 'src/utils/theme';

type Palette = { vars: { palette: Record<string, string> } };

const SURFACE = { light: 'bg-1', dark: 'bg-3' } as const;
const CARD_PADDING = '5px';
const CARD_RADIUS = '0.75rem';

export const HOVER_CARD_FRAME_SX = {
  ...TOOLTIP_SURFACE_SX,
  display: 'inline-block',
  p: CARD_PADDING,
  borderRadius: CARD_RADIUS,
  textAlign: 'start',
  bgcolor: SURFACE.light,
  ...darkScheme({ bgcolor: SURFACE.dark }),
} as const;

/**
 * The surface a hover card sits on: a thin frame around its panel. Goes on the popper, since the
 * popper's own rule for the tooltip outranks anything set on the tooltip itself.
 */
const popperSx = (side: 'bottom' | 'right') =>
  ({
    // Doubled so these outrank the popper's own card rules, colour included.
    '&&': {
      '--tooltip-surface': (theme: Palette) => theme.vars.palette[SURFACE.light],
      ...darkScheme({
        '--tooltip-surface': (theme: Palette) => theme.vars.palette[SURFACE.dark],
      }),
    },
    '&& .MuiTooltip-tooltip': {
      // The gap to the trigger is a margin inside the popper, so the pointer can cross it to reach
      // the card without leaving the tooltip.
      m: side === 'bottom' ? '12px 0 !important' : '0 12px !important',
      p: CARD_PADDING,
      maxWidth: 'none',
      borderRadius: CARD_RADIUS,
    },
  } as const);

const POPPER_SX = { bottom: popperSx('bottom'), right: popperSx('right') };

/** Where the card sits against its trigger: pulled a little back along the edge it opens from. */
const OFFSET: [number, number] = [-24, 0];

interface HoverCardProps {
  /** The panel shown on hover. `null` keeps the trigger as it is but shows nothing for now. */
  card: ReactNode;
  /** The side of the trigger the card opens on. */
  side?: 'bottom' | 'right';
  children: ReactElement;
}

/** A panel that opens when its trigger is hovered, and stays while the pointer is on the panel. */
export const HoverCard = ({ card, side = 'bottom', children }: HoverCardProps) => (
  <Tooltip
    title={card ?? ''}
    placement={`${side}-start`}
    enterTouchDelay={0}
    disableFocusListener
    PopperComponent={PopperComponent}
    componentsProps={{
      popper: {
        className: CARD_CLASS,
        sx: POPPER_SX[side],
        modifiers: [{ name: 'offset', options: { offset: OFFSET } }],
      },
    }}
  >
    {children}
  </Tooltip>
);

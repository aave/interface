import { keyframes } from '@mui/material';
import { figVars } from 'src/utils/figmaColors';

const edgeIn = keyframes`from { opacity: 0; } to { opacity: 1; }`;
const edgeOut = keyframes`from { opacity: 1; } to { opacity: 0; }`;

/** A hairline marking where content passes under an edge. For a `::before` or `::after`. */
export const edgeLine = {
  content: '""',
  pointerEvents: 'none',
  height: '1px',
  backgroundColor: figVars['border-1'],
} as const;

/**
 * Shows an edge line while its scroll container has more content past `side`. Hidden where scroll
 * timelines are unsupported.
 */
export const scrollEdgeVisibility = (side: 'top' | 'bottom', distance = '1rem') =>
  ({
    opacity: 0,
    '@supports (animation-timeline: scroll())': {
      animationName: `${side === 'top' ? edgeIn : edgeOut}`,
      animationDuration: 'auto',
      animationTimingFunction: 'linear',
      animationFillMode: 'both',
      animationTimeline: 'scroll(nearest block)',
      animationRange: side === 'top' ? `0 ${distance}` : `calc(100% - ${distance}) 100%`,
    },
  } as const);

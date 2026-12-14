import { Box, ButtonBase } from '@mui/material';
import { motion } from 'motion/react';
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { figVars } from 'src/utils/figmaColors';
import { motion as motionTokens } from 'src/utils/motion';

interface ToggleGroupContextValue {
  value: string;
  onValueChange: (value: string) => void;
}

const ToggleGroupContext = createContext<ToggleGroupContextValue | null>(null);

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const HIGHLIGHT_TRANSITION = { duration: 0.1, ease: 'easeInOut' } as const;

const GROUP_PADDING = '0.1875rem';

const GROUP_SX = {
  display: 'inline-flex',
  flexShrink: 0,
  position: 'relative',
  isolation: 'isolate',
  height: '1.75rem',
  p: GROUP_PADDING,
  borderRadius: '0.5rem',
  bgcolor: 'bg-4',
} as const;

const ITEM_SX = {
  height: '100%',
  px: '0.5rem',
  borderRadius: '0.375rem',
  color: 'fg-1',
  fontSize: '0.75rem',
  lineHeight: 1,
  whiteSpace: 'nowrap',
  transition: `opacity ${motionTokens.duration.hover}ms ease-in-out`,
  '&[data-state="on"]': { fontWeight: 500 },
  '&[data-state="off"]': { opacity: 0.3, fontWeight: 400, '&:hover': { opacity: 0.5 } },
  '&.Mui-focusVisible': { opacity: 1, outline: '2px solid', outlineOffset: '-2px' },
} as const;

const HIGHLIGHT_STYLE = {
  position: 'absolute',
  top: GROUP_PADDING,
  bottom: GROUP_PADDING,
  left: 0,
  zIndex: -1,
  borderRadius: '0.375rem',
  backgroundColor: figVars['bg-3'],
} as const;

const LABEL_SX = {
  display: 'inline-flex',
  flexDirection: 'column',
  alignItems: 'center',
  '&::after': {
    content: 'attr(data-label)',
    height: 0,
    overflow: 'hidden',
    visibility: 'hidden',
    pointerEvents: 'none',
    fontWeight: 500,
  },
} as const;

/** A row of mutually exclusive options with a pill that slides to the picked one. */
export const ToggleGroup = ({
  value,
  onValueChange,
  children,
  'aria-label': ariaLabel,
}: {
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
  'aria-label': string;
}) => {
  const groupRef = useRef<HTMLDivElement>(null);
  const [highlight, setHighlight] = useState<{ x: number; width: number }>();

  useIsomorphicLayoutEffect(() => {
    const selected = groupRef.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (selected) setHighlight({ x: selected.offsetLeft, width: selected.offsetWidth });
  }, [value]);

  return (
    <ToggleGroupContext.Provider value={{ value, onValueChange }}>
      <Box ref={groupRef} role="radiogroup" aria-label={ariaLabel} sx={GROUP_SX}>
        {highlight ? (
          <motion.span
            initial={false}
            animate={highlight}
            transition={HIGHLIGHT_TRANSITION}
            style={HIGHLIGHT_STYLE}
          />
        ) : null}
        {children}
      </Box>
    </ToggleGroupContext.Provider>
  );
};

export const ToggleGroupItem = ({ value, children }: { value: string; children: ReactNode }) => {
  const group = useContext(ToggleGroupContext);
  const selected = group?.value === value;

  return (
    <ButtonBase
      role="radio"
      aria-checked={selected}
      data-state={selected ? 'on' : 'off'}
      onClick={() => {
        if (!selected) group?.onValueChange(value);
      }}
      sx={ITEM_SX}
    >
      <Box
        component="span"
        data-label={typeof children === 'string' ? children : undefined}
        sx={LABEL_SX}
      >
        {children}
      </Box>
    </ButtonBase>
  );
};

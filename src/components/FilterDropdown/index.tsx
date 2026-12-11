import { t, Trans } from '@lingui/macro';
import {
  Box,
  ButtonBase,
  InputBase,
  MenuItem,
  MenuList,
  Popover,
  SvgIcon,
  Typography,
} from '@mui/material';
import { AnimatePresence, motion } from 'motion/react';
import { KeyboardEvent, MouseEvent, ReactNode, useState } from 'react';
import { CloseIcon } from 'src/components/icons/CloseIcon';
import { FilterLinesIcon } from 'src/components/icons/FilterLinesIcon';
import { SearchIcon } from 'src/components/icons/SearchIcon';
import { edgeLine, scrollEdgeVisibility } from 'src/utils/edges';
import { figVars } from 'src/utils/figmaColors';
import { motion as motionTokens } from 'src/utils/motion';
import { TextMorph } from 'torph/react';

export interface FilterOption {
  id: string;
  label: string;
  /** Read after the label in a lighter weight, like a token's symbol after its name. */
  trailingLabel?: string;
  icon?: ReactNode;
}

interface FilterDropdownProps {
  /** Names the filter on its trigger and over its options. */
  label: string;
  options: FilterOption[];
  /** The ids picked. Nothing picked filters nothing. */
  selected: string[];
  onChange: (selected: string[]) => void;
  search?: { placeholder: string; emptyMessage: string };
}

const COLOR_TRANSITION = `color ${motionTokens.duration.hover}ms ${motionTokens.easing.standard}`;

const LABEL_CLASS = 'FilterDropdown-label';

const TRIGGER_SX = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.3125rem',
  typography: 'base',
  color: 'fg-3',
  transition: COLOR_TRANSITION,
  '& .MuiSvgIcon-root': { fontSize: '1.125rem', color: 'fg-4', transition: COLOR_TRANSITION },
  [`& .${LABEL_CLASS}`]: { width: 'auto !important' },
  '&[data-active="true"]': { color: 'fg-2' },
  '&:hover, &.Mui-focusVisible, &[aria-expanded="true"]': {
    color: 'fg-1',
    '& .MuiSvgIcon-root': { color: 'fg-1' },
  },
} as const;

const CLEAR_SX = {
  display: 'flex',
  ml: '0.375rem',
  p: '0.125rem',
  borderRadius: '50%',
  color: 'fg-4',
  transition: COLOR_TRANSITION,
  '& .MuiSvgIcon-root': { fontSize: '1.125rem' },
  '&:hover, &.Mui-focusVisible': { color: 'fg-1' },
} as const;

const CLEAR_TRANSITION = { duration: 0.12, ease: motionTokens.bezier.smooth } as const;

const PANEL_INSET = '0.3125rem';

const PAPER_PROPS = {
  sx: {
    width: '17.5rem',
    maxHeight: '20rem',
    mt: '0.625rem',
    borderRadius: '0.75rem',
    backgroundColor: figVars['bg-3'],
    boxShadow: `0 2px 14px 0 ${figVars['shadow-low']}, 0 0 0 1px ${figVars['shadow-stroke-1']}`,
  },
} as const;

const LIST_SX = { p: PANEL_INSET } as const;

const TOP_SX = {
  position: 'sticky',
  top: 0,
  zIndex: 1,
  mx: `-${PANEL_INSET}`,
  mt: `-${PANEL_INSET}`,
  px: PANEL_INSET,
  pt: PANEL_INSET,
  bgcolor: 'bg-3',
  '&::after': {
    ...edgeLine,
    position: 'absolute',
    top: '100%',
    left: PANEL_INSET,
    right: PANEL_INSET,
    ...scrollEdgeVisibility('top'),
  },
} as const;

const SEARCH_ROW_SX = { position: 'relative', mb: '0.3125rem' } as const;

const SEARCH_ICON_SX = {
  position: 'absolute',
  left: '0.375rem',
  top: '0.4375rem',
  fontSize: '1.125rem',
  color: 'fg-4',
  pointerEvents: 'none',
} as const;

const SEARCH_INPUT_SX = {
  width: '100%',
  typography: 'base',
  color: 'fg-1',
  borderBottom: '1px solid',
  borderColor: 'border-1',
  '& .MuiInputBase-input': {
    height: '1.125rem',
    p: '0.4375rem 0.5rem 0.75rem 2rem',
    '&::placeholder': { color: 'fg-4', opacity: 1 },
  },
} as const;

const HEADING_SX = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '1rem',
  p: '0.375rem 0.375rem 0.25rem',
  mb: '0.3125rem',
  color: 'fg-4',
  fontSize: '0.6875rem',
  fontWeight: 600,
  lineHeight: 1.2,
  letterSpacing: '0.00063rem',
  textTransform: 'uppercase',
  userSelect: 'none',
} as const;

const HEADING_ACTION_SX = {
  font: 'inherit',
  letterSpacing: 'inherit',
  textTransform: 'inherit',
  color: 'fg-2',
  transition: COLOR_TRANSITION,
  '&:hover, &.Mui-focusVisible': { color: 'fg-1' },
  '&.Mui-disabled': { color: 'inherit', opacity: 0.4 },
} as const;

const OPTION_SX = {
  gap: '0.5rem',
  p: '0.375rem',
  borderRadius: '0.4375rem',
  '&::before': {
    inset: 0,
    borderRadius: 'inherit',
    transform: 'none',
    transition: 'background-color 50ms ease',
  },
  '&:hover::before, &.Mui-focusVisible::before': {
    backgroundColor: figVars['button-hover-tertiary'],
    transform: 'none',
  },
} as const;

const LABEL_SX = { minWidth: 0 } as const;

const TRAILING_SX = { flexShrink: 0, ml: '-0.125rem' } as const;

const CHECK_SX = {
  fontSize: 20,
  flexShrink: 0,
  '& .ring': {
    fill: 'transparent',
    stroke: figVars['migration-checkbox-border'],
    transition: 'fill 100ms ease, stroke 100ms ease',
  },
  '& .tick': { fill: 'none', opacity: 0, transition: 'opacity 100ms ease' },
  '&[data-checked="true"] .ring': { fill: figVars['purple-1'], stroke: figVars['purple-1'] },
  '&[data-checked="true"] .tick': { opacity: 1 },
} as const;

const CheckCircle = ({ checked }: { checked: boolean }) => (
  <SvgIcon viewBox="0 0 20 20" data-checked={checked} sx={CHECK_SX}>
    <path
      className="ring"
      d="M10 1C14.9706 1 19 5.02944 19 10C18.9999 14.9705 14.9705 19 10 19C5.02948 19 1.00007 14.9705 1 10C1 5.02944 5.02944 1 10 1Z"
      strokeWidth="1.5"
    />
    <path
      className="tick"
      d="M6 10.45L8.51608 13.2L14 7.19995"
      stroke="white"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </SvgIcon>
);

const EMPTY_SX = { py: '1.5rem', px: '0.5rem', textAlign: 'center' } as const;

const LIST_KEYS = ['ArrowDown', 'ArrowUp', 'Escape', 'Tab'];

const matches = (option: FilterOption, term: string) =>
  !term ||
  option.label.toLowerCase().includes(term) ||
  !!option.trailingLabel?.toLowerCase().includes(term);

/** A filter as a quiet trigger that opens its options as ticked rows. */
export const FilterDropdown = ({
  label,
  options,
  selected,
  onChange,
  search,
}: FilterDropdownProps) => {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const open = !!anchorEl;
  const active = selected.length > 0;
  const term = query.trim().toLowerCase();
  const visible = options.filter((option) => matches(option, term));

  const openMenu = (event: MouseEvent<HTMLElement>) => {
    setQuery('');
    setAnchorEl(event.currentTarget);
  };

  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);

  const close = () => setAnchorEl(null);

  const keepTyping = (event: KeyboardEvent) => {
    if (!LIST_KEYS.includes(event.key)) event.stopPropagation();
  };

  const closeOnTab = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    close();
  };

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', alignSelf: 'flex-start' }}>
      <ButtonBase
        onClick={openMenu}
        aria-haspopup="true"
        aria-expanded={open}
        data-active={active}
        sx={TRIGGER_SX}
      >
        <FilterLinesIcon />
        <TextMorph className={LABEL_CLASS}>
          {active ? `${label} (${selected.length})` : label}
        </TextMorph>
      </ButtonBase>
      <AnimatePresence initial={false}>
        {active && (
          <motion.div
            key="clear"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={CLEAR_TRANSITION}
            style={{ display: 'flex' }}
          >
            <ButtonBase
              aria-label={t`Clear ${label} filter`}
              onClick={() => onChange([])}
              sx={CLEAR_SX}
            >
              <CloseIcon />
            </ButtonBase>
          </motion.div>
        )}
      </AnimatePresence>

      <Popover
        anchorEl={anchorEl}
        open={open}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: PAPER_PROPS }}
      >
        <MenuList disablePadding autoFocusItem={!search} onKeyDown={closeOnTab} sx={LIST_SX}>
          <Box sx={TOP_SX}>
            {search ? (
              <Box sx={SEARCH_ROW_SX}>
                <SearchIcon sx={SEARCH_ICON_SX} />
                <InputBase
                  autoFocus
                  value={query}
                  placeholder={search.placeholder}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={keepTyping}
                  inputProps={{ 'aria-label': search.placeholder }}
                  sx={SEARCH_INPUT_SX}
                />
              </Box>
            ) : null}
            <Box sx={HEADING_SX}>
              <span>{label}</span>
              <ButtonBase disabled={!active} onClick={() => onChange([])} sx={HEADING_ACTION_SX}>
                <Trans>Clear</Trans>
              </ButtonBase>
            </Box>
          </Box>
          {visible.map((option) => {
            const checked = selected.includes(option.id);
            return (
              <MenuItem
                key={option.id}
                onClick={() => toggle(option.id)}
                role="menuitemcheckbox"
                aria-checked={checked}
                sx={OPTION_SX}
              >
                <CheckCircle checked={checked} />
                {option.icon}
                <Typography variant="h5" color="fg-1" noWrap sx={LABEL_SX}>
                  {option.label}
                </Typography>
                {option.trailingLabel ? (
                  <Typography variant="base" color="fg-3" noWrap sx={TRAILING_SX}>
                    {option.trailingLabel}
                  </Typography>
                ) : null}
              </MenuItem>
            );
          })}
          {search && visible.length === 0 ? (
            <Typography variant="base" color="fg-3" sx={EMPTY_SX}>
              {search.emptyMessage}
            </Typography>
          ) : null}
        </MenuList>
      </Popover>
    </Box>
  );
};

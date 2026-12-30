import { Box, SxProps, Theme } from '@mui/material';
import { ReactNode, useRef, useState } from 'react';

const ROOT_SX = {
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
  typography: 'h5',
  fontSize: { xs: 16, sm: 14 },
  cursor: 'text',
} as const;

const MIRROR_WRAP_SX = { position: 'relative' } as const;
const MIRROR_SX = { visibility: 'hidden', whiteSpace: 'pre', pr: '1px' } as const;

const INPUT_SX = {
  position: 'absolute',
  top: 0,
  left: 0,
  width: '100%',
  height: '100%',
  m: 0,
  p: 0,
  border: 'none',
  background: 'none',
  color: 'inherit',
  font: 'inherit',
  '&:focus': { outline: 'none' },
  '&::placeholder': { color: 'fg-4', opacity: 1 },
} as const;

export const decimalsOf = (step: number) => (String(step).split('.')[1] ?? '').length;

interface ValueInputProps {
  value?: number;
  min: number;
  max: number;
  step: number;
  unit?: ReactNode;
  disabled?: boolean;
  onCommit: (value: number) => void;
  sx?: SxProps<Theme>;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

export const ValueInput = ({
  value,
  min,
  max,
  step,
  unit,
  disabled,
  onCommit,
  sx,
  ...aria
}: ValueInputProps) => {
  const decimals = decimalsOf(step);
  const [draft, setDraft] = useState<string | null>(null);
  const discarding = useRef(false);
  const shown = draft ?? value?.toFixed(decimals) ?? '';
  const placeholder = value === undefined ? '—' : '0';

  const commitDraft = () => {
    if (discarding.current) {
      discarding.current = false;
      return;
    }
    if (draft === null) return;
    setDraft(null);
    const typed = Number(draft.trim().replace(',', '.'));
    if (draft.trim() === '' || !Number.isFinite(typed)) return;
    const stepped = Number((Math.round(typed / step) * step).toFixed(decimals));
    onCommit(Math.min(Math.max(stepped, min), max));
  };

  return (
    <Box component="label" sx={[ROOT_SX, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Box sx={MIRROR_WRAP_SX}>
        <Box component="span" aria-hidden sx={MIRROR_SX}>
          {shown || placeholder}
        </Box>
        <Box
          component="input"
          {...aria}
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder}
          disabled={disabled}
          value={shown}
          onChange={(event) => {
            const pattern = decimals ? new RegExp(`^\\d*(?:[.,]\\d{0,${decimals}})?$`) : /^\d*$/;
            if (pattern.test(event.target.value)) setDraft(event.target.value);
          }}
          onFocus={(event) => event.target.select()}
          onBlur={commitDraft}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
            if (event.key === 'Escape') {
              event.stopPropagation();
              discarding.current = true;
              setDraft(null);
              event.currentTarget.blur();
            }
          }}
          sx={INPUT_SX}
        />
      </Box>
      {unit}
    </Box>
  );
};

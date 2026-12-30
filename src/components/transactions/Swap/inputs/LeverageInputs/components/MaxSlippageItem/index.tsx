import { t, Trans } from '@lingui/macro';
import { Box, ButtonBase } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { DescriptionItem } from 'src/components/DynamicCard/DescriptionItem';
import { ValueInput } from 'src/components/ValueInput';
import { motion } from 'src/utils/motion';
import { darkScheme } from 'src/utils/theme';

const SHELL_SX = {
  display: 'inline-flex',
  alignItems: 'center',
  height: '2rem',
  p: '0.125rem',
  borderRadius: '62.4375rem',
  bgcolor: 'bg-4',
} as const;

const AUTO_SX = {
  height: '1.75rem',
  px: '0.625rem',
  borderRadius: '62.4375rem',
  typography: 'h5',
  color: 'fg-3',
  transition: `color ${motion.duration.hover}ms ${motion.easing.standard}`,
  '&:hover': { color: 'fg-1' },
  '&.Mui-focusVisible': { outline: '2px solid currentColor', outlineOffset: '-2px' },
} as const;

const AUTO_ACTIVE_SX = {
  ...AUTO_SX,
  color: 'fg-1',
  bgcolor: 'bg-3',
  ...darkScheme({ bgcolor: 'bg-5' }),
} as const;

const VALUE_SX = {
  height: '1.75rem',
  pl: '0.5rem',
  pr: '0.625rem',
  color: 'fg-1',
  '&:focus-within': { color: 'fg-1' },
} as const;

const AUTO_VALUE_SX = { ...VALUE_SX, color: 'fg-3' } as const;

const LABEL = <Trans>Slippage</Trans>;
const TOOLTIP = <Trans>The maximum price movement you are willing to accept for this order</Trans>;

const PERCENT = (
  <Box component="span" sx={{ color: 'fg-4' }}>
    %
  </Box>
);

interface MaxSlippageItemProps {
  slippage: string;
  autoSlippage: string;
  disabled?: boolean;
  onChange: (slippage: string) => void;
}

export const MaxSlippageItem = ({
  slippage,
  autoSlippage,
  disabled,
  onChange,
}: MaxSlippageItemProps) => {
  const [custom, setCustom] = useState(
    autoSlippage && slippage !== autoSlippage ? slippage : undefined
  );
  const lastAuto = useRef(autoSlippage);
  if (autoSlippage) lastAuto.current = autoSlippage;
  const auto = custom === undefined;
  const shown = custom ?? lastAuto.current;

  useEffect(() => {
    if (custom !== undefined && Number(slippage) !== Number(custom)) onChange(custom);
  }, [slippage]);

  return (
    <DescriptionItem
      label={LABEL}
      labelTooltip={TOOLTIP}
      iconMargin={1.5}
      value={
        <Box sx={SHELL_SX} data-cy="leverageSlippage">
          <ButtonBase
            aria-pressed={auto}
            disabled={disabled}
            onClick={() => {
              setCustom(undefined);
              if (autoSlippage) onChange(autoSlippage);
            }}
            sx={auto ? AUTO_ACTIVE_SX : AUTO_SX}
          >
            <Trans>Auto</Trans>
          </ButtonBase>
          <ValueInput
            value={shown === '' ? undefined : Number(shown)}
            min={0}
            max={100}
            step={0.01}
            unit={PERCENT}
            disabled={disabled || !autoSlippage}
            aria-label={t`Slippage`}
            onCommit={(next) => {
              const value = String(next);
              setCustom(value);
              if (value !== slippage) onChange(value);
            }}
            sx={auto ? AUTO_VALUE_SX : VALUE_SX}
          />
        </Box>
      }
    />
  );
};

import { Trans } from '@lingui/macro';
import { Box, ButtonBase, Typography } from '@mui/material';
import { ReactNode } from 'react';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { TokenIcon } from 'src/components/primitives/TokenIcon';
import { darkScheme } from 'src/utils/theme';

export interface AssetBreakdownItem {
  symbol: string;
  name?: string;
  iconSymbol: string;
  /** This asset's part of the whole, 0 to 1. */
  share: number;
  usd: number;
}

interface AssetBreakdownCardProps {
  title: ReactNode;
  description?: ReactNode;
  /** Largest first. */
  assets: AssetBreakdownItem[];
  /** How many assets are listed before the rest are left to `onShowAll`. */
  max?: number;
  /** Asked for by the button under the list, which offers the assets past `max`. */
  onShowAll?: () => void;
}

const MAX_ASSETS = 10;

/**
 * The tooltip surface the card sits on: a thin frame around the panel of rows. Goes on the popper,
 * since the popper's own rule for the tooltip outranks anything set on the tooltip itself.
 */
export const ASSET_BREAKDOWN_POPPER_SX = {
  // Doubled so these outrank the popper's own card rules, colour included.
  '&&': {
    '--tooltip-surface': (theme: { vars: { palette: Record<string, string> } }) =>
      theme.vars.palette['bg-1'],
    ...darkScheme({
      '--tooltip-surface': (theme: { vars: { palette: Record<string, string> } }) =>
        theme.vars.palette['bg-3'],
    }),
  },
  '&& .MuiTooltip-tooltip': {
    // The gap to the icons is a margin inside the popper, so the pointer can cross it to reach
    // the card without leaving the tooltip.
    m: '12px 0 !important',
    p: '5px',
    maxWidth: 'none',
    borderRadius: '0.75rem',
  },
} as const;

/** Where the card sits against the icons: pulled a little to the left. */
export const ASSET_BREAKDOWN_OFFSET: [number, number] = [-24, 0];

const CARD_SX = { display: 'flex', flexDirection: 'column', width: '16.75rem' } as const;

const HEAD_SX = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.375rem',
  py: '0.625rem',
  pl: '0.5rem',
  pr: '0.325rem',
} as const;

const DESCRIPTION_SX = {
  display: 'block',
  pt: '0.5rem',
  pb: '0.125rem',
  fontSize: '0.75rem',
  lineHeight: 1.35,
  letterSpacing: 0,
  textWrap: 'pretty',
} as const;

const LIST_SX = {
  display: 'flex',
  flexDirection: 'column',
  m: 0,
  px: '0.25rem',
  py: 0,
  listStyle: 'none',
  borderRadius: '0.4375rem',
  bgcolor: 'bg-3',
  ...darkScheme({ bgcolor: 'bg-4' }),
} as const;

const ROW_SX = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  minWidth: 0,
  px: '0.25rem',
  py: '0.5rem',
  lineHeight: 1.35,
} as const;

const MORE_SX = {
  justifyContent: 'space-between',
  gap: '0.5rem',
  width: '100%',
  height: '2rem',
  mt: '4px',
  p: '0.5rem',
  borderRadius: '0.4375rem',
  typography: 'h5',
  lineHeight: 1,
  color: 'fg-1',
  bgcolor: 'bg-3',
  transition: 'background-color 0.2s ease-in-out',
  '&:hover': { bgcolor: 'selected' },
} as const;

/** Two arrows pulling apart: there is more to open. */
const ExpandIcon = () => (
  <Box
    component="svg"
    width={20}
    height={20}
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden
    sx={{ display: 'block', flexShrink: 0, color: 'fg-3' }}
  >
    <path
      d="M8.5 8.5L3.75 3.75M3.75 3.75V8M3.75 3.75H8"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M11.5001 11.5001L16.2354 16.2354M16.2354 16.2354L16.2354 12.0001M16.2354 16.2354L12 16.2354"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Box>
);

/**
 * What a stack of asset icons stands for, spelled out: each asset with its share and value.
 * Made for a tooltip on `ASSET_BREAKDOWN_SURFACE_SX`.
 */
export const AssetBreakdownCard = ({
  title,
  description,
  assets,
  max = MAX_ASSETS,
  onShowAll,
}: AssetBreakdownCardProps) => {
  const hidden = Math.max(assets.length - max, 0);

  return (
    // The card can sit over a clickable parent, which a click in it should not reach.
    <Box sx={CARD_SX} onClick={(event) => event.stopPropagation()}>
      <Box sx={HEAD_SX}>
        <Typography variant="h5" color="fg-1">
          {title}
        </Typography>
        {description ? (
          <Typography variant="base" color="fg-3" sx={DESCRIPTION_SX}>
            {description}
          </Typography>
        ) : null}
      </Box>
      <Box component="ul" sx={LIST_SX}>
        {assets.slice(0, max).map((asset) => (
          <Box component="li" key={asset.symbol} sx={ROW_SX}>
            <TokenIcon symbol={asset.iconSymbol} sx={{ fontSize: 20, flexShrink: 0 }} />
            <Typography variant="base" color="fg-1" noWrap sx={{ lineHeight: 'inherit' }}>
              {asset.symbol}
            </Typography>
            <FormattedNumber
              value={asset.share}
              percent
              variant="base"
              color="fg-3"
              sx={{ flexShrink: 0 }}
            />
            <FormattedNumber
              value={asset.usd}
              symbol="USD"
              compact
              variant="h5"
              color="fg-1"
              sx={{ ml: 'auto', flexShrink: 0 }}
            />
          </Box>
        ))}
      </Box>
      {hidden > 0 && onShowAll ? (
        <ButtonBase
          onClick={(event) => {
            event.stopPropagation();
            onShowAll();
          }}
          sx={MORE_SX}
        >
          <span>
            <Trans>Show {hidden} more</Trans>
          </span>
          <ExpandIcon />
        </ButtonBase>
      ) : null}
    </Box>
  );
};

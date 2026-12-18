import { t, Trans } from '@lingui/macro';
import { Box, ButtonBase, SxProps, Theme, Typography } from '@mui/material';
import { ReactNode } from 'react';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { TokenIcon } from 'src/components/primitives/TokenIcon';
import { ToggleGroup, ToggleGroupItem } from 'src/components/ToggleGroup';
import { darkScheme } from 'src/utils/theme';

/** Fractions, 0.85 for 85%. The same value twice reads as one. */
export interface CollateralFactorRange {
  lowest: number;
  highest: number;
}

export type ExposureMode = 'assets' | 'cf';

export interface AssetBreakdownItem {
  symbol: string;
  name?: string;
  iconSymbol: string;
  /** This asset's part of the whole, 0 to 1. Left out, the row shows the value alone. */
  share?: number;
  usd: number;
  /** Read in the CF view. An asset without one shows a dash there. */
  collateralFactorRange?: CollateralFactorRange;
}

interface AssetBreakdownCardProps {
  title: ReactNode;
  /** What the assets add up to, across from the title. */
  total?: number;
  description?: ReactNode;
  /** Largest first. */
  assets: AssetBreakdownItem[];
  /** How many assets are listed before the rest are left to `onShowAll`. */
  max?: number;
  /** Asked for by the button under the list, which offers the assets past `max`. */
  onShowAll?: () => void;
  /** The toggle shows once any asset has a CF, in place of the total. */
  mode: ExposureMode;
  onModeChange: (mode: ExposureMode) => void;
}

const MAX_ASSETS = 10;

const CARD_SX = { display: 'flex', flexDirection: 'column', width: '16.75rem' } as const;

const HEAD_SX = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.375rem',
  py: '0.625rem',
  pl: '0.5rem',
  pr: '0.325rem',
} as const;

const TITLE_ROW_SX = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '1rem',
} as const;

const TITLE_ROW_WITH_TOGGLE_SX = { ...TITLE_ROW_SX, mr: '-0.325rem' } as const;

const FACTOR_SX = { ml: 'auto', flexShrink: 0 } as const;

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

export const COLLATERAL_FACTOR_DESCRIPTION = (
  <Trans>
    Collateral factor is the percentage of the asset&apos;s value that can be used as collateral.
  </Trans>
);

export const hasCollateralFactors = (assets: AssetBreakdownItem[]) =>
  assets.some((asset) => asset.collateralFactorRange !== undefined);

const factorDecimals = (value: number) => {
  const hundredths = Math.round(value * 10000);
  return hundredths % 100 === 0 ? 0 : hundredths % 10 === 0 ? 1 : 2;
};

const factor = (value: number) => (
  <FormattedNumber
    value={value}
    percent
    visibleDecimals={factorDecimals(value)}
    variant="inherit"
  />
);

const TOGGLE_SLOT_SX = { display: 'flex', alignItems: 'center', height: 0 } as const;

export const CollateralFactorValue = ({
  range,
  sx,
}: {
  range?: CollateralFactorRange;
  sx?: SxProps<Theme>;
}) => {
  const value = !range ? undefined : Math.round(range.lowest * 10000) ===
    Math.round(range.highest * 10000) ? (
    factor(range.lowest)
  ) : (
    <>
      {factor(range.lowest)} – {factor(range.highest)}
    </>
  );

  return (
    <Typography component="span" variant="base" color="fg-3" noWrap sx={sx}>
      {value ? <Trans>CF {value}</Trans> : '-'}
    </Typography>
  );
};

export const ExposureToggle = ({
  mode,
  onModeChange,
}: {
  mode: ExposureMode;
  onModeChange: (mode: ExposureMode) => void;
}) => (
  <Box sx={TOGGLE_SLOT_SX}>
    <ToggleGroup
      value={mode}
      onValueChange={(next) => onModeChange(next as ExposureMode)}
      aria-label={t`Asset values or collateral factor`}
    >
      <ToggleGroupItem value="assets">{t`Assets`}</ToggleGroupItem>
      <ToggleGroupItem value="cf">{t`CF`}</ToggleGroupItem>
    </ToggleGroup>
  </Box>
);

/**
 * What a stack of asset icons stands for, spelled out: each asset with its share and value, or its
 * collateral factor. Made for a `HoverCard`.
 */
export const AssetBreakdownCard = ({
  title,
  total,
  description,
  assets,
  max = MAX_ASSETS,
  onShowAll,
  mode,
  onModeChange,
}: AssetBreakdownCardProps) => {
  const hidden = Math.max(assets.length - max, 0);
  const toggle = hasCollateralFactors(assets);
  const factors = toggle && mode === 'cf';
  const shownDescription = factors ? COLLATERAL_FACTOR_DESCRIPTION : description;

  return (
    // The card can sit over a clickable parent, which a click in it should not reach.
    <Box sx={CARD_SX} onClick={(event) => event.stopPropagation()}>
      <Box sx={HEAD_SX}>
        <Box sx={toggle ? TITLE_ROW_WITH_TOGGLE_SX : TITLE_ROW_SX}>
          <Typography variant="h5" color="fg-1">
            {title}
          </Typography>
          {toggle ? (
            <ExposureToggle mode={mode} onModeChange={onModeChange} />
          ) : total !== undefined ? (
            <FormattedNumber value={total} symbol="USD" compact variant="h5" color="fg-1" />
          ) : null}
        </Box>
        {shownDescription ? (
          <Typography variant="base" color="fg-3" sx={DESCRIPTION_SX}>
            {shownDescription}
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
            {factors ? (
              <CollateralFactorValue range={asset.collateralFactorRange} sx={FACTOR_SX} />
            ) : (
              <>
                {asset.share !== undefined ? (
                  <FormattedNumber
                    value={asset.share}
                    percent
                    variant="base"
                    color="fg-3"
                    sx={{ flexShrink: 0 }}
                  />
                ) : null}
                <FormattedNumber
                  value={asset.usd}
                  symbol="USD"
                  compact
                  variant="h5"
                  color="fg-1"
                  sx={{ ml: 'auto', flexShrink: 0 }}
                />
              </>
            )}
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

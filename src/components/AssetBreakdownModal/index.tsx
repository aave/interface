import { Box, Typography } from '@mui/material';
import { ReactNode, useState } from 'react';
import {
  AssetBreakdownItem,
  COLLATERAL_FACTOR_DESCRIPTION,
  CollateralFactorValue,
  ExposureMode,
  ExposureToggle,
  hasCollateralFactors,
} from 'src/components/AssetBreakdownCard';
import {
  AssetList,
  AssetListEmpty,
  AssetListGroup,
  AssetListItem,
} from 'src/components/AssetListItem';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { TokenIcon } from 'src/components/primitives/TokenIcon';
import { SearchInput } from 'src/components/SearchInput';
import { SelectModal } from 'src/components/SelectModal';

interface AssetBreakdownModalProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  title: ReactNode;
  /** Heads the list, naming what the assets are. */
  label: ReactNode;
  /** Largest first. */
  assets: AssetBreakdownItem[];
  searchPlaceholder: string;
  /** The card's description, behind the heading's ⓘ while the Assets | CF toggle shows. */
  description?: ReactNode;
  mode: ExposureMode;
  onModeChange: (mode: ExposureMode) => void;
}

const SEARCH_SX = { width: '100%', flexShrink: 0 } as const;

const FIGURES_SX = { display: 'flex', alignItems: 'center', gap: '0.5rem' } as const;

const matches = (asset: AssetBreakdownItem, term: string) =>
  !term || [asset.symbol, asset.name ?? ''].some((word) => word.toLowerCase().includes(term));

const Assets = ({
  label,
  assets,
  searchPlaceholder,
  description,
  mode,
  onModeChange,
}: Omit<AssetBreakdownModalProps, 'open' | 'setOpen' | 'title'>) => {
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const visible = assets.filter((asset) => matches(asset, term));
  const toggle = hasCollateralFactors(assets);
  const factors = toggle && mode === 'cf';

  return (
    <>
      <SearchInput
        size="large"
        placeholder={searchPlaceholder}
        onSearchTermChange={setQuery}
        wrapperSx={SEARCH_SX}
      />
      <AssetList scrollEdges>
        {visible.length ? (
          <AssetListGroup
            label={label}
            tooltip={toggle ? (factors ? COLLATERAL_FACTOR_DESCRIPTION : description) : undefined}
            action={toggle ? <ExposureToggle mode={mode} onModeChange={onModeChange} /> : undefined}
          >
            {visible.map((asset) => (
              <AssetListItem
                key={asset.symbol}
                icon={<TokenIcon symbol={asset.iconSymbol} sx={{ fontSize: 44, flexShrink: 0 }} />}
                left={
                  <>
                    <Typography component="span" variant="h5" color="fg-1" noWrap>
                      {asset.symbol}
                    </Typography>
                    {asset.name ? (
                      <Typography component="span" variant="base" color="fg-3" noWrap>
                        {asset.name}
                      </Typography>
                    ) : null}
                  </>
                }
                right={
                  factors ? (
                    <CollateralFactorValue range={asset.collateralFactorRange} />
                  ) : (
                    <Box component="span" sx={FIGURES_SX}>
                      <FormattedNumber
                        component="span"
                        value={asset.usd}
                        symbol="USD"
                        compact
                        variant="base"
                        color="fg-1"
                      />
                      {asset.share !== undefined ? (
                        <FormattedNumber
                          component="span"
                          value={asset.share}
                          percent
                          variant="base"
                          color="fg-3"
                        />
                      ) : null}
                    </Box>
                  )
                }
              />
            ))}
          </AssetListGroup>
        ) : null}
        {term && visible.length === 0 ? <AssetListEmpty query={query} /> : null}
      </AssetList>
    </>
  );
};

/** Every asset of a breakdown, to search through: where a card's "Show more" leads. */
export const AssetBreakdownModal = ({
  open,
  setOpen,
  title,
  ...list
}: AssetBreakdownModalProps) => (
  // The modal is drawn elsewhere, but a click in it still climbs to whatever holds this, which
  // may be a card that is itself pressed.
  <Box sx={{ display: 'contents' }} onClick={(event) => event.stopPropagation()}>
    <SelectModal open={open} setOpen={setOpen} title={title}>
      <Assets {...list} />
    </SelectModal>
  </Box>
);

import { Box, Button } from '@mui/material';
import { ReactNode, useState } from 'react';
import { DescriptionItem } from 'src/components/DynamicCard/DescriptionItem';
import { ChevronUpDownIcon } from 'src/components/icons/ChevronUpDownIcon';
import { TokenIcon } from 'src/components/primitives/TokenIcon';
import { SelectAssetModal } from 'src/components/SelectAssetModal';

import { SwappableToken, usdValue } from '../../../../types';

const ASSET_SX = { display: 'inline-flex', alignItems: 'center', gap: '0.375rem' } as const;

const PILL_FILL = { backgroundColor: 'bg-4', boxShadow: 'none' } as const;

const PILL_SX = {
  ...PILL_FILL,
  '&:hover, &.Mui-focusVisible, &[aria-expanded="true"], &.Mui-disabled': PILL_FILL,
  typography: 'h5',
  letterSpacing: 'normal',
  color: 'fg-1',
  gap: '0.125rem',
  minWidth: 0,
  pl: '0.375rem',
  pr: '0.4375rem',
  borderRadius: '62.4375rem',
} as const;

const CHEVRON = (
  <ChevronUpDownIcon
    sx={{ fontSize: '1rem', color: 'fg-chevron', '& path': { strokeWidth: 1.6875 } }}
  />
);

const toAsset = (token: SwappableToken) => ({
  id: token.addressToSwap,
  token,
  symbol: token.symbol,
  name: token.name || token.symbol,
  iconSymbol: token.iconSymbol,
  balance: token.balance,
  balanceUSD: usdValue(token),
});

const toBorrowable = (token: SwappableToken) => ({
  ...toAsset(token),
  apy: Number(token.variableBorrowAPY ?? 0),
});

interface AssetPickerItemProps {
  label: ReactNode;
  labelTooltip: ReactNode;
  token: SwappableToken;
  assets: SwappableToken[];
  assetsLabel: ReactNode;
  otherAssets?: SwappableToken[];
  otherAssetsLabel?: ReactNode;
  borrow?: boolean;
  title: ReactNode;
  pickLabel: string;
  disabled?: boolean;
  onSelect: (token: SwappableToken) => void;
}

export const AssetPickerItem = ({
  label,
  labelTooltip,
  token,
  assets,
  assetsLabel,
  otherAssets = [],
  otherAssetsLabel,
  borrow,
  title,
  pickLabel,
  disabled,
  onSelect,
}: AssetPickerItemProps) => {
  const [open, setOpen] = useState(false);
  const toOption = borrow ? toBorrowable : toAsset;

  const asset = (
    <Box
      component="span"
      sx={ASSET_SX}
      data-cy={`assetsSelectedOption_${token.symbol.toUpperCase()}`}
    >
      <TokenIcon symbol={token.iconSymbol ?? token.symbol} sx={{ fontSize: '1.25rem' }} />
      {token.symbol}
    </Box>
  );

  if (
    [...assets, ...otherAssets].every(({ addressToSwap }) => addressToSwap === token.addressToSwap)
  ) {
    return (
      <DescriptionItem label={label} labelTooltip={labelTooltip} iconMargin={1.5} value={asset} />
    );
  }

  return (
    <>
      <DescriptionItem
        label={label}
        labelTooltip={labelTooltip}
        iconMargin={1.5}
        value={
          <Button
            variant="tertiary"
            size="small"
            disabled={disabled}
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            aria-label={pickLabel}
            sx={PILL_SX}
            data-cy="assetSelect"
          >
            {asset}
            {CHEVRON}
          </Button>
        }
      />
      <SelectAssetModal
        open={open}
        setOpen={setOpen}
        title={title}
        supportedLabel={assetsLabel}
        supportedAssets={assets.map(toOption)}
        otherLabel={otherAssetsLabel}
        otherAssets={otherAssets.map(toOption)}
        onSelect={(picked) => {
          setOpen(false);
          onSelect(picked.token);
        }}
      />
    </>
  );
};

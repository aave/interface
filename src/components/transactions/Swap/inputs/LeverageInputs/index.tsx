import { valueToBigNumber } from '@aave/math-utils';
import { t, Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { Dispatch } from 'react';
import { DynamicCard } from 'src/components/DynamicCard';
import { DescriptionItem } from 'src/components/DynamicCard/DescriptionItem';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { TokenIcon } from 'src/components/primitives/TokenIcon';

import { getLeveragePriceDifference } from '../../helpers/leverage/priceDifference.helpers';
import { AmountWithFiat } from '../../shared/AmountWithFiat';
import {
  chosenLeverageRates,
  isLeverageQuoteLoading,
  SwappableToken,
  SwapState,
} from '../../types';
import { LeverageMultiplierSelector } from '../shared/LeverageMultiplierSelector';
import { SwapInputState } from '../SwapInputs';
import { AssetPickerItem } from './components/AssetPickerItem';
import { MaxSlippageItem } from './components/MaxSlippageItem';
import { PriceDifferenceItem } from './components/PriceDifferenceItem';

const CARD_SX = {
  borderRadius: '0.75rem',
  py: '0.5rem',
  '--description-item-padding': '0.9375rem 0',
  '--input-range-padding': '0.5rem 1.25rem',
} as const;

const CONTROL_ROW_SX = { '--description-item-padding': '0.9375rem 0 0.875rem' } as const;

const RATE_SX = { display: 'inline-flex', alignItems: 'center', gap: '0.375rem' } as const;
const RATE_ICON_SX = { fontSize: '1.25rem', display: { xs: 'none', xsm: 'flex' } } as const;

const rateDecimals = (rate: number) =>
  rate > 0 && rate < 0.0001 ? Math.ceil(-Math.log10(rate)) + 1 : 4;

const isOwed = (token: SwappableToken) => Number(token.variableBorrows ?? 0) > 0;

const ROWS = {
  collateral: {
    label: <Trans>Collateral</Trans>,
    labelTooltip: <Trans>The supplied asset this leverage buys more of</Trans>,
  },
  debt: {
    label: <Trans>Debt asset</Trans>,
    labelTooltip: (
      <Trans>The asset borrowed against your supply and swapped into more collateral</Trans>
    ),
  },
  borrowing: {
    label: <Trans>Borrowing</Trans>,
    labelTooltip: <Trans>The amount borrowed to reach the chosen multiplier</Trans>,
    iconMargin: 1.5,
  },
  buying: {
    label: <Trans>Buying</Trans>,
    labelTooltip: (
      <Trans>
        The least collateral the borrowed amount buys, after fees and slippage. It is added to your
        supply.
      </Trans>
    ),
    iconMargin: 1.5,
  },
  rate: {
    label: <Trans>Rate</Trans>,
    labelTooltip: <Trans>The exchange rate for this swap</Trans>,
    iconMargin: 1.5,
  },
};

/**
 * A leverage picks its collateral and debt asset and is sized by the multiplier; what it borrows,
 * buys and may lose on the way follows from the quote at that multiplier.
 */
export const LeverageInputs = ({
  state,
  swapState,
  setState,
}: {
  state: SwapState;
  swapState: SwapInputState;
  setState: Dispatch<Partial<SwapState>>;
}) => {
  const collateral = state.sourceToken;
  const debt = state.destinationToken;
  const rates = chosenLeverageRates(state);
  const quote = rates?.backendQuote;
  const loading = isLeverageQuoteLoading(state);
  const sending = state.mainTxState.loading;
  const rate =
    quote && valueToBigNumber(quote.sell.amount.value).gt(0)
      ? valueToBigNumber(quote.buy.amount.value).div(quote.sell.amount.value).toNumber()
      : undefined;

  return (
    <DynamicCard.Inner sx={CARD_SX}>
      <Box sx={CONTROL_ROW_SX}>
        <AssetPickerItem
          {...ROWS.collateral}
          token={collateral}
          assets={swapState.inputAssets}
          assetsLabel={<Trans>Existing Collateral</Trans>}
          title={<Trans>Select Collateral</Trans>}
          pickLabel={t`Collateral: ${collateral.symbol}. Change collateral`}
          disabled={sending}
          onSelect={swapState.handleSelectedInputToken}
        />
      </Box>
      <Box sx={CONTROL_ROW_SX}>
        <AssetPickerItem
          {...ROWS.debt}
          token={debt}
          assets={swapState.outputAssets.filter(isOwed)}
          assetsLabel={<Trans>Existing Debt Asset</Trans>}
          otherAssets={swapState.outputAssets.filter((token) => !isOwed(token))}
          otherAssetsLabel={<Trans>Supported Debt Assets</Trans>}
          borrow
          title={<Trans>Select Debt Asset</Trans>}
          pickLabel={t`Debt asset: ${debt.symbol}. Change debt asset`}
          disabled={sending}
          onSelect={swapState.handleSelectedOutputToken}
        />
      </Box>
      <LeverageMultiplierSelector state={state} setState={setState} />
      <DynamicCard.Divider />
      <DescriptionItem
        {...ROWS.borrowing}
        isLoading={loading}
        value={
          rates && (
            <AmountWithFiat
              symbol={debt.symbol}
              amount={rates.backendQuote.finalSell.amount.value}
              usd={rates.destSpotUSD}
            />
          )
        }
      />
      <DescriptionItem
        {...ROWS.buying}
        isLoading={loading}
        value={
          rates && (
            <AmountWithFiat
              symbol={collateral.symbol}
              amount={rates.backendQuote.finalBuy.amount.value}
              usd={rates.srcSpotUSD}
            />
          )
        }
      />
      <Box sx={CONTROL_ROW_SX}>
        <DescriptionItem
          {...ROWS.rate}
          isLoading={loading}
          value={
            rate === undefined ? undefined : (
              <Box component="span" sx={RATE_SX} data-cy="leverageRate">
                <TokenIcon symbol={debt.iconSymbol ?? debt.symbol} sx={RATE_ICON_SX} />
                <span>1 {debt.symbol}</span>
                <Box component="span" sx={{ color: 'fg-3' }}>
                  =
                </Box>
                <TokenIcon symbol={collateral.iconSymbol ?? collateral.symbol} sx={RATE_ICON_SX} />
                <span>
                  <FormattedNumber
                    component="span"
                    value={rate}
                    visibleDecimals={rateDecimals(rate)}
                    variant="inherit"
                  />{' '}
                  {collateral.symbol}
                </span>
              </Box>
            )
          }
        />
      </Box>
      <Box sx={CONTROL_ROW_SX}>
        <MaxSlippageItem
          slippage={state.slippage}
          autoSlippage={state.autoSlippage}
          disabled={sending}
          onChange={swapState.setSlippage}
        />
      </Box>
      <PriceDifferenceItem
        difference={rates && getLeveragePriceDifference(rates)}
        loading={loading}
      />
    </DynamicCard.Inner>
  );
};

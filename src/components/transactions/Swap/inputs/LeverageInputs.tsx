import { Trans } from '@lingui/macro';
import { Box, Divider } from '@mui/material';
import { Dispatch } from 'react';

import { amountBoxSx } from '../../AssetInput';
import { isLeverageQuoteUnchosen, SwapParams, SwapState } from '../types';
import { SwitchAssetInput } from './primitives/SwapAssetInput';
import { LeverageMultiplierSelector } from './shared/LeverageMultiplierSelector';
import { SwitchRates } from './shared/SwitchRates';
import { SwitchSlippageSelector } from './shared/SwitchSlippageSelector';
import { SwapInputState } from './SwapInputs';

/**
 * A leverage picks its collateral and debt asset and is sized by the multiplier; the amounts it
 * buys and borrows show in the details.
 */
export const LeverageInputs = ({
  params,
  state,
  swapState,
  setState,
}: {
  params: SwapParams;
  state: SwapState;
  swapState: SwapInputState;
  setState: Dispatch<Partial<SwapState>>;
}) => (
  <>
    <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: -2, mb: '0.5rem' }}>
      <SwitchSlippageSelector
        slippageValidation={state.slippageValidation}
        slippage={state.slippage}
        suggestedSlippage={state.autoSlippage}
        setSlippage={swapState.setSlippage}
        provider={state.provider}
      />
    </Box>

    <Box sx={{ ...amountBoxSx, mb: 6 }}>
      <SwitchAssetInput
        pickerOnly
        title={<Trans>Collateral</Trans>}
        chainId={state.chainId}
        assets={swapState.inputAssets}
        value=""
        usdValue="0"
        onSelect={swapState.handleSelectedInputToken}
        selectedAsset={state.sourceToken}
        allowCustomTokens={params.allowCustomTokens}
        swapType={params.swapType}
        side="input"
      />
      <Divider />
      <SwitchAssetInput
        pickerOnly
        title={<Trans>Debt asset</Trans>}
        chainId={state.chainId}
        assets={swapState.outputAssets}
        value=""
        usdValue="0"
        onSelect={swapState.handleSelectedOutputToken}
        selectedAsset={state.destinationToken}
        allowCustomTokens={params.allowCustomTokens}
        swapType={params.swapType}
        side="output"
      />
    </Box>

    <LeverageMultiplierSelector state={state} setState={setState} />

    {state.swapRate && state.isSwapFlowSelected && !isLeverageQuoteUnchosen(state) && (
      <SwitchRates
        rates={state.swapRate}
        srcSymbol={state.sourceToken.symbol}
        destSymbol={state.destinationToken.symbol}
        showPriceImpact={false}
      />
    )}
  </>
);

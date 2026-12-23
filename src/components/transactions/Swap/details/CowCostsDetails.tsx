import { valueToBigNumber } from '@aave/math-utils';
import { Trans } from '@lingui/macro';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Accordion, AccordionDetails, AccordionSummary, Box } from '@mui/material';
import { useState } from 'react';
import { EstimatedCostsForLimitSwapTooltip } from 'src/components/infoTooltips/EstimatedCostsForLimitSwap';
import { ExecutionFeeTooltip } from 'src/components/infoTooltips/ExecutionFeeTooltip';
import { NetworkCostTooltip } from 'src/components/infoTooltips/NetworkCostTooltip';
import { SwapFeeTooltip } from 'src/components/infoTooltips/SwapFeeTooltip';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Row } from 'src/components/primitives/Row';
import { ExternalTokenIcon } from 'src/components/primitives/TokenIcon';

import { isBackendRates, OrderType, SwapState, SwapType } from '../types';

export const CowCostsDetails = ({ state }: { state: SwapState }) => {
  const [costBreakdownExpanded, setCostBreakdownExpanded] = useState(false);

  // Backend quote costs reach state through useSwapOrderAmounts.
  if (!isBackendRates(state.swapRate)) return null;

  // Prefer unified values exported on state; fall back to raw swapRate if missing
  const networkFeeFormatted = state.networkFeeAmountInSellFormatted || '0';

  const networkFeeUsd =
    Number(networkFeeFormatted) *
    (!state.isInvertedSwap ? state.swapRate.srcTokenPriceUsd : state.swapRate.destTokenPriceUsd);
  const networkFeeToken = !state.isInvertedSwap ? state.sourceToken : state.destinationToken;

  const backendQuote = state.swapRate.backendQuote;
  const sellTokenPriceUnitUsd =
    state.sellAmountFormatted == '0'
      ? 0
      : valueToBigNumber(state.sellAmountUSD ?? '0')
          .dividedBy(valueToBigNumber(state.sellAmountFormatted ?? '0'))
          .toNumber();

  // Backend quotes put the flash-loan fee, like every cost, in the sell token.
  const flashloanFeeFormatted = state.flashLoanFeeAmountFormatted ?? '0';
  const flashloanFeeUsd = Number(flashloanFeeFormatted) * sellTokenPriceUnitUsd;
  const flashloanFeeToken = state.sellAmountToken;
  const isFlashloanUsed = !!backendQuote.costs.flashloanFee;

  if (!state.buyAmountToken || !state.sellAmountToken) return null;

  // Market quotes fold the partner fee into the sell token. Limit previews estimate it on the
  // surplus token: the buy token for sell orders, the sell token for buy orders.
  const invertedSide = state.orderType === OrderType.MARKET ? 'buy' : state.processedSide;
  let partnerFeeFormatted: string,
    partnerFeeUsd: number,
    partnerFeeToken: typeof state.buyAmountToken | typeof state.sellAmountToken;
  if (invertedSide === 'buy') {
    // Fee in destination token (buy token)
    partnerFeeFormatted = state.partnerFeeAmountFormatted ?? '0';
    partnerFeeUsd = Number(partnerFeeFormatted) * sellTokenPriceUnitUsd;
    partnerFeeToken = state.sellAmountToken;
  } else {
    // Fee in source token (sell token)
    partnerFeeFormatted = state.partnerFeeAmountFormatted || '0';

    const partnerFeeAmountPriceUnitUsd =
      state.buyAmountFormatted == '0'
        ? 0
        : valueToBigNumber(state.buyAmountUSD ?? '0')
            .dividedBy(valueToBigNumber(state.buyAmountFormatted ?? '0'))
            .toNumber();

    partnerFeeUsd = Number(partnerFeeFormatted) * partnerFeeAmountPriceUnitUsd;
    partnerFeeToken = state.buyAmountToken;
  }

  // Only leverage itemises the provider fee; the other flows leave it out of their total too.
  const providerFeeFormatted =
    state.swapType === SwapType.Leverage ? backendQuote.costs.providerFee.amount.value : '0';
  const providerFeeUsd = Number(providerFeeFormatted) * sellTokenPriceUnitUsd;
  const providerFeeToken = state.sellAmountToken;

  const totalCostsInUsd =
    networkFeeUsd + partnerFeeUsd + (isFlashloanUsed ? flashloanFeeUsd ?? 0 : 0) + providerFeeUsd; // + costs.slippageInUsd;

  return (
    <Accordion
      sx={{
        mb: 4,
        boxShadow: 'none',
        '&:before': { display: 'none' },
        '.MuiAccordionSummary-root': { minHeight: '24px', maxHeight: '24px', margin: 0 },
        backgroundColor: 'transparent',
        mt: '0',
      }}
      onChange={(_, expanded) => {
        setCostBreakdownExpanded(expanded);
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon />}
        sx={{
          margin: 0,
          padding: 0,
          minHeight: '24px',
          maxHeight: '24px',
          height: '24px',
          '&.Mui-expanded': {
            minHeight: '24px',
            maxHeight: '24px',
            height: '24px',
          },
          '.MuiAccordionSummary-content': {
            margin: 0,
            alignItems: !costBreakdownExpanded ? 'center' : undefined,
            display: !costBreakdownExpanded ? 'flex' : undefined,
          },
          '& .MuiAccordionSummary-content.Mui-expanded': {
            margin: 0,
          },
        }}
      >
        <Row
          caption={
            state.orderType === OrderType.LIMIT ? (
              <EstimatedCostsForLimitSwapTooltip />
            ) : (
              <Trans>Costs & Fees</Trans>
            )
          }
          captionVariant="description"
          align="flex-start"
          width="100%"
          minHeight="24px"
          maxHeight="24px"
          sx={{
            margin: 0,
            display: 'flex',
            alignItems: !costBreakdownExpanded ? 'center' : undefined, // center only if not expanded
          }}
        >
          {!costBreakdownExpanded && (
            <FormattedNumber
              sx={{ mt: 0.5 }}
              compact={false}
              symbol="usd"
              symbolsVariant="caption"
              roundDown={false}
              variant="caption"
              visibleDecimals={2}
              value={totalCostsInUsd}
            />
          )}
        </Row>
      </AccordionSummary>
      <AccordionDetails sx={{ padding: 0 }}>
        <Row
          mx={2}
          mb={2}
          mt={2}
          caption={<NetworkCostTooltip />}
          captionVariant="caption"
          align="flex-start"
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              justifyContent: 'center',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <ExternalTokenIcon
                symbol={networkFeeToken.symbol}
                logoURI={networkFeeToken.logoURI}
                height="16px"
                width="16px"
                sx={{ mr: 2, ml: 4, fontSize: '16px' }}
              />
              <FormattedNumber value={networkFeeFormatted} variant="subheader2" compact />
            </Box>
            <FormattedNumber
              value={networkFeeUsd}
              variant="helperText"
              compact
              symbol="USD"
              symbolsColor="fg-2"
              color="fg-2"
            />
          </Box>
        </Row>
        {!!(flashloanFeeFormatted && flashloanFeeToken && flashloanFeeUsd && isFlashloanUsed) && (
          <Row
            mx={2}
            mb={2}
            mt={2}
            caption={<ExecutionFeeTooltip />}
            captionVariant="caption"
            align="flex-start"
          >
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                justifyContent: 'center',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <ExternalTokenIcon
                  symbol={flashloanFeeToken.symbol}
                  logoURI={flashloanFeeToken.logoURI}
                  height="16px"
                  width="16px"
                  sx={{ mr: 2, ml: 4, fontSize: '16px' }}
                />
                <FormattedNumber value={flashloanFeeFormatted} variant="subheader2" compact />
              </Box>
              <FormattedNumber
                value={flashloanFeeUsd}
                variant="helperText"
                compact
                symbol="USD"
                symbolsColor="fg-2"
                color="fg-2"
              />
            </Box>
          </Row>
        )}
        <Row mx={2} mb={2} caption={<SwapFeeTooltip />} captionVariant="caption" align="flex-start">
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              justifyContent: 'center',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <ExternalTokenIcon
                symbol={partnerFeeToken.symbol}
                logoURI={partnerFeeToken.logoURI}
                height="16px"
                width="16px"
                sx={{ mr: 2, ml: 4, fontSize: '16px' }}
              />
              <FormattedNumber value={partnerFeeFormatted} variant="subheader2" compact />
            </Box>
            <FormattedNumber
              value={partnerFeeUsd}
              variant="helperText"
              compact
              symbol="USD"
              symbolsColor="fg-2"
              color="fg-2"
            />
          </Box>
        </Row>
        {providerFeeUsd > 0 && (
          <Row
            mx={2}
            mb={2}
            caption={<Trans>Provider fee</Trans>}
            captionVariant="caption"
            align="flex-start"
          >
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                justifyContent: 'center',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <ExternalTokenIcon
                  symbol={providerFeeToken.symbol}
                  logoURI={providerFeeToken.logoURI}
                  height="16px"
                  width="16px"
                  sx={{ mr: 2, ml: 4, fontSize: '16px' }}
                />
                <FormattedNumber value={providerFeeFormatted} variant="subheader2" compact />
              </Box>
              <FormattedNumber
                value={providerFeeUsd}
                variant="helperText"
                compact
                symbol="USD"
                symbolsColor="fg-2"
                color="fg-2"
              />
            </Box>
          </Row>
        )}
      </AccordionDetails>
    </Accordion>
  );
};

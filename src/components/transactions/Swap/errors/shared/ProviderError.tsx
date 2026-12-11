import { Trans } from '@lingui/macro';
import { Alert, SxProps } from '@mui/material';
import { ReactNode } from 'react';

import { SwapError, SwapProvider, SwapState } from '../../types';
import { convertCowProtocolErrorMessage } from '../cow/quote.helpers';
import { convertParaswapErrorMessage } from '../paraswap/quote.helpers';
import { errorToConsoleString } from '../shared/console.helpers';
import { GenericError } from './GenericError';

interface QuoteErrorProps {
  error: SwapError;
  provider: SwapProvider;
  sx?: SxProps;
  state: SwapState;
}

// The SDK returns typed quote and order refusals as a ValidationError carrying the backend result.
const validationCause = (error: unknown): string | undefined => {
  if (!(error instanceof Error) || error.name !== 'ValidationError') return undefined;
  const cause = error.cause as { __typename?: string } | undefined;
  return cause?.__typename;
};

export const isBackendValidationError = (error: unknown) => validationCause(error) !== undefined;

// Untyped backend refusals reach the SDK as "Expected a value, got: [GraphQL] <message>".
export const isBackendGraphQLError = (error: unknown) =>
  error instanceof Error && error.message.includes('[GraphQL]');

/** The quote moved or expired before the order was placed: a fresh quote fixes it. */
export const isStaleQuoteError = (error: unknown) =>
  validationCause(error) === 'QuoteExpiredError' ||
  (error instanceof Error && /quote again/i.test(error.message));

const convertBackendOrderError = ({ rawError, message }: SwapError): ReactNode | undefined => {
  switch (validationCause(rawError)) {
    case 'QuoteExpiredError':
      return <Trans>The quote expired before the order was placed. Getting a new quote.</Trans>;
    case 'AmountTooSmallError':
      return <Trans>This amount is too small to cover swap fees.</Trans>;
    case 'InsufficientLiquidityError':
      return <Trans>Insufficient liquidity for this swap.</Trans>;
    case 'InsufficientBalanceError':
      return <Trans>Insufficient balance for this swap.</Trans>;
  }
  if (/swaps are not (provisioned|offered) on market/i.test(message)) {
    return <Trans>This swap is not available on this market yet.</Trans>;
  }
  if (/quote again/i.test(message)) {
    return <Trans>The quote changed before the order was placed. Getting a new quote.</Trans>;
  }
  // An account in isolation mode can't add another collateral unless the swap empties it.
  if (/can't be used as collateral for this account/i.test(message)) {
    return (
      <Trans>
        This asset cannot become collateral for your position after the swap. Choose another asset.
      </Trans>
    );
  }
  if (/native token cannot be sold/i.test(message)) {
    return (
      <Trans>
        Swapping from the native token is not available on this network. Choose another asset.
      </Trans>
    );
  }
  if (/native token cannot be bought|withdraw swap buys an ERC-20/i.test(message)) {
    return (
      <Trans>
        Swapping to the native token is not available here. Choose its wrapped version instead.
      </Trans>
    );
  }
  if (/collateral's LTV does not cover borrowing/i.test(message)) {
    return (
      <Trans>
        Your collateral does not cover the new borrow. Swap a smaller amount or supply more
        collateral.
      </Trans>
    );
  }
  if (/siloed/i.test(message)) {
    return <Trans>A siloed asset can only be borrowed on its own. Choose another asset.</Trans>;
  }
  if (/supply cap leaves room/i.test(message)) {
    return <Trans>This amount is more than the supply cap of this asset has room for.</Trans>;
  }
  if (/no safe leverage headroom/i.test(message)) {
    return <Trans>This position is already at its maximum safe leverage.</Trans>;
  }
  // The leverage service names the highest multiplier the position can take.
  if (/the most this position can take|more debt than any collateral factor/i.test(message)) {
    return (
      <Trans>
        This leverage would put the position at risk of liquidation. Choose a lower multiplier.
      </Trans>
    );
  }
  if (/must be above the position's current|too close to the position's current/i.test(message)) {
    return <Trans>Choose a multiplier above the current leverage of this position.</Trans>;
  }
  if (/leave the position without equity/i.test(message)) {
    return <Trans>The costs of this order are larger than this position can absorb.</Trans>;
  }
  if (/leverage needs equity/i.test(message)) {
    return <Trans>Supply collateral before adding leverage.</Trans>;
  }
  if (/leverage needs .* to count as collateral/i.test(message)) {
    return <Trans>The asset you lever into must count as collateral for this position.</Trans>;
  }
  if (/less than this swap sells/i.test(message)) {
    return <Trans>Your balance is lower than the selected amount.</Trans>;
  }
  if (/the order repays .* but the account owes/i.test(message)) {
    return <Trans>This amount is more than your debt. Reduce the amount.</Trans>;
  }
  if (/health factor would fall below/i.test(message)) {
    return (
      <Trans>
        Your health factor after this swap will be critically low and may result in liquidation.
        Please choose a different asset or reduce the swap amount to stay safe.
      </Trans>
    );
  }
  if (/zero LTV/i.test(message)) {
    return (
      <Trans>
        You have assets with zero LTV that are blocking this operation. Please withdraw them or
        disable them as collateral first.
      </Trans>
    );
  }
  if (/does not flash-loan/i.test(message)) {
    return <Trans>Position swaps are disabled for this asset due to security reasons.</Trans>;
  }
  if (/borrow cap reached|not enough supply left to borrow/i.test(message)) {
    return (
      <Trans>There is not enough liquidity to complete this swap. Try lowering the amount.</Trans>
    );
  }
  if (/ is (frozen|paused|not active) on market|is not enabled for/i.test(message)) {
    return <Trans>This asset cannot be swapped right now. Choose another asset.</Trans>;
  }
  return undefined;
};

export const ProviderError = ({ error, sx, provider, state }: QuoteErrorProps) => {
  let customErrorMessage: ReactNode | undefined;

  switch (provider) {
    case SwapProvider.PARASWAP:
      customErrorMessage = convertParaswapErrorMessage(error.message);
      break;
    case SwapProvider.COW_PROTOCOL:
      customErrorMessage =
        convertBackendOrderError(error) ?? convertCowProtocolErrorMessage(error.message);
      break;
    default:
      console.error('No provider error mapping found for', provider, error);
      break;
  }

  if (!customErrorMessage) {
    const errorToCopy = errorToConsoleString(state, error);
    return (
      <GenericError
        message={'There was an unknown error.\n Please share it via our support channels.'}
        copyText={errorToCopy.toString()}
      />
    );
  }

  return (
    <Alert severity="error" data-size="small" sx={{ mb: 6, width: '100%', mt: 4, ...sx }}>
      {customErrorMessage}
    </Alert>
  );
};

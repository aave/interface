import { orderStatus as fetchOrderStatus } from '@aave/client/actions';
import { normalize } from '@aave/math-utils';
import { OrderId, useAaveClient } from '@aave/react';
import { Trans } from '@lingui/macro';
import { CircularProgress, Typography } from '@mui/material';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { DarkTooltip } from 'src/components/infoTooltips/DarkTooltip';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Link } from 'src/components/primitives/Link';
import { ExternalTokenIcon } from 'src/components/primitives/TokenIcon';
import { TextWithTooltip, TextWithTooltipProps } from 'src/components/TextWithTooltip';
import { useModalContext } from 'src/hooks/useModal';
import { useSwapOrdersTracking } from 'src/hooks/useSwapOrdersTracking';
import { findByChainId } from 'src/ui-config/marketsConfig';
import { networkConfigs } from 'src/ui-config/networksConfig';
import { tradedAmountsOf } from 'src/utils/swapAdapterHistory';
import { parseUnits } from 'viem';

import { TxResultDetails, TxResultRow } from '../../../FlowCommons/TxResultDetails';
import { TxResultStatus, TxResultView } from '../../../FlowCommons/TxResultView';
import { TrackAnalyticsHandlers } from '../../analytics/useTrackAnalytics';
import {
  generateCoWExplorerLink,
  getOrder,
  isNativeToken,
  isOrderCancelled,
  isOrderExpired,
  isOrderFilled,
  isOrderLoading,
} from '../../helpers/cow';
import { SwapParams, SwapProvider, SwapState } from '../../types';

type OrderResultStatus = 'succeed' | 'failed' | 'expired' | 'open';

const ORDER_RESULT_STATUS: Record<OrderResultStatus, TxResultStatus> = {
  open: 'pending',
  succeed: 'success',
  failed: 'cancelled',
  expired: 'expired',
};

const TokenAmount = ({
  amount,
  symbol,
  iconSymbol,
  iconUri,
}: {
  amount: string;
  symbol: string;
  iconSymbol: string;
  iconUri?: string;
}) => (
  <>
    <ExternalTokenIcon
      symbol={iconSymbol}
      logoURI={iconUri}
      height="18px"
      width="18px"
      sx={{ fontSize: 18 }}
    />
    <DarkTooltip
      title={
        <Typography variant="h5">
          {amount} {symbol}
        </Typography>
      }
      arrow
      placement="top"
      enterTouchDelay={100}
      leaveTouchDelay={500}
    >
      <span>
        <FormattedNumber
          value={amount}
          visibleDecimals={2}
          variant="h5"
          color="fg-1"
          component="span"
        />{' '}
        {symbol}
      </span>
    </DarkTooltip>
  </>
);

export type SwapTxSuccessViewProps = {
  isInvertedSwap: boolean;
  txHash?: string;
  amount: string;
  symbol: string;
  iconSymbol: string;
  outAmount: string;
  outSymbol: string;
  outIconSymbol: string;
  iconUri?: string;
  outIconUri?: string;
  provider?: SwapProvider;
  /** The id is a backend order id, polled through the backend instead of CoW. */
  viaBackend?: boolean;
  /** Underlying sell token, so open orders keep later permits on it from reusing the nonce. */
  sellToken?: string;
  chainId: number;
  buyDecimals: number;
  sellDecimals: number;
  resultScreenTokensFromTitle?: ReactNode;
  resultScreenTokensToTitle?: ReactNode;
  resultScreenTitleItems?: ReactNode;
  resultScreenSuccessDescription?: ReactNode;
  invalidateAppState: () => void;
  /**
   * Showcase/dev only: pins the CoW order result and skips order tracking and polling.
   * Never set in production.
   */
  previewOrder?: { status: OrderResultStatus; surplus?: bigint };
};

export const SwapWithSurplusTooltip = ({
  surplus,
  surplusPercent,
  baseAmount,
  ...rest
}: TextWithTooltipProps & { surplus: number; surplusPercent: number; baseAmount: number }) => {
  return (
    <TextWithTooltip {...rest}>
      <>
        <Typography>
          Base: <FormattedNumber value={baseAmount} compact variant="subheader1" />
        </Typography>
        <Typography>
          Surplus:{' '}
          <FormattedNumber value={surplus} visibleDecimals={2} compact variant="subheader1" /> (
          <FormattedNumber
            value={surplusPercent}
            percent={true}
            visibleDecimals={2}
            compact
            variant="subheader1"
          />
          )
        </Typography>
      </>
    </TextWithTooltip>
  );
};

export const SwapResultView = ({
  params,
  state,
  trackingHandlers,
}: {
  params: SwapParams;
  state: SwapState;
  trackingHandlers: TrackAnalyticsHandlers;
}) => {
  if (!state.sellAmountFormatted || !state.buyAmountFormatted) return null;

  return (
    <SwapTxSuccessView
      invalidateAppState={params.invalidateAppState}
      txHash={state.mainTxState.txHash}
      isInvertedSwap={state.isInvertedSwap}
      amount={state.sellAmountFormatted}
      symbol={state.sourceToken.symbol}
      iconSymbol={state.sourceToken.symbol} // TODO: can simplify?
      outAmount={state.buyAmountFormatted ?? ''}
      outSymbol={state.destinationToken.symbol}
      outIconSymbol={state.destinationToken.symbol}
      iconUri={state.sourceToken.logoURI}
      outIconUri={state.destinationToken.logoURI}
      provider={state.provider}
      viaBackend={state.provider === SwapProvider.COW_PROTOCOL}
      sellToken={state.sellAmountToken?.underlyingAddress}
      chainId={state.chainId}
      buyDecimals={state.buyAmountToken?.decimals ?? 18}
      sellDecimals={state.sellAmountToken?.decimals ?? 18}
      resultScreenTokensFromTitle={params.resultScreenTokensFromTitle}
      resultScreenTokensToTitle={params.resultScreenTokensToTitle}
      resultScreenTitleItems={params.resultScreenTitleItems}
      resultScreenSuccessDescription={params.resultScreenSuccessDescription}
      trackingHandlers={trackingHandlers}
    />
  );
};

export const SwapTxSuccessView = ({
  isInvertedSwap,
  txHash: txHashOrOrderId,
  amount,
  symbol,
  iconSymbol,
  outAmount,
  outSymbol,
  outIconSymbol,
  iconUri,
  outIconUri,
  provider,
  viaBackend,
  sellToken,
  chainId,
  buyDecimals,
  sellDecimals,
  resultScreenTokensFromTitle,
  resultScreenTokensToTitle,
  resultScreenTitleItems,
  resultScreenSuccessDescription,
  invalidateAppState,
  previewOrder,
  trackingHandlers,
}: SwapTxSuccessViewProps & { trackingHandlers?: TrackAnalyticsHandlers }) => {
  const { trackSwapOrderProgress, trackBackendOrder, setHasActiveOrders } = useSwapOrdersTracking();
  const { close } = useModalContext();
  const client = useAaveClient();
  const [backendExplorerUrl, setBackendExplorerUrl] = useState<string>();

  // Do polling each 10 seconds until the order get's filled
  const [orderStatus, setOrderStatus] = useState<OrderResultStatus>(previewOrder?.status ?? 'open');
  const [surplus, setSurplus] = useState<{ amount: bigint; inSellToken: boolean } | undefined>(
    previewOrder?.surplus !== undefined
      ? { amount: previewOrder.surplus, inSellToken: isInvertedSwap }
      : undefined
  );
  const [inAmount, setInAmount] = useState<string>(!isInvertedSwap ? amount : outAmount);
  const [outFinalAmount, setOutFinalAmount] = useState<string>(
    !isInvertedSwap ? outAmount : amount
  );

  // Market for chain id
  const networkConfig = networkConfigs[chainId].explorerLink;

  // Start tracking the order when the component mounts
  useEffect(() => {
    if (previewOrder) return;
    if (provider === 'cowprotocol' && txHashOrOrderId && viaBackend) {
      trackBackendOrder(txHashOrOrderId, chainId, sellToken);
    } else if (provider === 'cowprotocol' && txHashOrOrderId) {
      trackSwapOrderProgress(txHashOrOrderId, chainId);
    } else if (provider === 'cowprotocol' && orderStatus === 'open') {
      // If the order is open, force the spinner to show, waiting for order details e.g. eth flow
      setHasActiveOrders(true);
    }
  }, [txHashOrOrderId, chainId, provider, previewOrder]);

  // Poll the order status for UI updates
  const interval = useRef<NodeJS.Timeout | null>(null);
  const onFilled = (
    executedSellAmount: string,
    executedBuyAmount: string,
    returnedSellAmount?: string
  ) => {
    setOrderStatus('succeed');
    // Leverage borrows, and repay with collateral withdraws, the order's full sell amount; the unsold part goes to the wallet.
    const drawnSell = normalize(
      (BigInt(executedSellAmount) + BigInt(returnedSellAmount ?? 0)).toString(),
      sellDecimals
    );
    // A sell order spends its whole sell amount and a buy order gets exactly its buy amount, so only one side can beat its limit.
    const extraBuy = BigInt(executedBuyAmount) - parseUnits(outAmount, buyDecimals);
    const unspentSell = parseUnits(amount, sellDecimals) - BigInt(executedSellAmount);
    setSurplus(
      extraBuy > BigInt(0)
        ? { amount: extraBuy, inSellToken: false }
        : unspentSell > BigInt(0)
        ? { amount: unspentSell, inSellToken: true }
        : undefined
    );
    setOutFinalAmount(!isInvertedSwap ? normalize(executedBuyAmount, buyDecimals) : drawnSell);
    setInAmount(!isInvertedSwap ? drawnSell : normalize(executedBuyAmount, buyDecimals));
    if (interval.current) {
      clearInterval(interval.current);
    }
    invalidateAppState();
    trackingHandlers?.trackSwapFilled(executedSellAmount, executedBuyAmount);
  };
  const onClosed = (status: 'expired' | 'failed') => {
    setOrderStatus(status);
    if (interval.current) {
      clearInterval(interval.current);
    }
    invalidateAppState();
    trackingHandlers?.trackSwapFailed();
  };

  const pollOrder = async () => {
    if (document.hidden) return;
    if (provider === 'cowprotocol' && txHashOrOrderId && viaBackend) {
      const result = await fetchOrderStatus(client, { id: txHashOrOrderId as OrderId });
      if (result.isErr()) return console.error(result.error);
      const order = result.value;
      if (!order) return;
      setBackendExplorerUrl(order.explorerUrl);
      const traded = tradedAmountsOf(order.operation);
      if (order.__typename === 'OrderFulfilled' && traded) {
        onFilled(traded.sell, traded.buy, traded.returned);
      } else if (order.__typename === 'OrderCancelled' || order.__typename === 'OrderExpired') {
        onClosed(order.__typename === 'OrderExpired' ? 'expired' : 'failed');
      }
    } else if (provider === 'cowprotocol' && txHashOrOrderId) {
      getOrder(txHashOrOrderId, chainId)
        .then((order) => {
          if (isOrderFilled(order.status)) {
            onFilled(order.executedSellAmount, order.executedBuyAmount);
          } else if (isOrderCancelled(order.status) || isOrderExpired(order.status)) {
            onClosed(isOrderExpired(order.status) ? 'expired' : 'failed');
          } else if (isOrderLoading(order.status)) {
            setOrderStatus('open');
          }
        })
        .catch(console.error);
    } else if (provider === 'paraswap' && txHashOrOrderId) {
      console.error('Paraswap! Implement tracking of hash.');
    }
  };
  useEffect(() => {
    if (
      !previewOrder &&
      txHashOrOrderId &&
      provider === 'cowprotocol' &&
      chainId &&
      buyDecimals &&
      interval.current === null
    ) {
      // The explorer link comes from the status, so fetch it right away.
      if (viaBackend) pollOrder();
      interval.current = setInterval(pollOrder, 10000);
    }
  }, [txHashOrOrderId, chainId, provider, buyDecimals, previewOrder]);
  // The provider keeps tracking the order after the modal closes; this view's poll stops with it.
  useEffect(
    () => () => {
      if (interval.current) clearInterval(interval.current);
      interval.current = null;
    },
    []
  );

  const status = provider === 'cowprotocol' ? ORDER_RESULT_STATUS[orderStatus] : 'success';
  const sending =
    status === 'cancelled' ||
    status === 'expired' ||
    (status === 'pending' && !isNativeToken(symbol));

  const surplusFormatted = surplus
    ? Number(normalize(surplus.amount.toString(), surplus.inSellToken ? sellDecimals : buyDecimals))
    : undefined;
  // An inverted swap sells its destination token.
  const surplusSymbol = surplus?.inSellToken === isInvertedSwap ? outSymbol : symbol;

  const titleItems = resultScreenTitleItems || <Trans>tokens</Trans>;

  const customExplorerLink = useMemo(() => {
    if (viaBackend) return backendExplorerUrl;
    return provider === 'cowprotocol'
      ? generateCoWExplorerLink(chainId, txHashOrOrderId)
      : `${networkConfig}/tx/${txHashOrOrderId}`;
  }, [provider, chainId, txHashOrOrderId, viaBackend, backendExplorerUrl]);

  const customExplorerLinkText = useMemo(() => {
    return provider === 'cowprotocol' ? (
      txHashOrOrderId && (!viaBackend || backendExplorerUrl) ? (
        <Trans>View details</Trans>
      ) : (
        <>
          <CircularProgress
            size={20}
            sx={{
              mr: 1,
              color: (theme) => theme.vars.palette.grey[400],
            }}
          />
          <Trans>Details will be available soon</Trans>
        </>
      )
    ) : undefined;
  }, [provider, txHashOrOrderId, viaBackend, backendExplorerUrl]);

  return (
    <TxResultView
      status={status}
      txHash={txHashOrOrderId}
      customExplorerLink={customExplorerLink}
      customExplorerLinkText={customExplorerLinkText}
      description={
        status === 'pending' ? (
          <Trans>You&apos;ve successfully submitted an order.</Trans>
        ) : status === 'success' ? (
          resultScreenSuccessDescription ?? (
            <Trans>You&apos;ve successfully swapped {titleItems}.</Trans>
          )
        ) : (
          <Trans>The order couldn&apos;t be filled.</Trans>
        )
      }
    >
      <TxResultDetails>
        <TxResultRow
          label={
            resultScreenTokensFromTitle ?? (sending ? <Trans>Send</Trans> : <Trans>Sent</Trans>)
          }
        >
          <TokenAmount
            amount={inAmount}
            symbol={symbol}
            iconSymbol={iconSymbol}
            iconUri={iconUri}
          />
        </TxResultRow>
        <TxResultRow
          label={
            resultScreenTokensToTitle ??
            (status === 'success' ? <Trans>Received</Trans> : <Trans>Receive</Trans>)
          }
        >
          <TokenAmount
            amount={outFinalAmount}
            symbol={outSymbol}
            iconSymbol={outIconSymbol}
            iconUri={outIconUri}
          />
        </TxResultRow>
        {surplusFormatted !== undefined && surplusFormatted > 0 && (
          <TxResultRow label={<Trans>Surplus</Trans>}>
            <span>
              <FormattedNumber
                value={surplusFormatted}
                visibleDecimals={2}
                variant="h5"
                color="fg-1"
                component="span"
              />{' '}
              {surplusSymbol}
            </span>
          </TxResultRow>
        )}
      </TxResultDetails>

      <Typography variant="base" color="fg-3" sx={{ mt: '1.5rem', textAlign: 'center' }}>
        <Trans>
          Swap saved in your{' '}
          <Link
            onClick={close}
            sx={{
              color: 'fg-1',
              '&:hover': {
                color: 'fg-2',
                transition: 'color 0.2s ease',
                cursor: 'pointer',
              },
            }}
            href={`/history?marketName=${findByChainId(chainId)?.market}`}
          >
            history
          </Link>{' '}
          section.
        </Trans>
      </Typography>
    </TxResultView>
  );
};

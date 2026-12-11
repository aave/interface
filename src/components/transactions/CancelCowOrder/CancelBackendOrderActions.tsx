import { sendTransactionAndWait } from '@aave/client/viem';
import { CannotCancelOrderError, OrderId, UnexpectedError, useCancelOrder } from '@aave/react';
import { OrderStatus } from '@cowprotocol/cow-sdk';
import { Trans } from '@lingui/macro';
import { useQueryClient } from '@tanstack/react-query';
import { errAsync } from 'neverthrow';
import { useRef } from 'react';
import { useIsWrongNetwork } from 'src/hooks/useIsWrongNetwork';
import { useModalContext } from 'src/hooks/useModal';
import { useSwapOrdersTracking } from 'src/hooks/useSwapOrdersTracking';
import { useRootStore } from 'src/store/root';
import { getErrorTextFromError, TxAction } from 'src/ui-config/errorMapping';
import { queryKeysFactory } from 'src/ui-config/queries';
import { updateCowOrderStatus } from 'src/utils/swapAdapterHistory';
import { useWalletClient } from 'wagmi';
import { useShallow } from 'zustand/shallow';

import { signTypedDataWith } from '../Swap/actions/SwapActions/SwapActionsViaBackend';
import { invalidateAppStateForSwap } from '../Swap/helpers/shared';
import { SwapType } from '../Swap/types';
import { TxActionsWrapper } from '../TxActionsWrapper';

interface CancelBackendOrderActionsProps {
  orderId: string;
  chainId: number;
  blocked: boolean;
}

/**
 * Cancels an order placed through the Aave backend: the backend decides between a signed
 * cancellation and an on-chain one (an eth-flow order refunds its ETH that way).
 */
export const CancelBackendOrderActions = ({
  orderId,
  chainId,
  blocked,
}: CancelBackendOrderActionsProps) => {
  const { isWrongNetwork } = useIsWrongNetwork(chainId);
  const { mainTxState, loadingTxns, setMainTxState, setTxError } = useModalContext();
  const { data: walletClient } = useWalletClient({ chainId });
  const { stopTracking } = useSwapOrdersTracking();
  const queryClient = useQueryClient();
  const [account, currentMarketData] = useRootStore(
    useShallow((state) => [state.account, state.currentMarketData])
  );
  const cancelTxHash = useRef<string>();

  const [cancel] = useCancelOrder((plan) => {
    if (!walletClient) return errAsync(UnexpectedError.from('Wallet not connected'));
    switch (plan.__typename) {
      case 'OrderTypedData':
        return signTypedDataWith(walletClient, plan);
      case 'TransactionRequest':
        return sendTransactionAndWait(walletClient, plan).map((result) => {
          cancelTxHash.current = result.txHash;
          return result;
        });
    }
  });

  const action = async () => {
    setMainTxState({ ...mainTxState, loading: true });
    cancelTxHash.current = undefined;
    const result = await cancel({ id: orderId as OrderId });
    if (result.isErr()) {
      console.error('Backend order cancel error', result.error);
      setTxError(
        result.error instanceof CannotCancelOrderError
          ? {
              blocking: true,
              actionBlocked: true,
              rawError: result.error,
              error: <Trans>This order was already filled or expired.</Trans>,
              txAction: TxAction.MAIN_ACTION,
            }
          : getErrorTextFromError(result.error, TxAction.MAIN_ACTION, false)
      );
      setMainTxState({ txHash: undefined, loading: false });
      return;
    }

    // The tracker would otherwise report the cancelled order as a failed swap.
    stopTracking(orderId);
    if (account) {
      updateCowOrderStatus(chainId, account, orderId, OrderStatus.CANCELLED);
      // An on-chain cancel refunds the order's funds to the wallet.
      invalidateAppStateForSwap({ swapType: SwapType.Swap, chainId, account, queryClient });
    }
    queryClient.invalidateQueries({
      queryKey: queryKeysFactory.transactionHistory(account, currentMarketData),
    });
    setMainTxState({ txHash: cancelTxHash.current, loading: false, success: true });
  };

  return (
    <TxActionsWrapper
      isWrongNetwork={isWrongNetwork}
      handleAction={action}
      actionText={<Trans>Cancel order</Trans>}
      actionInProgressText={<Trans>Cancelling order...</Trans>}
      blocked={blocked}
      mainTxState={mainTxState}
      requiresApproval={false}
      preparingTransactions={loadingTxns}
    />
  );
};

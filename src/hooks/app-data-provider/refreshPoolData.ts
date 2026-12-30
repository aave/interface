import { OperationType, txHash } from '@aave/client';
import { hasProcessedKnownTransaction } from '@aave/client/actions';
import { ProtocolAction } from '@aave/contract-helpers';
import { QueryClient } from '@tanstack/react-query';
import { client } from 'pages/_app.page';
import { useRootStore } from 'src/store/root';
import { queryKeysFactory } from 'src/ui-config/queries';

const OPERATION_BY_ACTION: Partial<Record<ProtocolAction, OperationType>> = {
  [ProtocolAction.supply]: OperationType.Supply,
  [ProtocolAction.supplyWithPermit]: OperationType.Supply,
  [ProtocolAction.deposit]: OperationType.Supply,
  [ProtocolAction.borrow]: OperationType.Borrow,
  [ProtocolAction.borrowETH]: OperationType.Borrow,
  [ProtocolAction.repay]: OperationType.Repay,
  [ProtocolAction.repayETH]: OperationType.Repay,
  [ProtocolAction.repayWithPermit]: OperationType.Repay,
  [ProtocolAction.repayWithATokens]: OperationType.Repay,
  [ProtocolAction.withdraw]: OperationType.Withdraw,
  [ProtocolAction.withdrawETH]: OperationType.Withdraw,
  [ProtocolAction.setEModeUsage]: OperationType.UserEmodeSet,
};

const INDEXING_POLL_MS = 1_500;
const INDEXING_TIMEOUT_MS = 30_000;
// Without an operation the backend can confirm, refetch once it has most likely indexed the tx.
const UNCONFIRMED_REFETCH_DELAYS_MS = [3_000, 10_000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const waitUntilIndexed = async (hash: string, operation: OperationType) => {
  const deadline = Date.now() + INDEXING_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const result = await hasProcessedKnownTransaction(client, {
      txHash: txHash(hash),
      operation,
    });
    if (result.isErr() || result.value) return;
    await sleep(INDEXING_POLL_MS);
  }
};

/**
 * Refreshes pool reads after a mined tx. RPC reads see it at once, so app data reads RPC until
 * the backend has indexed the tx and been refetched.
 */
export const refreshPoolData = async (
  queryClient: QueryClient,
  hash?: string,
  action?: ProtocolAction
) => {
  queryClient.invalidateQueries({ queryKey: queryKeysFactory.pool });
  const { currentMarket, currentMarketData, setAwaitingIndexing } = useRootStore.getState();
  // The backend indexes no v2 market and no fork.
  if (!currentMarketData.v3 || currentMarketData.isFork) return;
  const refetchBackend = () =>
    queryClient.invalidateQueries({ queryKey: queryKeysFactory.sdkPool });
  setAwaitingIndexing(currentMarket, true);
  try {
    const operation = action ? OPERATION_BY_ACTION[action] : undefined;
    if (hash && operation) {
      await waitUntilIndexed(hash, operation);
      await refetchBackend();
      return;
    }
    setTimeout(refetchBackend, UNCONFIRMED_REFETCH_DELAYS_MS[0]);
    await sleep(UNCONFIRMED_REFETCH_DELAYS_MS[1]);
    await refetchBackend();
  } finally {
    setAwaitingIndexing(currentMarket, false);
  }
};

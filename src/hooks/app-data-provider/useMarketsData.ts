import { AaveClient, chainId, evmAddress, OrderDirection } from '@aave/client';
import { markets, userBorrows, userSupplies } from '@aave/client/actions';
import { hashKey, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { MarketDataType } from 'src/ui-config/marketsConfig';
import { POLLING_INTERVAL, queryKeysFactory } from 'src/ui-config/queries';

// The backend reads a transaction's block a few seconds after it lands.
const INDEXING_DELAY_MS = 10_000;

type UseMarketsDataParams = {
  client: AaveClient;
  marketData: MarketDataType;
  account?: string | null;
};

// Same cadence as the RPC reads they replace; paused while the tab is hidden. One retry, so a
// backend outage falls back to RPC quickly.
const backendPolling = {
  refetchInterval: POLLING_INTERVAL,
  refetchOnWindowFocus: true,
  retry: 1,
} as const;

type SettledState = { dataUpdatedAt: number; errorUpdatedAt: number };

// isError and isPending reset while a query with no data refetches; the timestamps don't.
export const hasSettled = (query?: SettledState) =>
  !!query && (query.dataUpdatedAt > 0 || query.errorUpdatedAt > 0);
export const lastFetchFailed = (query?: SettledState) =>
  !!query && query.errorUpdatedAt > query.dataUpdatedAt;

export const useMarketsData = ({ client, marketData, account }: UseMarketsDataParams) => {
  const userAddress = account ? evmAddress(account) : undefined;
  // Under the pool key, so every transaction that refreshes pool data refreshes the swap flags too.
  const marketKey = [
    ...queryKeysFactory.sdkPool,
    ...queryKeysFactory.market(marketData),
    ...queryKeysFactory.user(userAddress ?? 'anonymous'),
  ];
  const marketHash = hashKey(marketKey);

  const queryClient = useQueryClient();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.action.type !== 'invalidate') return;
      if (event.query.queryHash !== marketHash) return;
      clearTimeout(timer);
      timer = setTimeout(
        () => queryClient.refetchQueries({ queryKey: event.query.queryKey, exact: true }),
        INDEXING_DELAY_MS
      );
    });
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [queryClient, marketHash]);

  return useQuery({
    queryKey: marketKey,
    enabled: !!client,
    ...backendPolling,
    queryFn: async () => {
      const response = await markets(client, {
        chainIds: [chainId(marketData.chainId)],
        user: userAddress,
        suppliesOrderBy: { tokenName: OrderDirection.Asc },
        borrowsOrderBy: { tokenName: OrderDirection.Asc },
      });

      if (response.isErr()) {
        throw response.error;
      }

      return response.value;
    },
  });
};

type UseUserPositionsDataParams = UseMarketsDataParams & { enabled: boolean };

export const useUserPositionsData = ({
  client,
  marketData,
  account,
  enabled,
}: UseUserPositionsDataParams) => {
  return useQuery({
    queryKey: [
      ...queryKeysFactory.sdkPool,
      ...queryKeysFactory.market(marketData),
      ...queryKeysFactory.user(account ?? ''),
      'positions',
    ],
    enabled: enabled && !!account,
    ...backendPolling,
    queryFn: async () => {
      const request = {
        markets: [
          {
            address: evmAddress(marketData.addresses.LENDING_POOL),
            chainId: chainId(marketData.chainId),
          },
        ],
        user: evmAddress(account as string),
      };
      const [supplies, borrows] = await Promise.all([
        userSupplies(client, request),
        userBorrows(client, request),
      ]);
      if (supplies.isErr()) throw supplies.error;
      if (borrows.isErr()) throw borrows.error;
      return { supplies: supplies.value, borrows: borrows.value };
    },
  });
};

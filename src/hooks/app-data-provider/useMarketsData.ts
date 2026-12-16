import { AaveClient, chainId, evmAddress, OrderDirection } from '@aave/client';
import { markets } from '@aave/client/actions';
import { hashKey, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { MarketDataType } from 'src/ui-config/marketsConfig';
import { queryKeysFactory } from 'src/ui-config/queries';

// The backend reads a transaction's block a few seconds after it lands.
const INDEXING_DELAY_MS = 10_000;

type UseMarketsDataParams = {
  client: AaveClient;
  marketData: MarketDataType;
  account?: string | null;
};

export const useMarketsData = ({ client, marketData, account }: UseMarketsDataParams) => {
  const userAddress = account ? evmAddress(account) : undefined;
  // Under the pool key, so every transaction that refreshes pool data refreshes the swap flags too.
  const marketKey = [
    ...queryKeysFactory.pool,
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

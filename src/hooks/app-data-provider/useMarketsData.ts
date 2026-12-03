import { AaveClient, chainId, evmAddress, OrderDirection } from '@aave/client';
import { markets, userBorrows, userSupplies } from '@aave/client/actions';
import { useQuery } from '@tanstack/react-query';
import { MarketDataType } from 'src/ui-config/marketsConfig';
import { POLLING_INTERVAL, queryKeysFactory } from 'src/ui-config/queries';
import { BACKEND_POOL_READS } from 'src/utils/sdkEnvironment';

type UseMarketsDataParams = {
  client: AaveClient;
  marketData: MarketDataType;
  account?: string | null;
};

// Same cadence as the RPC reads they replace; paused while the tab is hidden. One retry, so a
// backend outage falls back to RPC quickly.
const backendPolling = BACKEND_POOL_READS
  ? ({ refetchInterval: POLLING_INTERVAL, refetchOnWindowFocus: true, retry: 1 } as const)
  : {};

export const useMarketsData = ({ client, marketData, account }: UseMarketsDataParams) => {
  const userAddress = account ? evmAddress(account) : undefined;
  const marketKey = [
    ...queryKeysFactory.sdkPool,
    ...queryKeysFactory.market(marketData),
    ...queryKeysFactory.user(userAddress ?? 'anonymous'),
  ];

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

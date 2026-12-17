import { chainId, evmAddress } from '@aave/client';
import { ReserveOracleQuery } from '@aave/graphql';
import { useQuery } from '@tanstack/react-query';
import { client } from 'pages/_app.page';
import { ReserveWithId } from 'src/hooks/app-data-provider/useAppDataProvider';
import { queryKeysFactory } from 'src/ui-config/queries';

// Feeds update on heartbeats of minutes to hours.
const ORACLE_REFRESH_MS = 60_000;

export const useReserveOracle = (reserve: ReserveWithId) => {
  const { market, underlyingToken } = reserve;

  return useQuery({
    queryKey: queryKeysFactory.reserveOracle(
      market.chain.chainId,
      market.address,
      underlyingToken.address
    ),
    queryFn: async () => {
      const response = await client.query(ReserveOracleQuery, {
        request: {
          market: evmAddress(market.address),
          underlyingToken: evmAddress(underlyingToken.address),
          chainId: chainId(market.chain.chainId),
        },
      });

      if (response.isErr()) {
        throw response.error;
      }

      return response.value?.oracle ?? null;
    },
    staleTime: ORACLE_REFRESH_MS,
    refetchInterval: (query) => (query.state.status === 'error' ? false : ORACLE_REFRESH_MS),
    refetchOnWindowFocus: true,
    retry: 1,
  });
};

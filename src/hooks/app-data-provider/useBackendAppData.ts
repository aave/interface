import type { Market } from '@aave/graphql';
import dayjs from 'dayjs';
import { client } from 'pages/_app.page';
import { useMemo } from 'react';
import { formatEmodes, reserveSortFn } from 'src/store/poolSelectors';
import { MarketDataType } from 'src/ui-config/marketsConfig';
import { fetchIconSymbolAndName } from 'src/ui-config/reservePatches';
import { getNetworkConfig } from 'src/utils/marketsAndNetworksConfig';

import { usePoolsEModes } from '../pool/usePoolEModes';
import { useUserPoolsReservesHumanized } from '../pool/useUserPoolReserves';
import { sdkLegacyReserves } from './sdkLegacyReserves';
import {
  sdkLegacyUser,
  sdkLegacyUserReserves,
  sdkUserEmodeCategoryId,
  withUnitIndexes,
} from './sdkLegacyUser';
import { lastFetchFailed, useUserPositionsData } from './useMarketsData';

// eMode categories change only through governance.
const EMODES_STALE_TIME = 60 * 60 * 1000;

type UseBackendAppDataParams = {
  market?: Market;
  marketData: MarketDataType;
  account?: string;
  // The backend returned this market; the hook reads nothing otherwise.
  enabled: boolean;
};

/**
 * The legacy AppDataProvider fields, built from backend data. getEModes stays on RPC (hourly)
 * because the backend has no eMode `isolated` flag.
 */
export const useBackendAppData = ({
  market,
  marketData,
  account,
  enabled,
}: UseBackendAppDataParams) => {
  const servedMarkets = enabled ? [marketData] : [];
  // Both paths need getEModes, so it starts at once instead of after the backend answers.
  const eModesQuery = usePoolsEModes(marketData.v3 ? [marketData] : [], {
    staleTime: EMODES_STALE_TIME,
    refetchInterval: false,
  })[0];
  const positionsQuery = useUserPositionsData({ client, marketData, account, enabled });

  const sdkEmodeId = enabled && market && account ? sdkUserEmodeCategoryId(market) : 0;
  // The backend reports the category only through a reserve it lists; ask the chain otherwise.
  const rpcUserReservesQuery = useUserPoolsReservesHumanized(
    sdkEmodeId === undefined ? servedMarkets : []
  )[0];
  const userEmodeCategoryId = sdkEmodeId ?? rpcUserReservesQuery?.data?.userEmodeCategoryId;

  const reserves = useMemo(() => {
    if (!enabled || !market || !eModesQuery?.data) return undefined;
    const networkConfig = getNetworkConfig(marketData.chainId);
    return sdkLegacyReserves(
      market,
      marketData.addresses.LENDING_POOL_ADDRESS_PROVIDER,
      eModesQuery.data
    )
      .map((reserve) => ({
        ...withUnitIndexes(reserve),
        ...fetchIconSymbolAndName(reserve),
        isWrappedBaseAsset:
          reserve.symbol.toLowerCase() === networkConfig.wrappedBaseAssetSymbol?.toLowerCase(),
      }))
      .sort(reserveSortFn);
  }, [enabled, market, eModesQuery?.data, marketData]);

  const eModes = useMemo(() => (reserves ? formatEmodes(reserves) : {}), [reserves]);

  const positions = positionsQuery.data;
  const user = useMemo(
    () =>
      reserves && positions && userEmodeCategoryId !== undefined
        ? sdkLegacyUser({
            reserves,
            eModes,
            supplies: positions.supplies,
            borrows: positions.borrows,
            user: account as string,
            userEmodeCategoryId,
            marketTitle: marketData.market,
            currentTimestamp: dayjs().unix(),
          })
        : undefined,
    [reserves, positions, account, userEmodeCategoryId, eModes, marketData.market]
  );

  const userReserves = useMemo(
    () =>
      reserves && positions && account
        ? sdkLegacyUserReserves(reserves, positions.supplies, positions.borrows, account)
        : [],
    [reserves, positions, account]
  );

  return {
    reserves,
    eModes,
    user,
    userReserves,
    reservesLoading: enabled && !reserves,
    userLoading: enabled && !!account && !user && !lastFetchFailed(positionsQuery),
    // Any read this path needs failing sends the market back to RPC.
    failed:
      lastFetchFailed(positionsQuery) ||
      (enabled && lastFetchFailed(eModesQuery) && !eModesQuery?.data) ||
      (lastFetchFailed(rpcUserReservesQuery) && userEmodeCategoryId === undefined),
  };
};

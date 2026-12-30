import type { EmodeMarketCategory, Market, MarketUserState, Reserve } from '@aave/graphql';
import { UserReserveData } from '@aave/math-utils';
import { client } from 'pages/_app.page';
import React, { PropsWithChildren, useContext } from 'react';
import { EmodeCategory } from 'src/helpers/types';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';
import { fetchIconSymbolAndName } from 'src/ui-config/reservePatches';

import { formatEmodes } from '../../store/poolSelectors';
import {
  ExtendedFormattedUser as _ExtendedFormattedUser,
  useExtendedUserSummariesAndIncentives,
} from '../pool/useExtendedUserSummaryAndIncentives';
import {
  FormattedReservesAndIncentives,
  usePoolsFormattedReserves,
} from '../pool/usePoolFormattedReserves';
import { usePoolsReservesHumanized } from '../pool/usePoolReserves';
import { usePoolSupportsMulticall } from '../pool/usePoolSupportsMulticall';
import { useUserPoolsReservesHumanized } from '../pool/useUserPoolReserves';
import { FormattedUserReserves } from '../pool/useUserSummaryAndIncentives';
import {
  SDK_MARKET_REFERENCE_CURRENCY_DECIMALS,
  SDK_MARKET_REFERENCE_PRICE_IN_USD,
} from './sdkLegacyReserves';
import { useBackendAppData } from './useBackendAppData';
import { hasSettled, lastFetchFailed, useMarketsData } from './useMarketsData';

/**
 * removes the marketPrefix from a symbol
 * @param symbol
 * @param prefix
 */
export const unPrefixSymbol = (symbol: string, prefix: string) => {
  return symbol.toUpperCase().replace(RegExp(`^(${prefix[0]}?${prefix.slice(1)})`), '');
};

/**
 * @deprecated Use FormattedReservesAndIncentives type from usePoolFormattedReserves hook
 */
export type ComputedReserveData = FormattedReservesAndIncentives;

/**
 * @deprecated Use FormattedUserReserves type from useUserSummaryAndIncentives hook
 */
export type ComputedUserReserveData = FormattedUserReserves;

/**
 * @deprecated Use ExtendedFormattedUser type from useExtendedUserSummaryAndIncentives hook
 */
export type ExtendedFormattedUser = _ExtendedFormattedUser;
export type ReserveWithId = Reserve & { id: string };
export interface AppDataContextType {
  loading: boolean;
  /** SDK market snapshot */
  market?: Market;
  totalBorrows?: number;
  supplyReserves: ReserveWithId[];
  borrowReserves: ReserveWithId[];
  eModeCategories: EmodeMarketCategory[];
  userState?: MarketUserState;
  /** The legacy fields below come from the backend; RPC otherwise */
  servedByBackend: boolean;
  /** Legacy fields (deprecated) kept temporarily for incremental migration */
  reserves: ComputedReserveData[];
  eModes: Record<number, EmodeCategory>;
  /** Pool.multicall exists (POOL_REVISION >= 8) */
  poolSupportsMulticall: boolean;
  user?: ExtendedFormattedUser;
  marketReferencePriceInUsd: string;
  marketReferenceCurrencyDecimals: number;
  userReserves: UserReserveData[];
}

const AppDataContext = React.createContext<AppDataContextType>({} as AppDataContextType);

/**
 * This is the only provider you'll ever need.
 * It fetches reserves /incentives & walletbalances & keeps them updated.
 */
export const AppDataProvider: React.FC<PropsWithChildren> = ({ children }) => {
  const { currentAccount } = useWeb3Context();

  const currentMarketData = useRootStore((state) => state.currentMarketData);

  const marketsQuery = useMarketsData({
    client,
    marketData: currentMarketData,
    account: currentAccount,
  });
  const { data } = marketsQuery;
  const marketsSettled = hasSettled(marketsQuery);
  const marketsFailed = lastFetchFailed(marketsQuery);

  const marketAddress = currentMarketData.addresses.LENDING_POOL.toLowerCase();

  const sdkMarket = data?.find((item) => item.address.toLowerCase() === marketAddress);

  const totalBorrows = sdkMarket?.borrowReserves.reduce((acc, reserve) => {
    const value = reserve.borrowInfo?.total?.usd ?? 0;
    return acc + Number(value);
  }, 0);

  const patchUnderlyingToken = (reserve: Reserve) => {
    const patch = fetchIconSymbolAndName({
      underlyingAsset: reserve.underlyingToken.address,
      symbol: reserve.underlyingToken.symbol,
      name: reserve.underlyingToken.name,
    });
    return {
      ...reserve.underlyingToken,
      name: patch.name ?? reserve.underlyingToken.name,
      symbol: patch.symbol ?? reserve.underlyingToken.symbol,
    };
  };

  const supplyReserves = (sdkMarket?.supplyReserves ?? []).map((reserve) => ({
    ...reserve,
    underlyingToken: patchUnderlyingToken(reserve),
    id: `${sdkMarket?.address}-${reserve.underlyingToken.address}`,
  }));

  const borrowReserves = (sdkMarket?.borrowReserves ?? []).map((reserve) => ({
    ...reserve,
    underlyingToken: patchUnderlyingToken(reserve),
    id: `${sdkMarket?.address}-${reserve.underlyingToken.address}`,
  }));

  const eModeCategories = sdkMarket?.eModeCategories ?? [];
  const marketUserState = sdkMarket?.userState ?? undefined;

  const backendHasMarket =
    !!sdkMarket && !currentMarketData.isFork && !currentMarketData.appDataFromRpc;
  const backend = useBackendAppData({
    market: sdkMarket,
    marketData: currentMarketData,
    account: currentAccount || undefined,
    enabled: backendHasMarket,
  });
  // When the latest tx on this market was mined, while the backend has not indexed it yet.
  const awaitingSince = useRootStore((state) => {
    const pending = state.marketsAwaitingIndexing[state.currentMarket];
    return pending && pending.count > 0 ? pending.since : 0;
  });
  const awaitingIndexing = awaitingSince > 0;
  // Markets the backend doesn't return (v2, forks, some testnets) read from RPC, and so does
  // any market while one of the backend path's reads fails.
  const servedByBackend = backendHasMarket && !marketsFailed && !backend.failed;
  // After a tx, RPC already has it and the backend may not: read RPC until the backend catches up.
  const readRpc = !servedByBackend || awaitingIndexing;
  // Markets that read RPC whatever the backend returns start their reads at once.
  const rpcOnly =
    !currentMarketData.v3 || !!currentMarketData.isFork || !!currentMarketData.appDataFromRpc;
  const rpcMarkets = rpcOnly || (marketsSettled && readRpc) ? [currentMarketData] : [];

  const reservesQuery = usePoolsReservesHumanized(rpcMarkets)[0];
  const formattedReservesQuery = usePoolsFormattedReserves(rpcMarkets)[0];
  const userReservesQuery = useUserPoolsReservesHumanized(rpcMarkets)[0];
  const userSummaryQuery = useExtendedUserSummariesAndIncentives(rpcMarkets)[0];
  const formattedPoolReserves = formattedReservesQuery?.data;

  const { data: poolSupportsMulticall } = usePoolSupportsMulticall(currentMarketData);

  const rpcLoading = (query?: { isPending: boolean }) => !query || query.isPending;
  const rpcPending =
    (!rpcOnly && !marketsSettled) ||
    rpcLoading(reservesQuery) ||
    rpcLoading(formattedReservesQuery) ||
    (!!currentAccount && (rpcLoading(userReservesQuery) || rpcLoading(userSummaryQuery)));
  // The backend values stay on screen until RPC values read after the tx load, so a tx shows
  // no skeletons and no RPC values cached from before it.
  const rpcHasTx =
    !rpcPending &&
    (reservesQuery?.dataUpdatedAt ?? 0) >= awaitingSince &&
    (!currentAccount || (userReservesQuery?.dataUpdatedAt ?? 0) >= awaitingSince);
  const showBackend = servedByBackend && (!awaitingIndexing || !rpcHasTx);
  const loading = showBackend ? backend.reservesLoading || backend.userLoading : rpcPending;

  const legacy = showBackend
    ? {
        reserves: backend.reserves || [],
        eModes: backend.eModes,
        user: backend.user,
        userReserves: backend.userReserves,
        marketReferencePriceInUsd: SDK_MARKET_REFERENCE_PRICE_IN_USD,
        marketReferenceCurrencyDecimals: SDK_MARKET_REFERENCE_CURRENCY_DECIMALS,
      }
    : {
        reserves: formattedPoolReserves || [],
        eModes: formattedPoolReserves ? formatEmodes(formattedPoolReserves) : {},
        user: userSummaryQuery?.data,
        userReserves: userReservesQuery?.data?.userReserves || [],
        marketReferencePriceInUsd:
          reservesQuery?.data?.baseCurrencyData.marketReferenceCurrencyPriceInUsd || '0',
        marketReferenceCurrencyDecimals:
          reservesQuery?.data?.baseCurrencyData.marketReferenceCurrencyDecimals || 0,
      };

  return (
    <AppDataContext.Provider
      value={{
        loading,
        market: sdkMarket,
        totalBorrows,
        supplyReserves,
        borrowReserves,
        eModeCategories,
        userState: marketUserState,
        servedByBackend: showBackend,
        // Legacy fields (to be removed once consumers migrate)
        ...legacy,
        poolSupportsMulticall: poolSupportsMulticall ?? false,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
};

export const useAppDataContext = () => useContext(AppDataContext);

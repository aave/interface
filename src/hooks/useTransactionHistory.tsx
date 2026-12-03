import { orderStatus } from '@aave/client/actions';
import {
  chainId,
  evmAddress,
  OrderDirection,
  OrderId,
  PageSize,
  SwapActivity,
  useAaveClient,
  useUserTransactionHistory,
  UseUserTransactionHistoryArgs,
} from '@aave/react';
import { Cursor } from '@aave/types';
import { OrderBookApi } from '@cowprotocol/cow-sdk';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isChainIdSupportedByCoWProtocol } from 'src/components/transactions/Swap/constants/cow.constants';
import {
  APP_CODE_PER_SWAP_TYPE,
  APP_CODE_VALUES,
} from 'src/components/transactions/Swap/constants/shared.constants';
import { COW_ENV } from 'src/components/transactions/Swap/helpers/cow';
import { SwapType } from 'src/components/transactions/Swap/types';
import {
  foldSwapLegs,
  getTransactionAction,
  getTransactionId,
  HistoryRow,
} from 'src/modules/history/helpers';
import {
  actionFilterMap,
  ActionName,
  CowSwapSubset,
  hasCollateralReserve,
  hasPrincipalReserve,
  hasReserve,
  hasSrcOrDestToken,
  HistoryFilters,
  isCowSwapSubset,
  swapTypeToTransactionHistoryItemType,
  TransactionHistoryItemUnion,
} from 'src/modules/history/types';
import { ERC20Service } from 'src/services/Erc20Service';
import { useRootStore } from 'src/store/root';
import { queryKeysFactory } from 'src/ui-config/queries';
import { TOKEN_LIST } from 'src/ui-config/TokenList';
import { getProvider } from 'src/utils/marketsAndNetworksConfig';
import {
  activityStatusOf,
  CowAdapterEntry,
  cowUidOf,
  getAdapterSwapHistory,
  historyStatusOf,
  isSwapActivity,
  ParaswapAdapterEntry,
  swapActivityLegsOf,
  swapTypeOfActivity,
  tradedAmountsOf,
} from 'src/utils/swapAdapterHistory';
import { useShallow } from 'zustand/shallow';

import { useAppDataContext } from './app-data-provider/useAppDataProvider';

const sortTransactionsByTimestampDesc = (
  a: TransactionHistoryItemUnion,
  b: TransactionHistoryItemUnion
) => {
  return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
};

const HISTORY_TYPES: NonNullable<UseUserTransactionHistoryArgs['filter']> = [
  'SUPPLY',
  'WITHDRAW',
  'BORROW',
  'REPAY',
  'USAGE_AS_COLLATERAL',
  'LIQUIDATION_CALL',
  'TOKEN_TO_TOKEN_SWAP',
  'SUPPLY_SWAP',
  'BORROW_SWAP',
  'REPAY_WITH_SUPPLY',
  'WITHDRAW_SWAP',
  'LEVERAGE',
];

const reserveSubsetOf = (token: ReturnType<typeof swapActivityLegsOf>['src']['token']) => ({
  underlyingAsset: token.address,
  name: token.name,
  symbol: token.symbol,
  decimals: token.decimals,
});

// Past backend swaps render as the CoW rows the backend order flow saves locally.
const swapActivityToHistoryItem = (activity: SwapActivity): TransactionHistoryItemUnion => {
  const { src, dest } = swapActivityLegsOf(activity);
  return {
    action: swapTypeToTransactionHistoryItemType(swapTypeOfActivity(activity)) ?? ActionName.Swap,
    id: activity.id,
    timestamp: activity.timestamp,
    underlyingSrcToken: reserveSubsetOf(src.token),
    underlyingDestToken: reserveSubsetOf(dest.token),
    srcAmount: src.amount,
    destAmount: dest.amount,
    status: activityStatusOf(activity),
    protocol: 'cow',
    orderId: activity.id,
    chainId: activity.chain.chainId,
    viaBackend: true,
    explorerUrl: activity.explorerUrl,
    settlementTxHash: activity.settlementTxHash ?? undefined,
  };
};

// Backend ids and CoW uids of the swaps the backend history already lists.
const listedSwapKeysOf = (sdkRows: TransactionHistoryItemUnion[]) => {
  const keys = new Set<string>();
  for (const row of sdkRows) {
    if (!isCowSwapSubset(row)) continue;
    keys.add(row.orderId);
    if (row.explorerUrl) keys.add(cowUidOf(row.explorerUrl));
  }
  return keys;
};

// Drops CoW orderbook and local rows for swaps the backend history already lists.
const withoutListedSwaps = (rows: TransactionHistoryItemUnion[], keys: Set<string>) =>
  keys.size === 0
    ? rows
    : rows.filter(
        (row) =>
          !isCowSwapSubset(row) || !(keys.has(row.orderId) || keys.has(row.orderId.toLowerCase()))
      );

export const applyTxHistoryFilters = ({
  searchQuery,
  filterQuery,
  txns,
}: HistoryFilters & { txns: TransactionHistoryItemUnion[] }) => {
  let filteredTxns: TransactionHistoryItemUnion[];

  // Apply search filter
  if (searchQuery.length > 0) {
    const lowerSearchQuery = searchQuery.toLowerCase();

    filteredTxns = txns.filter((txn: TransactionHistoryItemUnion) => {
      let collateralSymbol = '';
      let principalSymbol = '';
      let collateralName = '';
      let principalName = '';
      let symbol = '';
      let name = '';
      let srcToken = '';
      let destToken = '';

      //SDK structure
      if (hasCollateralReserve(txn)) {
        collateralSymbol = txn.collateral.reserve.underlyingToken.symbol.toLowerCase();
        collateralName = txn.collateral.reserve.underlyingToken.name.toLowerCase();
      }

      if (hasPrincipalReserve(txn)) {
        principalSymbol = txn.debtRepaid.reserve.underlyingToken.symbol.toLowerCase();
        principalName = txn.debtRepaid.reserve.underlyingToken.name.toLowerCase();
      }

      if (hasReserve(txn)) {
        symbol = txn.reserve.underlyingToken.symbol.toLowerCase();
        name = txn.reserve.underlyingToken.name.toLowerCase();
      }

      // CowSwap structure
      if (hasSrcOrDestToken(txn)) {
        const swapTxn = txn as unknown as {
          underlyingSrcToken: { symbol: string };
          underlyingDestToken: { symbol: string };
        };
        srcToken = swapTxn.underlyingSrcToken.symbol.toLowerCase();
        destToken = swapTxn.underlyingDestToken.symbol.toLowerCase();
      }

      // handle special case where user searches for ethereum but asset names are abbreviated as ether
      const altName = name.includes('ether') && !name.includes('tether') ? 'ethereum' : '';

      return (
        symbol.includes(lowerSearchQuery) ||
        collateralSymbol.includes(lowerSearchQuery) ||
        principalSymbol.includes(lowerSearchQuery) ||
        name.includes(lowerSearchQuery) ||
        altName.includes(lowerSearchQuery) ||
        collateralName.includes(lowerSearchQuery) ||
        principalName.includes(lowerSearchQuery) ||
        srcToken.includes(lowerSearchQuery) ||
        destToken.includes(lowerSearchQuery)
      );
    });
  } else {
    filteredTxns = txns;
  }

  // apply txn type filter
  if (filterQuery.length > 0) {
    filteredTxns = filteredTxns.filter((txn: TransactionHistoryItemUnion) => {
      const action = getTransactionAction(txn);
      if (filterQuery.includes(actionFilterMap(action))) {
        return true;
      } else {
        return false;
      }
    });
  }
  return filteredTxns;
};

// A swap row stays when it or one of its legs matches, so a leg never shows without its swap.
export const filterHistoryRows = ({
  searchQuery,
  filterQuery,
  rows,
}: HistoryFilters & { rows: HistoryRow[] }) => {
  const kept = new Set(
    applyTxHistoryFilters({
      searchQuery,
      filterQuery,
      txns: rows.flatMap((row) => [row.transaction, ...row.legs]),
    })
  );
  return rows.filter((row) => kept.has(row.transaction) || row.legs.some((leg) => kept.has(leg)));
};

export const useTransactionHistory = ({ isFilterActive }: { isFilterActive: boolean }) => {
  const [currentMarketData, account] = useRootStore(
    useShallow((state) => [state.currentMarketData, state.account])
  );

  const { reserves, loading: reservesLoading } = useAppDataContext();
  const client = useAaveClient();
  const [sdkCursor, setSdkCursor] = useState<Cursor | null>(null);
  const [sdkTransactions, setSdkTransactions] = useState<TransactionHistoryItemUnion[]>([]);
  const sdkTransactionIds = useRef<Set<string>>(new Set());
  const [isFetchingAllSdkPages, setIsFetchingAllSdkPages] = useState(true);
  const [hasLoadedInitialSdkPage, setHasLoadedInitialSdkPage] = useState(false);
  const [shouldKeepFetching, setShouldKeepFetching] = useState(false);

  const isAccountValid = account && account.length > 0;

  const {
    data: sdkData,
    loading: sdkLoading,
    error: sdkError,
  } = useUserTransactionHistory({
    market: evmAddress(currentMarketData.addresses.LENDING_POOL),
    user: isAccountValid
      ? evmAddress(account as string)
      : evmAddress('0x0000000000000000000000000000000000000000'),
    chainId: chainId(currentMarketData.chainId),
    filter: HISTORY_TYPES,
    orderBy: { date: OrderDirection.Desc },
    pageSize: PageSize.Fifty,
    cursor: sdkCursor,
  });

  useEffect(() => {
    setSdkCursor(null);
    setSdkTransactions([]);
    sdkTransactionIds.current.clear();
    setIsFetchingAllSdkPages(true);
    setHasLoadedInitialSdkPage(false);
  }, [account, currentMarketData.addresses.LENDING_POOL, currentMarketData.chainId]);

  useEffect(() => {
    if (!sdkData?.items?.length) {
      if (!sdkLoading && !sdkData?.pageInfo?.next) {
        setIsFetchingAllSdkPages(false);
        if (!hasLoadedInitialSdkPage) {
          setHasLoadedInitialSdkPage(true);
        }
      }
      return;
    }

    const items = sdkData.items.map((item) =>
      isSwapActivity(item) ? swapActivityToHistoryItem(item) : item
    );
    const newTransactions = items.filter((transaction) => {
      const transactionId = getTransactionId(transaction);
      if (sdkTransactionIds.current.has(transactionId)) {
        return false;
      }
      sdkTransactionIds.current.add(transactionId);
      return true;
    });

    if (newTransactions.length > 0) {
      setSdkTransactions((prev) => [...prev, ...newTransactions]);
      if (!hasLoadedInitialSdkPage) {
        setHasLoadedInitialSdkPage(true);
      }
    }
  }, [sdkData, sdkLoading, hasLoadedInitialSdkPage]);

  useEffect(() => {
    if (sdkLoading) {
      setIsFetchingAllSdkPages(true);
      return;
    }

    const nextCursor = sdkData?.pageInfo?.next ?? null;
    if (nextCursor && nextCursor !== sdkCursor) {
      setIsFetchingAllSdkPages(true);
      setSdkCursor(nextCursor);
      return;
    }

    if (!nextCursor) {
      setIsFetchingAllSdkPages(false);
    }
  }, [sdkData?.pageInfo?.next, sdkLoading, sdkCursor]);

  useEffect(() => {
    if (sdkError && !hasLoadedInitialSdkPage) {
      setHasLoadedInitialSdkPage(true);
      setIsFetchingAllSdkPages(false);
    }
  }, [sdkError, hasLoadedInitialSdkPage]);

  const getSDKTransactions = (): TransactionHistoryItemUnion[] => {
    return sdkTransactions;
  };

  const fetchForDownload = async ({
    searchQuery,
    filterQuery,
  }: HistoryFilters): Promise<HistoryRow[]> => {
    const sdkTransactions = getSDKTransactions();
    const skip = 0;
    const allCowSwapOrders = await fetchCowSwapsHistory(PAGE_SIZE, skip);

    const allTransactions: TransactionHistoryItemUnion[] = [
      ...sdkTransactions,
      ...withoutListedSwaps(allCowSwapOrders, listedSwapKeysOf(sdkTransactions)),
    ];

    return filterHistoryRows({ searchQuery, filterQuery, rows: foldSwapLegs(allTransactions) });
  };

  const fetchCowSwapsHistory = async (first: number, skip: number) => {
    const chainId = currentMarketData.chainId;

    let apiTxns: TransactionHistoryItemUnion[] = [];
    if (isChainIdSupportedByCoWProtocol(chainId)) {
      const orderBookApi = new OrderBookApi({ chainId: chainId, env: COW_ENV });
      const orders = await orderBookApi.getOrders({
        owner: account,
        limit: first,
        offset: skip,
      });

      const filteredCowAaveOrders = (
        await Promise.all(
          orders.map(async (order) => {
            try {
              const appData = JSON.parse(order.fullAppData ?? '{}');
              const appCode = appData.appCode;

              if (APP_CODE_VALUES.includes(appCode)) {
                return order;
              }
            } catch (error) {
              console.error('Error parsing app data:', error);
            }
            return null;
          })
        )
      ).filter((order) => order !== null);

      apiTxns = await Promise.all(
        filteredCowAaveOrders.map<Promise<TransactionHistoryItemUnion | null>>(async (order) => {
          const erc20Service = new ERC20Service(getProvider);

          // Helper function to find token info from pool reserves
          const findTokenFromReserves: (tokenAddress: string) =>
            | {
                address: string;
                name: string;
                symbol: string;
                decimals: number;
                isAToken?: boolean;
              }
            | undefined = (tokenAddress: string) => {
            const reserve = reserves?.find(
              (reserve) =>
                reserve.underlyingAsset.toLowerCase() === tokenAddress.toLowerCase() ||
                reserve.aTokenAddress.toLowerCase() === tokenAddress.toLowerCase()
            );

            if (reserve) {
              return {
                address: tokenAddress,
                name: reserve.name,
                symbol: reserve.symbol,
                decimals: reserve.decimals,
                isAToken: reserve.aTokenAddress.toLowerCase() === tokenAddress.toLowerCase(),
              };
            }
            return undefined;
          };

          let srcToken = findTokenFromReserves(order.sellToken);
          let destToken = findTokenFromReserves(order.buyToken);

          // Fallback to TOKEN_LIST if not found in pool reserves (for non-Aave tokens)
          if (!srcToken) {
            srcToken = TOKEN_LIST.tokens.find(
              (token) =>
                token.chainId == chainId &&
                token.address.toLowerCase() == order.sellToken.toLowerCase()
            );
          }

          if (!destToken) {
            destToken = TOKEN_LIST.tokens.find(
              (token) =>
                token.chainId == chainId &&
                token.address.toLowerCase() == order.buyToken.toLowerCase()
            );
          }

          // Custom tokens - only if erc20Service is available
          if (!srcToken && erc20Service) {
            srcToken = await erc20Service
              .getTokenInfo(order.sellToken, chainId)
              .then((token) => ({ ...token, underlyingAsset: token.address }))
              .catch(() => {
                console.error('Error fetching custom token', order.sellToken);
                return undefined;
              });
          }

          if (!destToken && erc20Service) {
            destToken = await erc20Service
              .getTokenInfo(order.buyToken, chainId)
              .then((token) => ({ ...token, underlyingAsset: token.address }))
              .catch(() => {
                console.error('Error fetching custom token', order.buyToken);
                return undefined;
              });
          }

          // Otherwise, we can not display it
          if (!srcToken || !destToken) {
            return null;
          }

          // We define the Order's swap type based on the app code
          const appCode = (() => {
            try {
              return JSON.parse(order.fullAppData ?? '{}').appCode;
            } catch (e) {
              console.error('Error parsing order.fullAppData:', order.fullAppData, e);
              return undefined;
            }
          })();

          const swapType = Object.entries(APP_CODE_PER_SWAP_TYPE).find(
            ([, code]) => code === appCode
          )?.[0] as keyof typeof APP_CODE_PER_SWAP_TYPE | undefined;

          return {
            action:
              swapTypeToTransactionHistoryItemType(swapType ?? SwapType.Swap) ?? ActionName.Swap,
            id: order.uid,
            timestamp: new Date(order.creationDate).toISOString(),
            underlyingSrcToken: {
              underlyingAsset: srcToken.address,
              name: srcToken.name,
              symbol: srcToken.symbol,
              decimals: srcToken.decimals,
            },
            srcAToken: srcToken.isAToken,
            underlyingDestToken: {
              underlyingAsset: destToken.address,
              name: destToken.name,
              symbol: destToken.symbol,
              decimals: destToken.decimals,
            },
            destAToken: destToken.isAToken,
            protocol: 'cow',
            srcAmount:
              order.executedSellAmount && order.executedBuyAmount != '0'
                ? order.executedSellAmount
                : order.sellAmount,
            destAmount:
              order.executedBuyAmount && order.executedSellAmount != '0'
                ? order.executedBuyAmount
                : order.buyAmount,
            status: order.status,
            orderId: order.uid,
            chainId: chainId,
          };
        })
      ).then((txns) => txns.filter((txn) => txn !== null));
    }

    // Merge in locally stored adapter entries (CoW + ParaSwap) for this account/chain
    // This is needed because Paraswap txs are not included in the subgraph yet and CoW adapters orders are sent by the adapters instances therefore not returned by asking for the user's trades.
    // Only the first page carries them, like the SDK rows, so later pages never repeat them.
    const localEntries = skip === 0 ? getAdapterSwapHistory(chainId, account || '') : [];

    // Build a set of CoW orderIds returned by API to dedupe
    const apiCowIds = new Set(
      apiTxns
        .filter((t: TransactionHistoryItemUnion) => !!t && isCowSwapSubset(t))
        .map((t: CowSwapSubset) => t.orderId)
        .filter(Boolean)
    );

    const localCowTxns: TransactionHistoryItemUnion[] = await Promise.all(
      (localEntries as CowAdapterEntry[])
        .filter((e) => e.protocol === 'cow' && !apiCowIds.has(e.orderId))
        .map(async (e: CowAdapterEntry) => {
          let srcAmount = e.srcAmount;
          let destAmount = e.destAmount;
          let status = e.status;
          let explorerUrl: string | undefined;
          try {
            if (e.viaBackend) {
              const result = await orderStatus(client, { id: e.orderId as OrderId });
              const order = result.isOk() ? result.value : null;
              if (order) {
                status = historyStatusOf(order);
                explorerUrl = order.explorerUrl;
                const traded = tradedAmountsOf(order.operation);
                if (traded && order.__typename === 'OrderFulfilled') {
                  srcAmount = traded.sell;
                  destAmount = traded.buy;
                }
              }
            } else if (isChainIdSupportedByCoWProtocol(chainId)) {
              const orderBookApi = new OrderBookApi({ chainId, env: COW_ENV });
              const order = await orderBookApi.getOrder(e.orderId, { chainId });
              // Prefer executed amounts if non-zero
              if (order?.executedSellAmount && order.executedSellAmount !== '0') {
                srcAmount = order.executedSellAmount;
              }
              if (order?.executedBuyAmount && order.executedBuyAmount !== '0') {
                destAmount = order.executedBuyAmount;
              }
              if (order?.status) {
                status = order.status;
              }
            }
          } catch (err) {
            // Keep local amounts if API fails
            console.error(
              'Error enriching CoW adapter order with executed amounts',
              e.orderId,
              err
            );
          }

          return {
            action: swapTypeToTransactionHistoryItemType(e.swapType) ?? ActionName.Swap,
            id: e.orderId,
            timestamp: e.timestamp,
            underlyingSrcToken: {
              underlyingAsset: e.srcToken.address,
              name: e.srcToken.name,
              symbol: e.srcToken.symbol,
              decimals: e.srcToken.decimals,
            },
            srcAToken: e.srcToken.isAToken,
            underlyingDestToken: {
              underlyingAsset: e.destToken.address,
              name: e.destToken.name,
              symbol: e.destToken.symbol,
              decimals: e.destToken.decimals,
            },
            destAToken: e.destToken.isAToken,
            srcAmount,
            destAmount,
            status,
            protocol: 'cow',
            orderId: e.orderId,
            chainId: e.chainId,
            adapterInstanceAddress: e.adapterInstanceAddress,
            usedAdapter: e.usedAdapter,
            viaBackend: e.viaBackend,
            explorerUrl,
          } as TransactionHistoryItemUnion;
        })
    );

    const localParaswapTxns: TransactionHistoryItemUnion[] = (
      localEntries as ParaswapAdapterEntry[]
    )
      .filter((e) => e.protocol === 'paraswap')
      .map((e: ParaswapAdapterEntry) => ({
        action: swapTypeToTransactionHistoryItemType(e.swapType) ?? ActionName.Swap,
        id: e.txHash,
        timestamp: e.timestamp,
        underlyingSrcToken: {
          underlyingAsset: e.srcToken.address,
          name: e.srcToken.name,
          symbol: e.srcToken.symbol,
          decimals: e.srcToken.decimals,
        },
        protocol: 'paraswap',
        srcAToken: e.srcToken.isAToken,
        underlyingDestToken: {
          underlyingAsset: e.destToken.address,
          name: e.destToken.name,
          symbol: e.destToken.symbol,
          decimals: e.destToken.decimals,
        },
        destAToken: e.destToken.isAToken,
        srcAmount: e.srcAmount,
        destAmount: e.destAmount,
        status: e.status,
        txHash: e.txHash,
        chainId: e.chainId,
      }));

    const combined = [...apiTxns, ...localCowTxns, ...localParaswapTxns];
    return combined.sort(sortTransactionsByTimestampDesc);
  };

  const PAGE_SIZE = 50; //Limit SDK and CowSwap to same page size

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isLoading: isLoadingHistory,
    isFetchingNextPage,
    isError,
    error,
  } = useInfiniteQuery({
    queryKey: queryKeysFactory.transactionHistory(account, currentMarketData),
    queryFn: async ({ pageParam = 0 }) => {
      const cowSwapOrders = await fetchCowSwapsHistory(PAGE_SIZE, pageParam);
      return cowSwapOrders.sort(sortTransactionsByTimestampDesc);
    },
    enabled: !!account && !reservesLoading && !!reserves && !sdkLoading,
    getNextPageParam: (
      lastPage: TransactionHistoryItemUnion[],
      allPages: TransactionHistoryItemUnion[][]
    ) => {
      // The first page adds local entries on top of the API page, so it can exceed the page size.
      const moreDataAvailable = lastPage.length >= PAGE_SIZE;
      if (!moreDataAvailable) {
        return undefined;
      }
      return allPages.length * PAGE_SIZE;
    },
    initialPageParam: 0,
  });

  const mergedData = useMemo(() => {
    if (!data) {
      if (sdkTransactions.length === 0) {
        return data;
      }

      return {
        pageParams: [0],
        pages: [sdkTransactions.slice().sort(sortTransactionsByTimestampDesc)],
      };
    }

    const listedSwapKeys = listedSwapKeysOf(sdkTransactions);
    const pagesWithSdk = data.pages.map((page, index) => {
      const unlisted = withoutListedSwaps(page, listedSwapKeys);
      if (index === 0) {
        const combined = [...sdkTransactions, ...unlisted];
        return combined.sort(sortTransactionsByTimestampDesc);
      }
      return unlisted;
    });

    return {
      ...data,
      pages: pagesWithSdk,
    };
  }, [data, sdkTransactions]);

  // If filter is active, keep fetching until all data is returned so that it's guaranteed all filter results will be returned
  useEffect(() => {
    if (isFilterActive && hasNextPage && !isFetchingNextPage) {
      setShouldKeepFetching(true);
    } else {
      setShouldKeepFetching(false);
    }
  }, [isFilterActive, hasNextPage, isFetchingNextPage]);

  // Trigger a fetch when shouldKeepFetching is set to true
  useEffect(() => {
    if (reservesLoading) {
      // Wait for reserves to load
      return;
    }

    if (shouldKeepFetching) {
      fetchNextPage();
    }
  }, [shouldKeepFetching, fetchNextPage, reservesLoading]);

  const isInitialSdkLoading = !hasLoadedInitialSdkPage && (sdkLoading || isFetchingAllSdkPages);

  return {
    data: mergedData,
    fetchNextPage,
    isFetchingNextPage,
    hasNextPage,
    isLoading: reservesLoading || isLoadingHistory || isInitialSdkLoading,
    isError: isError || !!sdkError,
    error: error || sdkError,
    fetchForDownload,
  };
};

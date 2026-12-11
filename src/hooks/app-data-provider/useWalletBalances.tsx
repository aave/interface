import { API_ETH_MOCK_ADDRESS, ReservesDataHumanized } from '@aave/contract-helpers';
import { nativeToUSD, normalize, USD_DECIMALS } from '@aave/math-utils';
import { BigNumber } from 'bignumber.js';
import { UserPoolTokensBalances } from 'src/services/WalletBalanceService';
import { useRootStore } from 'src/store/root';
import { MarketDataType, networkConfigs } from 'src/utils/marketsAndNetworksConfig';

import { usePoolsReservesHumanized } from '../pool/usePoolReserves';
import { usePoolsTokensBalance } from '../pool/usePoolTokensBalance';
import { useAppDataContext } from './useAppDataProvider';

export interface WalletBalance {
  amount: string;
  amountUSD: string;
}

export interface WalletBalancesMap {
  [address: string]: WalletBalance;
}

type PricedReserve = {
  underlyingAsset: string;
  decimals: number;
  priceInMarketReferenceCurrency: string;
  isWrappedBaseAsset: boolean;
};

type ReservePrices = {
  reserves: PricedReserve[];
  baseCurrencyData: {
    marketReferenceCurrencyDecimals: number;
    marketReferenceCurrencyPriceInUsd: string;
  };
};

type FormatAggregatedBalanceParams = {
  prices?: ReservePrices;
  balances?: UserPoolTokensBalances[];
};

const pricesFromRpc = (
  reservesHumanized: ReservesDataHumanized | undefined,
  marketData: MarketDataType
): ReservePrices | undefined =>
  reservesHumanized && {
    reserves: reservesHumanized.reservesData.map((reserve) => ({
      ...reserve,
      isWrappedBaseAsset:
        reserve.symbol.toLowerCase() ===
        networkConfigs[marketData.chainId].wrappedBaseAssetSymbol?.toLowerCase(),
    })),
    baseCurrencyData: reservesHumanized.baseCurrencyData,
  };

const formatAggregatedBalance = ({ prices, balances }: FormatAggregatedBalanceParams) => {
  const reserves = prices?.reserves || [];
  const baseCurrencyData = prices?.baseCurrencyData || {
    marketReferenceCurrencyDecimals: 0,
    marketReferenceCurrencyPriceInUsd: '0',
  };

  const walletBalances = balances ?? [];
  // process data
  let hasEmptyWallet = true;
  const aggregatedBalance = walletBalances.reduce((acc, reserve) => {
    const poolReserve = reserves.find((poolReserve) => {
      if (reserve.address === API_ETH_MOCK_ADDRESS.toLowerCase()) {
        return poolReserve.isWrappedBaseAsset;
      }
      return poolReserve.underlyingAsset.toLowerCase() === reserve.address;
    });
    if (reserve.amount !== '0') hasEmptyWallet = false;
    if (poolReserve) {
      acc[reserve.address] = {
        amount: normalize(reserve.amount, poolReserve.decimals),
        amountUSD: nativeToUSD({
          amount: new BigNumber(reserve.amount),
          currencyDecimals: poolReserve.decimals,
          priceInMarketReferenceCurrency: poolReserve.priceInMarketReferenceCurrency,
          marketReferenceCurrencyDecimals: baseCurrencyData.marketReferenceCurrencyDecimals,
          normalizedMarketReferencePriceInUsd: normalize(
            baseCurrencyData.marketReferenceCurrencyPriceInUsd,
            USD_DECIMALS
          ),
        }),
      };
    }
    return acc;
  }, {} as WalletBalancesMap);
  return {
    walletBalances: aggregatedBalance,
    hasEmptyWallet,
  };
};

export const usePoolsWalletBalances = (marketDatas: MarketDataType[]) => {
  const user = useRootStore((store) => store.account);
  const currentMarket = useRootStore((store) => store.currentMarket);
  const appData = useAppDataContext();
  // The current market's prices are already in app data when the backend serves it.
  const fromAppData = (marketData: MarketDataType) =>
    !!appData.servedByBackend && marketData.market === currentMarket;
  const appDataPrices: ReservePrices = {
    reserves: appData.reserves ?? [],
    baseCurrencyData: {
      marketReferenceCurrencyDecimals: appData.marketReferenceCurrencyDecimals,
      marketReferenceCurrencyPriceInUsd: appData.marketReferencePriceInUsd,
    },
  };
  const tokensBalanceQueries = usePoolsTokensBalance(marketDatas, user);
  const rpcMarketDatas = marketDatas.filter((marketData) => !fromAppData(marketData));
  const rpcReservesQueries = usePoolsReservesHumanized(rpcMarketDatas);
  const pricesQueries = marketDatas.map((marketData) => {
    if (fromAppData(marketData)) {
      return { isLoading: appData.loading, data: appDataPrices };
    }
    const query = rpcReservesQueries[rpcMarketDatas.indexOf(marketData)];
    return { isLoading: query.isLoading, data: pricesFromRpc(query.data, marketData) };
  });
  const isLoading =
    tokensBalanceQueries.some((elem) => elem.isLoading) ||
    pricesQueries.some((elem) => elem.isLoading);
  const walletBalances = pricesQueries.map((query, index) =>
    formatAggregatedBalance({
      prices: query.data,
      balances: tokensBalanceQueries[index]?.data,
    })
  );
  return {
    walletBalances,
    isLoading,
  };
};

export interface WalletBalances {
  walletBalances: WalletBalancesMap;
  hasEmptyWallet: boolean;
  loading: boolean;
}

export const useWalletBalances = (marketData: MarketDataType): WalletBalances => {
  const { walletBalances, isLoading } = usePoolsWalletBalances([marketData]);
  return {
    walletBalances: walletBalances[0].walletBalances,
    hasEmptyWallet: walletBalances[0].hasEmptyWallet,
    loading: isLoading,
  };
};

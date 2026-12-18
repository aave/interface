import { chainId, evmAddress } from '@aave/client';
import { userMarketState } from '@aave/client/actions';
import { useQuery } from '@tanstack/react-query';
import { client } from 'pages/_app.page';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';
import { AtRiskMarket, isHealthFactorAtRisk } from 'src/utils/healthFactorWarning';
import { CustomMarket, marketsData } from 'src/utils/marketsAndNetworksConfig';

import { backendMarketCandidates, useAllUserPositions } from './app-data-provider/useMarketsData';

const marketKey = (chain: number, address: string) => `${chain}-${address.toLowerCase()}`;

const marketIdByKey = new Map(
  backendMarketCandidates.map((id) => [
    marketKey(marketsData[id].chainId, marketsData[id].addresses.LENDING_POOL),
    id,
  ])
);

type MarketPositions = { key: string; collateral: string[]; debt: string[] };

const fetchAtRiskMarkets = async (
  user: string,
  debtMarkets: MarketPositions[]
): Promise<AtRiskMarket<CustomMarket>[]> => {
  const account = evmAddress(user);
  const states = await Promise.all(
    debtMarkets.map(({ key }) => {
      const market = marketsData[marketIdByKey.get(key) as CustomMarket];
      return userMarketState(client, {
        market: evmAddress(market.addresses.LENDING_POOL),
        chainId: chainId(market.chainId),
        user: account,
      });
    })
  );

  return debtMarkets.flatMap((position, i) => {
    const state = states[i];
    // One failing market should not hide warnings for the others
    if (state.isErr() || state.value.healthFactor == null) return [];
    const marketId = marketIdByKey.get(position.key) as CustomMarket;
    const healthFactor = Number(state.value.healthFactor);
    const atRisk = isHealthFactorAtRisk({
      healthFactor,
      collateralSymbols: position.collateral,
      debtSymbols: position.debt,
    });
    return atRisk ? [{ marketId, title: marketsData[marketId].marketTitle, healthFactor }] : [];
  });
};

/**
 * V3 markets other than the one being viewed where the user's health factor is at risk.
 * Uses the Aave API, so it costs a few requests regardless of how many markets exist.
 */
export const useOtherMarketsAtRisk = () => {
  const { currentAccount } = useWeb3Context();
  const currentMarketData = useRootStore((store) => store.currentMarketData);
  const positions = useAllUserPositions(client, currentAccount, true).data;

  const byMarket = new Map<string, MarketPositions>();
  const positionFor = (chain: number, address: string) => {
    const key = marketKey(chain, address);
    if (!byMarket.has(key)) byMarket.set(key, { key, collateral: [], debt: [] });
    return byMarket.get(key) as MarketPositions;
  };
  positions?.borrows.forEach((b) =>
    positionFor(b.market.chain.chainId, b.market.address).debt.push(b.currency.symbol)
  );
  positions?.supplies
    .filter((s) => s.isCollateral)
    .forEach((s) =>
      positionFor(s.market.chain.chainId, s.market.address).collateral.push(s.currency.symbol)
    );
  // HF is only needed (and fetched) for markets where the user has debt
  const debtMarkets = [...byMarket.values()].filter(
    (p) => p.debt.length && marketIdByKey.has(p.key)
  );

  const { data } = useQuery({
    queryKey: ['otherMarketsAtRisk', currentAccount, debtMarkets],
    queryFn: () => fetchAtRiskMarkets(currentAccount, debtMarkets),
    enabled: !!currentAccount && !!positions,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  // Compare by pool address so the fork of the viewed market is excluded too
  const currentPool = currentMarketData.addresses.LENDING_POOL.toLowerCase();
  return (data ?? []).filter(
    (m) => marketsData[m.marketId].addresses.LENDING_POOL.toLowerCase() !== currentPool
  );
};

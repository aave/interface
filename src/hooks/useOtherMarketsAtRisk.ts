import { chainId, evmAddress } from '@aave/client';
import { userBorrows, userMarketState, userSupplies } from '@aave/client/actions';
import { useQuery } from '@tanstack/react-query';
import { client } from 'pages/_app.page';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';
import { AtRiskMarket, isHealthFactorAtRisk } from 'src/utils/healthFactorWarning';
import { availableMarkets, CustomMarket, marketsData } from 'src/utils/marketsAndNetworksConfig';

const marketKey = (chain: number, address: string) => `${chain}-${address.toLowerCase()}`;

// V3 markets the SDK can serve: forks and external markets are skipped
const crossMarketCandidates = availableMarkets.filter((id) => {
  const market = marketsData[id];
  return market.v3 && !market.isFork && !market.externalUrl;
});

const marketIdByKey = new Map(
  crossMarketCandidates.map((id) => [
    marketKey(marketsData[id].chainId, marketsData[id].addresses.LENDING_POOL),
    id,
  ])
);

const marketInputs = crossMarketCandidates.map((id) => ({
  chainId: chainId(marketsData[id].chainId),
  address: evmAddress(marketsData[id].addresses.LENDING_POOL),
}));

const fetchAtRiskMarkets = async (user: string): Promise<AtRiskMarket<CustomMarket>[]> => {
  const account = evmAddress(user);
  const [borrows, collaterals] = await Promise.all([
    userBorrows(client, { markets: marketInputs, user: account }),
    userSupplies(client, { markets: marketInputs, user: account, collateralsOnly: true }),
  ]);
  if (borrows.isErr()) throw borrows.error;
  if (collaterals.isErr()) throw collaterals.error;

  const positions = new Map<string, { collateral: string[]; debt: string[] }>();
  const positionFor = (chain: number, address: string) => {
    const key = marketKey(chain, address);
    if (!positions.has(key)) positions.set(key, { collateral: [], debt: [] });
    return positions.get(key) as { collateral: string[]; debt: string[] };
  };
  borrows.value.forEach((b) =>
    positionFor(b.market.chain.chainId, b.market.address).debt.push(b.currency.symbol)
  );
  collaterals.value.forEach((s) =>
    positionFor(s.market.chain.chainId, s.market.address).collateral.push(s.currency.symbol)
  );

  // HF is only needed (and fetched) for markets where the user has debt
  const debtMarkets = [...positions.entries()].filter(
    ([key, p]) => p.debt.length && marketIdByKey.has(key)
  );
  const states = await Promise.all(
    debtMarkets.map(([key]) => {
      const market = marketsData[marketIdByKey.get(key) as CustomMarket];
      return userMarketState(client, {
        market: evmAddress(market.addresses.LENDING_POOL),
        chainId: chainId(market.chainId),
        user: account,
      });
    })
  );

  return debtMarkets.flatMap(([key, position], i) => {
    const state = states[i];
    // One failing market should not hide warnings for the others
    if (state.isErr() || state.value.healthFactor == null) return [];
    const marketId = marketIdByKey.get(key) as CustomMarket;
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

  const { data } = useQuery({
    queryKey: ['otherMarketsAtRisk', currentAccount],
    queryFn: () => fetchAtRiskMarkets(currentAccount),
    enabled: !!currentAccount && marketInputs.length > 0,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  // Compare by pool address so the fork of the viewed market is excluded too
  const currentPool = currentMarketData.addresses.LENDING_POOL.toLowerCase();
  return (data ?? []).filter(
    (m) => marketsData[m.marketId].addresses.LENDING_POOL.toLowerCase() !== currentPool
  );
};

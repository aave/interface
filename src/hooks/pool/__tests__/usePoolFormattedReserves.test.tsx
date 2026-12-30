import { formatReservesAndIncentives } from '@aave/math-utils';
import { renderHook } from '@testing-library/react';
import { MarketDataType } from 'src/ui-config/marketsConfig';

import { usePoolFormattedReserves, usePoolsFormattedReserves } from '../usePoolFormattedReserves';

jest.mock('@aave/math-utils', () => ({
  formatReservesAndIncentives: jest.fn(() => [{ symbol: 'WETH' }, { symbol: 'USDC' }]),
}));
jest.mock('src/store/poolSelectors', () => ({ reserveSortFn: () => 0 }));
jest.mock('src/ui-config/reservePatches', () => ({ fetchIconSymbolAndName: () => ({}) }));
jest.mock('src/utils/marketsAndNetworksConfig', () => ({
  getNetworkConfig: () => ({ wrappedBaseAssetSymbol: 'WETH' }),
}));
jest.mock('../selectors', () => ({
  selectReserves: () => [],
  selectBaseCurrencyData: () => ({}),
}));
jest.mock('../usePoolReserves', () => {
  const queries = [{}, {}].map((data) => ({ data, error: null, isPending: false }));
  return { usePoolsReservesHumanized: (markets: unknown[]) => queries.slice(0, markets.length) };
});
jest.mock('../usePoolReservesIncentives', () => {
  const query = { data: [], error: null, isPending: false };
  return { usePoolsReservesIncentivesHumanized: () => [query, query] };
});
jest.mock('../usePoolEModes', () => {
  const query = { data: [], error: null, isPending: false };
  return { usePoolsEModes: () => [query, query] };
});

describe('usePoolFormattedReserves', () => {
  it('formats the reserves once and reuses them on every render', () => {
    const { result, rerender } = renderHook(() =>
      usePoolFormattedReserves({ chainId: 1 } as MarketDataType)
    );
    const first = result.current.data;
    expect(first?.map((reserve) => reserve.isWrappedBaseAsset)).toEqual([true, false]);

    rerender();
    rerender();
    expect(result.current.data).toBe(first);
    expect(formatReservesAndIncentives).toHaveBeenCalledTimes(1);
  });

  it('keeps the reserves of several markets at once', () => {
    const markets = [{ chainId: 1 }, { chainId: 2 }] as MarketDataType[];
    const { result, rerender } = renderHook(() => usePoolsFormattedReserves(markets));
    const first = result.current.map(({ data }) => data);

    rerender();
    expect(result.current.map(({ data }) => data)).toEqual(first);
    result.current.forEach(({ data }, index) => expect(data).toBe(first[index]));
  });
});

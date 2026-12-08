import {
  getCorrelationGroup,
  getHealthFactorBannerState,
  isCorrelatedPosition,
  isHealthFactorAtRisk,
} from '../healthFactorWarning';

describe('getCorrelationGroup', () => {
  it('splits stables by currency', () => {
    expect(getCorrelationGroup('USDC')).toBe('usd');
    expect(getCorrelationGroup('sUSDe')).toBe('usd');
    expect(getCorrelationGroup('EURC')).toBe('eur');
  });

  it('groups ETH and BTC derivatives', () => {
    expect(getCorrelationGroup('wstETH')).toBe('eth');
    expect(getCorrelationGroup('WETH')).toBe('eth');
    expect(getCorrelationGroup('cbBTC')).toBe('btc');
  });

  it('returns undefined for unknown assets', () => {
    expect(getCorrelationGroup('AAVE')).toBeUndefined();
  });
});

describe('isCorrelatedPosition', () => {
  it('is true when all collateral and debt share a group', () => {
    expect(isCorrelatedPosition(['wstETH', 'weETH'], ['WETH'])).toBe(true);
    expect(isCorrelatedPosition(['sUSDe'], ['USDC', 'USDT'])).toBe(true);
  });

  it('is false when groups are mixed', () => {
    expect(isCorrelatedPosition(['wstETH'], ['USDC'])).toBe(false);
    expect(isCorrelatedPosition(['wstETH', 'USDC'], ['WETH'])).toBe(false);
    expect(isCorrelatedPosition(['EURC'], ['USDC'])).toBe(false);
  });

  it('is false when any asset is unknown', () => {
    expect(isCorrelatedPosition(['AAVE'], ['AAVE'])).toBe(false);
  });

  it('is false without collateral or debt', () => {
    expect(isCorrelatedPosition([], ['WETH'])).toBe(false);
    expect(isCorrelatedPosition(['WETH'], [])).toBe(false);
  });
});

describe('isHealthFactorAtRisk', () => {
  const uncorrelated = { collateralSymbols: ['WETH'], debtSymbols: ['USDC'] };
  const correlated = { collateralSymbols: ['wstETH'], debtSymbols: ['WETH'] };

  it('uses 1.15 for uncorrelated positions', () => {
    expect(isHealthFactorAtRisk({ ...uncorrelated, healthFactor: 1.15 })).toBe(true);
    expect(isHealthFactorAtRisk({ ...uncorrelated, healthFactor: 1.16 })).toBe(false);
  });

  it('uses 1.02 for correlated positions', () => {
    expect(isHealthFactorAtRisk({ ...correlated, healthFactor: 1.02 })).toBe(true);
    expect(isHealthFactorAtRisk({ ...correlated, healthFactor: 1.05 })).toBe(false);
  });

  it('ignores non-positive health factors and positions without debt', () => {
    expect(isHealthFactorAtRisk({ ...uncorrelated, healthFactor: 0 })).toBe(false);
    expect(isHealthFactorAtRisk({ ...uncorrelated, healthFactor: -1 })).toBe(false);
    expect(isHealthFactorAtRisk({ ...uncorrelated, healthFactor: NaN })).toBe(false);
    expect(
      isHealthFactorAtRisk({ collateralSymbols: ['WETH'], debtSymbols: [], healthFactor: 1.1 })
    ).toBe(false);
  });
});

describe('getHealthFactorBannerState', () => {
  const base = { marketId: 'base', title: 'Base', healthFactor: 1.1 };
  const arb = { marketId: 'arb', title: 'Arbitrum', healthFactor: 1.05 };

  it('returns none when nothing is at risk', () => {
    expect(getHealthFactorBannerState(false, [])).toEqual({ kind: 'none' });
  });

  it('returns current when only the viewed market is at risk', () => {
    expect(getHealthFactorBannerState(true, [])).toEqual({ kind: 'current' });
  });

  it('returns singleOther for one other market', () => {
    expect(getHealthFactorBannerState(false, [base])).toEqual({
      kind: 'singleOther',
      market: base,
    });
  });

  it('returns multipleOthers sorted by ascending HF', () => {
    expect(getHealthFactorBannerState(false, [base, arb])).toEqual({
      kind: 'multipleOthers',
      markets: [arb, base],
    });
  });

  it('returns currentAndOthers sorted by ascending HF', () => {
    expect(getHealthFactorBannerState(true, [base, arb])).toEqual({
      kind: 'currentAndOthers',
      others: [arb, base],
    });
  });
});

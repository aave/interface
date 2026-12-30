import { getLeveragePriceDifference } from '../priceDifference.helpers';

const amount = (value: string) => ({ amount: { value } });

const rates = (overrides = {}) => ({
  srcTokenPriceUsd: 2000,
  destTokenPriceUsd: 1,
  backendQuote: {
    sell: amount('10000'),
    buy: amount('4.995'),
    finalSell: amount('10000'),
    finalBuy: amount('4.95'),
    costs: {
      networkCosts: amount('5'),
      partnerFee: amount('10'),
      providerFee: amount('15'),
      flashloanFee: amount('5'),
    },
    ...overrides,
  },
});

describe('getLeveragePriceDifference', () => {
  it('splits the total into price impact, every fee and the slippage left', () => {
    expect(getLeveragePriceDifference(rates())).toEqual({
      total: -1,
      priceImpact: -0.1,
      fees: -0.35,
      slippage: -0.55,
    });
  });

  it('reads a better price than the oracle as a gain', () => {
    expect(getLeveragePriceDifference(rates({ buy: amount('5.01') }))?.priceImpact).toBe(0.2);
  });

  it('keeps the rounded parts adding up to the total', () => {
    const parts = getLeveragePriceDifference(
      rates({ sell: amount('9966.6'), buy: amount('4.98333'), finalBuy: amount('4.96666') })
    );
    expect(parts && parts.priceImpact + parts.fees + parts.slippage).toBeCloseTo(
      parts?.total ?? NaN,
      10
    );
  });

  it('never yields a negative zero', () => {
    const parts = getLeveragePriceDifference(rates({ buy: amount('4.9999999') }));
    expect(Object.is(parts?.priceImpact, 0)).toBe(true);
  });

  it('works without a flash loan and is undefined with nothing sold', () => {
    const { costs } = rates().backendQuote;
    expect(
      getLeveragePriceDifference(rates({ costs: { ...costs, flashloanFee: null } }))?.fees
    ).toBe(-0.3);
    expect(getLeveragePriceDifference(rates({ finalSell: amount('0') }))).toBeUndefined();
  });
});

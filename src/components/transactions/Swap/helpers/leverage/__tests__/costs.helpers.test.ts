import { getLeverageCosts, LeverageCostRates } from '../costs.helpers';

const rates = (
  costs: Record<string, string | undefined>,
  destTokenPriceUsd = 1
): LeverageCostRates =>
  ({
    destTokenPriceUsd,
    backendQuote: {
      costs: Object.fromEntries(
        Object.entries(costs).map(([key, value]) => [key, value && { amount: { value } }])
      ),
    },
  } as unknown as LeverageCostRates);

describe('getLeverageCosts', () => {
  it('prices every cost in the debt asset and adds them up', () => {
    const costs = getLeverageCosts(
      rates(
        { networkCosts: '0.0001', flashloanFee: '0.0002', partnerFee: '0.0003', providerFee: '0' },
        3000
      )
    );
    expect(costs.network).toBeCloseTo(0.3);
    expect(costs.execution).toBeCloseTo(0.6);
    expect(costs.swap).toBeCloseTo(0.9);
    expect(costs.provider).toBe(0);
    expect(costs.total).toBeCloseTo(1.8);
  });

  it('counts a missing flash loan fee as zero', () => {
    const costs = getLeverageCosts(
      rates({ networkCosts: '1', flashloanFee: undefined, partnerFee: '2', providerFee: '3' })
    );
    expect(costs.execution).toBe(0);
    expect(costs.total).toBe(6);
  });
});

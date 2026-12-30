import { valueToBigNumber } from '@aave/math-utils';

import { BackendRatesType } from '../../types';

export type Amount = { amount: { value: string } };

export type LeverageCostRates = Pick<BackendRatesType, 'destTokenPriceUsd'> & {
  backendQuote: {
    costs: Record<'networkCosts' | 'partnerFee' | 'providerFee', Amount> & {
      flashloanFee?: Amount | null;
    };
  };
};

export type LeverageCosts = Record<'network' | 'execution' | 'swap' | 'provider' | 'total', number>;

/** What a leverage order costs, in USD. The backend quotes every cost in the debt it sells. */
export const getLeverageCosts = ({
  backendQuote: { costs },
  destTokenPriceUsd: debtPrice,
}: LeverageCostRates): LeverageCosts => {
  const usd = (cost?: Amount | null) =>
    valueToBigNumber(cost?.amount.value ?? 0).multipliedBy(debtPrice);

  const network = usd(costs.networkCosts);
  const execution = usd(costs.flashloanFee);
  const swap = usd(costs.partnerFee);
  const provider = usd(costs.providerFee);

  return {
    network: network.toNumber(),
    execution: execution.toNumber(),
    swap: swap.toNumber(),
    provider: provider.toNumber(),
    total: network.plus(execution).plus(swap).plus(provider).toNumber(),
  };
};

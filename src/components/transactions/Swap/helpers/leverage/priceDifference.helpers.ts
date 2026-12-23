import { valueToBigNumber } from '@aave/math-utils';

import { BackendRatesType } from '../../types';

type Amount = { amount: { value: string } };

type LeverageRates = Pick<BackendRatesType, 'srcTokenPriceUsd' | 'destTokenPriceUsd'> & {
  backendQuote: Record<'sell' | 'buy' | 'finalSell' | 'finalBuy', Amount> & {
    costs: Record<'networkCosts' | 'partnerFee' | 'providerFee', Amount> & {
      flashloanFee?: Amount | null;
    };
  };
};

export type PriceDifference = Record<'total' | 'priceImpact' | 'fees' | 'slippage', number>;

/**
 * What a leverage order may lose at worst between the debt it sells and the collateral it buys,
 * as percentages of the debt sold; a loss is negative.
 */
export const getLeveragePriceDifference = ({
  backendQuote: { sell, buy, finalSell, finalBuy, costs },
  srcTokenPriceUsd: collateralPrice,
  destTokenPriceUsd: debtPrice,
}: LeverageRates): PriceDifference | undefined => {
  const usd = (leg: Amount, price: number) =>
    valueToBigNumber(leg.amount.value).multipliedBy(price);

  const given = usd(finalSell, debtPrice);
  if (!given.gt(0)) return undefined;

  // `+ 0` turns a rounded -0 into 0.
  const percentOfGiven = (value: ReturnType<typeof usd>) =>
    value.div(given).multipliedBy(100).decimalPlaces(2).toNumber() + 0;

  // Every cost is in the debt token.
  const feesUSD = [costs.networkCosts, costs.partnerFee, costs.providerFee, costs.flashloanFee]
    .filter((cost): cost is Amount => !!cost)
    .reduce((sum, cost) => sum.plus(usd(cost, debtPrice)), valueToBigNumber(0));

  const total = percentOfGiven(usd(finalBuy, collateralPrice).minus(given));
  const priceImpact = percentOfGiven(usd(buy, collateralPrice).minus(usd(sell, debtPrice)));
  const fees = percentOfGiven(feesUSD.negated());
  // The remainder of the rounded figures, so the parts shown add up to the total.
  const slippage = valueToBigNumber(total).minus(priceImpact).minus(fees).toNumber() + 0;

  return { total, priceImpact, fees, slippage };
};

import { valueToBigNumber } from '@aave/math-utils';

import { BackendRatesType } from '../../types';
import { Amount, getLeverageCosts, LeverageCostRates } from './costs.helpers';

type LeverageRates = Pick<BackendRatesType, 'srcTokenPriceUsd'> &
  LeverageCostRates & {
    backendQuote: Record<'sell' | 'buy' | 'finalSell' | 'finalBuy', Amount>;
  };

export type PriceDifference = Record<'total' | 'priceImpact' | 'fees' | 'slippage', number>;

/**
 * What a leverage order may lose at worst between the debt it sells and the collateral it buys,
 * as percentages of the debt sold; a loss is negative.
 */
export const getLeveragePriceDifference = (rates: LeverageRates): PriceDifference | undefined => {
  const {
    backendQuote: { sell, buy, finalSell, finalBuy },
    srcTokenPriceUsd: collateralPrice,
    destTokenPriceUsd: debtPrice,
  } = rates;
  const usd = (leg: Amount, price: number) =>
    valueToBigNumber(leg.amount.value).multipliedBy(price);

  const given = usd(finalSell, debtPrice);
  if (!given.gt(0)) return undefined;

  // `+ 0` turns a rounded -0 into 0.
  const percentOfGiven = (value: ReturnType<typeof usd>) =>
    value.div(given).multipliedBy(100).decimalPlaces(2).toNumber() + 0;

  const total = percentOfGiven(usd(finalBuy, collateralPrice).minus(given));
  const priceImpact = percentOfGiven(usd(buy, collateralPrice).minus(usd(sell, debtPrice)));
  const fees = percentOfGiven(valueToBigNumber(getLeverageCosts(rates).total).negated());
  // The remainder of the rounded figures, so the parts shown add up to the total.
  const slippage = valueToBigNumber(total).minus(priceImpact).minus(fees).toNumber() + 0;

  return { total, priceImpact, fees, slippage };
};

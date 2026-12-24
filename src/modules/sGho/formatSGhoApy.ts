import { BigNumber } from 'bignumber.js';

/** Formats a decimal APY (0.045087) as a percentage rounded down to two decimals ("4.50"). */
export const formatSGhoApy = (apy: BigNumber.Value) =>
  new BigNumber(apy).multipliedBy(100).toFixed(2, BigNumber.ROUND_DOWN);

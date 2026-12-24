import { BigNumber } from 'bignumber.js';

/** Formats a decimal APY (0.0451) as a percentage rounded down to one decimal ("4.5"). */
export const formatSGhoApy = (apy: BigNumber.Value) =>
  new BigNumber(apy).multipliedBy(100).toFixed(1, BigNumber.ROUND_DOWN);

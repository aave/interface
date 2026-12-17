import { ChainId } from '@aave/contract-helpers';

export interface V4Rates {
  supplyApy?: number;
  borrowApy?: number;
}

// V4 rates are hidden for now. An empty map hides the "Show V4 Rates" toggle in
// the markets filter bar and stops V4Rate from rendering anything in the list.
const NO_V4_RATES: Record<string, V4Rates> = {};

export const useV4Rates = (
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _chainId: ChainId
): Record<string, V4Rates> => NO_V4_RATES;

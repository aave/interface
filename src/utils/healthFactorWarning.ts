import { TOKEN_GROUPS } from 'src/components/transactions/Swap/helpers/shared/assetCorrelation.helpers';

/** Warn when 0 < HF <= this, for positions mixing uncorrelated assets */
export const HF_WARNING_THRESHOLD = 1.15;
/** Warn when 0 < HF <= this, when all collateral and debt move together (e.g. wstETH/WETH) */
export const HF_WARNING_THRESHOLD_CORRELATED = 1.02;

type CorrelationGroup = 'usd' | 'eur' | 'eth' | 'btc';

const EUR_STABLES = ['EURC', 'EURE'];

// Stables are split by currency: a EUR collateral against USD debt is not correlated
const CORRELATION_GROUPS: Record<CorrelationGroup, string[]> = {
  eur: EUR_STABLES,
  usd: TOKEN_GROUPS.stable.filter((token) => !EUR_STABLES.includes(token)),
  eth: TOKEN_GROUPS.correlatedEth,
  btc: TOKEN_GROUPS.correlatedBtc,
};

export const getCorrelationGroup = (symbol: string): CorrelationGroup | undefined => {
  const upper = symbol.toUpperCase();
  return (Object.keys(CORRELATION_GROUPS) as CorrelationGroup[]).find((group) =>
    // Suffix match so prefixed variants (e.g. aTokens, sUSDe) resolve to their group
    CORRELATION_GROUPS[group].some((token) => upper.endsWith(token))
  );
};

/**
 * A position is correlated when every collateral and every debt asset belongs to the same
 * group. Unknown assets count as uncorrelated, so they fall back to the stricter threshold.
 */
export const isCorrelatedPosition = (collateralSymbols: string[], debtSymbols: string[]) => {
  const symbols = [...collateralSymbols, ...debtSymbols];
  if (!collateralSymbols.length || !debtSymbols.length) return false;
  const groups = new Set(symbols.map(getCorrelationGroup));
  return groups.size === 1 && !groups.has(undefined);
};

export type HealthFactorPosition = {
  healthFactor: number;
  collateralSymbols: string[];
  debtSymbols: string[];
};

export const isHealthFactorAtRisk = ({
  healthFactor,
  collateralSymbols,
  debtSymbols,
}: HealthFactorPosition) => {
  if (!debtSymbols.length || !(healthFactor > 0)) return false;
  const threshold = isCorrelatedPosition(collateralSymbols, debtSymbols)
    ? HF_WARNING_THRESHOLD_CORRELATED
    : HF_WARNING_THRESHOLD;
  return healthFactor <= threshold;
};

export type AtRiskMarket<T extends string = string> = {
  marketId: T;
  title: string;
  healthFactor: number;
};

export type HealthFactorBannerState<T extends string = string> =
  /** Only the market being viewed is at risk */
  | { kind: 'current' }
  /** The market being viewed is at risk, along with others */
  | { kind: 'currentAndOthers'; others: AtRiskMarket<T>[] }
  /** Exactly one other market is at risk */
  | { kind: 'singleOther'; market: AtRiskMarket<T> }
  /** Several other markets are at risk; `markets` is sorted by ascending HF */
  | { kind: 'multipleOthers'; markets: AtRiskMarket<T>[] }
  | { kind: 'none' };

export const getHealthFactorBannerState = <T extends string>(
  currentMarketAtRisk: boolean,
  otherAtRiskMarkets: AtRiskMarket<T>[]
): HealthFactorBannerState<T> => {
  const others = [...otherAtRiskMarkets].sort((a, b) => a.healthFactor - b.healthFactor);
  if (currentMarketAtRisk) {
    return others.length ? { kind: 'currentAndOthers', others } : { kind: 'current' };
  }
  if (others.length === 1) return { kind: 'singleOther', market: others[0] };
  if (others.length > 1) return { kind: 'multipleOthers', markets: others };
  return { kind: 'none' };
};

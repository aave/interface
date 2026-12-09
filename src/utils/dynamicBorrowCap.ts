import type { DynamicCap } from '@aave/graphql';
import { ReserveWithId } from 'src/hooks/app-data-provider/useAppDataProvider';

/**
 * Dynamic borrow cap (LlamaGuard Caps rate limiter) config and state for a reserve.
 *
 * The current dynamic cap is the reserve's own `borrowInfo.borrowCap`: the limiter
 * moves it. `maxCap` is the highest the limiter can raise it to.
 */
export type DynamicBorrowCap = DynamicCap;

export const DYNAMIC_BORROW_CAP_LEARN_MORE_URL =
  'https://governance.aave.com/t/arfc-dynamic-caps-oracle-rate-limiter/26219';

/**
 * The reserve's dynamic borrow cap, or null when it has none. Only a subset of
 * assets and chains are rate limited; callers show the plain borrow cap layout
 * for the rest.
 */
export const getDynamicBorrowCap = (reserve: ReserveWithId): DynamicBorrowCap | null =>
  reserve.borrowInfo?.dynamicCap ?? null;

/**
 * Ms timestamp of the next scheduled cap raise, or null when none is scheduled.
 * It can be in the past: the raise is due but the limiter has not executed it yet.
 */
export const getNextUpdateAt = (dynamicCap: DynamicBorrowCap): number | null => {
  if (!dynamicCap.nextUpdateAt) return null;
  const scheduled = Date.parse(dynamicCap.nextUpdateAt);
  return Number.isNaN(scheduled) ? null : scheduled;
};

/** Step size as a percentage of total borrowed, e.g. 10 for 10%. */
export const getStepPercent = (dynamicCap: DynamicBorrowCap): number =>
  Number(dynamicCap.step.formatted);

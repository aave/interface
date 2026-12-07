import { ReserveWithId } from 'src/hooks/app-data-provider/useAppDataProvider';

/**
 * On-chain dynamic borrow cap configuration + live state for a reserve.
 * All amounts are in underlying token units (not wei).
 *
 * NOTE: shape is provisional until the backend lands (AAVEV3-186).
 */
export type DynamicBorrowCap = {
  /** The cap currently enforced by the dynamic cap contract. */
  currentCap: string;
  /** Size of each increase as a percentage of total borrowed, e.g. 10 => 10%. */
  stepPercent: number;
  /** Hard ceiling on a single increase, in token units. */
  maxIncrease: string;
  /** Minimum delay between two cap increases. */
  updateIntervalSeconds: number;
  /** Unix timestamp (ms) at which the cap can next be raised. */
  nextUpdateAt: number;
};

// TODO(AAVEV3-185): point at the dynamic caps guide/blog post once published.
export const DYNAMIC_BORROW_CAP_LEARN_MORE_URL =
  'https://docs.aave.com/developers/whats-new/supply-borrow-caps';

type DynamicBorrowCapResolver = (reserve: ReserveWithId) => DynamicBorrowCap | null;

const noDynamicCap: DynamicBorrowCapResolver = () => null;

/**
 * Returns a lookup from reserve to its dynamic borrow cap, for lists that need caps
 * for many reserves at once, e.g. for sorting. Null means the reserve doesn't support
 * dynamic caps, and callers show the plain borrow cap layout.
 *
 * TODO(AAVEV3-186): read the dynamic cap from the backend. Until then no reserve has one.
 */
export const useDynamicBorrowCapResolver: (now: number) => DynamicBorrowCapResolver = () =>
  noDynamicCap;

/** Dynamic borrow cap for a single reserve, or null when it has none. See the resolver above. */
export const useDynamicBorrowCap: (
  reserve: ReserveWithId,
  now: number
) => DynamicBorrowCap | null = () => null;

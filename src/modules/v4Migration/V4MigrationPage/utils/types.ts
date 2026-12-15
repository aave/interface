import { CollateralFactorRange } from 'src/components/AssetBreakdownCard';
import { RewardsBreakdown } from 'src/components/RewardsBreakdownCard';

export interface Variation<T> {
  current: T;
  /** Missing when no V4 spoke is eligible for the position, so there is nothing to compare to. */
  after?: T;
}

/**
 * Why a position cannot move to a V4 spoke, or to any of them: the migration API's reason, or
 * `UNAVAILABLE` when it gave none the user could act on.
 */
export type IneligibleReason =
  | 'ASSET_NOT_SUPPORTED'
  | 'RESERVE_UNAVAILABLE'
  | 'SUPPLY_CAP_REACHED'
  | 'BORROW_CAP_REACHED'
  | 'HUB_LIQUIDITY_SHORT'
  | 'RATE_MOVE_TOO_LARGE'
  | 'PAST_KINK'
  | 'NET_APY_TOO_LOW'
  | 'BORROW_APY_TOO_HIGH'
  | 'UNAVAILABLE';

/**
 * Development only: the whole-position move a reason was given for, less the wallet, so the
 * figures behind the reason can be read from its preview.
 */
export type IneligibleReasonDebug =
  | {
      kind: 'earn';
      market: { address: string; chainId: number };
      spoke: string;
      currency: string;
      amount: string;
    }
  | { kind: 'borrow'; market: { address: string; chainId: number }; spoke: string };

export interface MigrationAsset {
  symbol: string;
  name: string;
  address: string;
}

/** An asset with what the position holds of it. */
export interface MigrationHolding extends MigrationAsset {
  usd: number;
  /** Offers the CF view in the collateral card. */
  collateralFactorRange?: CollateralFactorRange;
}

export interface EarnMigrationPosition {
  id: string;
  /** False when no V4 spoke is eligible for the position. Defaults to migratable. */
  canMigrate?: boolean;
  /** Set when `canMigrate` is false. */
  ineligibleReason?: IneligibleReason;
  ineligibleDebug?: IneligibleReasonDebug;
  asset: MigrationAsset;
  marketName: string;
  supplied: { amount: string; usd: string };
  supplyApy?: Variation<number>;
  /** What makes up the V4 rate, on hover of an incentives icon after it. */
  rewards?: RewardsBreakdown;
  projectedEarningsUSD?: Variation<number>;
}

export interface BorrowMigrationPosition {
  id: string;
  /** False when no V4 spoke is eligible for the position. Defaults to migratable. */
  canMigrate?: boolean;
  /** Set when `canMigrate` is false. */
  ineligibleReason?: IneligibleReason;
  ineligibleDebug?: IneligibleReasonDebug;
  chainId: number;
  marketName: string;
  netBalanceUSD?: number;
  collateral: MigrationHolding[];
  collateralUSD: number;
  borrowed: MigrationHolding[];
  borrowedUSD: number;
  borrowApy?: Variation<number>;
  healthFactor?: Variation<string>;
}

import { CollateralFactorRange } from 'src/components/AssetBreakdownCard';
import { RewardsBreakdown } from 'src/components/RewardsBreakdownCard';

export interface Variation<T> {
  current: T;
  /** Missing when no V4 spoke is eligible for the position, so there is nothing to compare to. */
  after?: T;
}

/**
 * Why a position has no V4 spoke to move to: the migration API's criterion it fell at, or
 * `UNAVAILABLE` when the API gave none.
 */
export type IneligibleReason =
  | 'ASSET_SUPPORTED'
  | 'LIQUIDITY_CAP'
  | 'RATE_IMPACT'
  | 'NET_APY'
  | 'UNAVAILABLE';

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
  chainId: number;
  marketName: string;
  netBalanceUSD?: number;
  collateral: MigrationHolding[];
  collateralUSD: number;
  borrowed: MigrationAsset[];
  borrowedUSD: number;
  borrowApy?: Variation<number>;
  healthFactor?: Variation<string>;
}

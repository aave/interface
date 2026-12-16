import { MigrationOpportunity } from '../../hooks/useMigrationApi';
import { findV4Reserve, V4SupplyReserve } from '../../hooks/useV4Reserves';
import { toRewardsBreakdown } from '../../utils/rewards';
import { getMigrationMarketTitle } from './markets';
import {
  BorrowMigrationPosition,
  EarnMigrationPosition,
  IneligibleReason,
  IneligibleReasonDebug,
  MigrationAsset,
  Variation,
} from './types';

type Currency = MigrationOpportunity['supplies'][number]['currency'];

const toAsset = ({ symbol, name, address }: Currency): MigrationAsset => ({
  symbol,
  name,
  address,
});

/** A before/after pair, or nothing when the position has no value today to compare from. */
const toVariation = <T>(
  current: string | null | undefined,
  after: string | null | undefined,
  convert: (value: string) => T
): Variation<T> | undefined => {
  if (current === null || current === undefined) return undefined;
  return {
    current: convert(current),
    after: after === null || after === undefined ? undefined : convert(after),
  };
};

const toNumber = (value: string | null) => (value === null ? undefined : Number(value));

const positionId = (opportunity: MigrationOpportunity, suffix?: string) =>
  [opportunity.market.chain.chainId, opportunity.market.address.toLowerCase(), suffix]
    .filter(Boolean)
    .join(':');

/** Reads a position id back into the V3 market, and for an earn position the supplied asset. */
export const parsePositionId = (id: string) => {
  const [chainId, market, asset] = id.split(':');
  if (!Number(chainId) || !market) return undefined;
  return { chainId: Number(chainId), market, asset };
};

type Target = MigrationOpportunity['targets'][number];

/**
 * Whether the V4 spoke lists every asset of the position, in the role the position holds it. The
 * API returns a target for every spoke on the chain; the ones that fail this have nothing to do
 * with the position, so they are not worth showing even as unavailable.
 */
export const listsPosition = (target: Target) =>
  !target.criteria.some((result) => result.criterion === 'ASSET_SUPPORTED' && !result.met);

/**
 * The order the API judges a spoke in. A spoke that fails one criterion is not judged on the later
 * ones, which then read as unmet too, so only the first unmet one says why it was ruled out.
 */
const CRITERIA_ORDER = ['ASSET_SUPPORTED', 'LIQUIDITY_CAP', 'RATE_IMPACT', 'NET_APY'];

const REASONS: ReadonlySet<string> = new Set<IneligibleReason>([
  'ASSET_NOT_SUPPORTED',
  'RESERVE_UNAVAILABLE',
  'SUPPLY_CAP_REACHED',
  'BORROW_CAP_REACHED',
  'HUB_LIQUIDITY_SHORT',
  'RATE_MOVE_TOO_LARGE',
  'PAST_KINK',
  'NET_APY_TOO_LOW',
  'BORROW_APY_TOO_HIGH',
]);

/** The criterion that ruled the spoke out, with how far down the API's order it stands. */
const ruledOutAt = (target: Target) => {
  const unmet = target.criteria.filter(({ met }) => !met);
  const stage = CRITERIA_ORDER.findIndex((criterion) =>
    unmet.some((result) => result.criterion === criterion)
  );
  return { stage, result: unmet.find((result) => result.criterion === CRITERIA_ORDER[stage]) };
};

/**
 * Why the position cannot move to this spoke, in the API's own words: the first reason of the
 * criterion that ruled it out. Missing when the spoke is eligible.
 */
export const toTargetIneligibleReason = (target: Target): IneligibleReason | undefined => {
  if (target.eligible) return undefined;
  const reason = ruledOutAt(target).result?.reasons.find((item) => REASONS.has(item));
  return (reason as IneligibleReason | undefined) ?? 'UNAVAILABLE';
};

/**
 * The one reason shown for a position with no spoke to move to. Every spoke has its own, so this
 * takes the spoke that came closest: a position one spoke turned down on rates alone is "rate too
 * low", even if other spokes do not list its asset at all.
 */
const toIneligible = (
  opportunity: MigrationOpportunity
): Pick<EarnMigrationPosition, 'ineligibleReason' | 'ineligibleDebug'> => {
  if (opportunity.bestTarget) return {};
  let closest: Target | undefined;
  let furthest = -1;
  for (const target of opportunity.targets) {
    const { stage } = ruledOutAt(target);
    if (!target.eligible && stage > furthest) {
      furthest = stage;
      closest = target;
    }
  }
  return {
    ineligibleReason: closest ? toTargetIneligibleReason(closest) : 'UNAVAILABLE',
    ineligibleDebug: closest && toIneligibleDebug(opportunity, closest),
  };
};

/** The whole position moved to one spoke, as the preview that explains its reason asks for it. */
export const toIneligibleDebug = (
  opportunity: MigrationOpportunity,
  target: Target
): IneligibleReasonDebug | undefined => {
  const market = { address: opportunity.market.address, chainId: opportunity.market.chain.chainId };
  const spoke = target.spoke.address;
  if (opportunity.kind === 'BORROW') return { kind: 'borrow', market, spoke };
  const supply = opportunity.supplies[0];
  return (
    supply && {
      kind: 'earn',
      market,
      spoke,
      currency: supply.currency.address,
    }
  );
};

/** The earn opportunity a row of the earn table was built from. */
export const findEarnOpportunity = (opportunities: MigrationOpportunity[], id: string) =>
  opportunities.find((opportunity) => {
    const supply = opportunity.supplies[0];
    return (
      opportunity.kind === 'EARN' &&
      !!supply &&
      positionId(opportunity, supply.currency.address.toLowerCase()) === id
    );
  });

/** The borrow opportunity a row of the borrow table was built from: one per V3 market. */
export const findBorrowOpportunity = (opportunities: MigrationOpportunity[], id: string) =>
  opportunities.find(
    (opportunity) => opportunity.kind === 'BORROW' && positionId(opportunity) === id
  );

/**
 * What the opportunities do not say, read elsewhere and joined to them when it has loaded. Without
 * it the positions are the same, less the rewards and the collateral factors.
 */
export interface MigrationPositionsContext {
  /** Each chain's V4 reserves, which carry the reward campaigns paying on a target. */
  v4Reserves?: Map<number, V4SupplyReserve[]>;
  /** A V3 collateral's factor on its market, 0 to 1, by `collateralFactorKey`. */
  v3CollateralFactors?: Map<string, number>;
}

export const collateralFactorKey = (chainId: number, market: string, asset: string) =>
  `${chainId}:${market}:${asset}`.toLowerCase();

const toEarnPosition = (
  opportunity: MigrationOpportunity,
  { v4Reserves }: MigrationPositionsContext
): EarnMigrationPosition | undefined => {
  const supply = opportunity.supplies[0];
  if (!supply) return undefined;
  const target = opportunity.bestTarget;
  const { chainId } = opportunity.market.chain;
  const reserve = target
    ? findV4Reserve(v4Reserves?.get(chainId), target.spoke.address, supply.currency.address)
    : undefined;

  return {
    id: positionId(opportunity, supply.currency.address.toLowerCase()),
    canMigrate: !!target,
    ...toIneligible(opportunity),
    asset: toAsset(supply.currency),
    marketName: getMigrationMarketTitle(opportunity.market),
    supplied: { amount: supply.amount.amount.value, usd: supply.amount.usd },
    supplyApy: toVariation(opportunity.apy?.value, target?.apy?.value, Number),
    rewards: reserve && toRewardsBreakdown(reserve, chainId),
    projectedEarningsUSD: toVariation(
      opportunity.yearlyEarningsUsd,
      target?.yearlyEarningsUsd,
      Number
    ),
  };
};

const toBorrowPosition = (
  opportunity: MigrationOpportunity,
  { v3CollateralFactors }: MigrationPositionsContext
): BorrowMigrationPosition => {
  const target = opportunity.bestTarget;
  const { market } = opportunity;
  const factorOf = (asset: string) =>
    v3CollateralFactors?.get(collateralFactorKey(market.chain.chainId, market.address, asset));

  return {
    id: positionId(opportunity),
    canMigrate: !!target,
    ...toIneligible(opportunity),
    chainId: opportunity.market.chain.chainId,
    marketName: getMigrationMarketTitle(opportunity.market),
    netBalanceUSD: toNumber(opportunity.netBalanceUsd),
    collateral: opportunity.supplies.map((supply) => {
      const factor = factorOf(supply.currency.address);
      return {
        ...toAsset(supply.currency),
        usd: toNumber(supply.amount.usd) ?? 0,
        collateralFactorRange:
          factor === undefined ? undefined : { lowest: factor, highest: factor },
      };
    }),
    collateralUSD: toNumber(opportunity.suppliedUsd) ?? 0,
    borrowed: opportunity.debts.map((debt) => ({
      ...toAsset(debt.currency),
      usd: toNumber(debt.amount.usd) ?? 0,
    })),
    borrowedUSD: toNumber(opportunity.borrowedUsd) ?? 0,
    borrowApy: toVariation(opportunity.borrowApy?.value, target?.borrowApy?.value, Number),
    // Like for like: the V3 position against the same position alone on V4, not merged into
    // whatever the wallet already holds on the spoke.
    healthFactor: toVariation(opportunity.healthFactor, target?.standaloneHealthFactor, String),
  };
};

/**
 * Splits the API's migration opportunities into the page's two tables. The "after" side of every
 * figure is the best eligible V4 spoke's; a position with none keeps only today's values. The health
 * factor is the moved position's alone on that spoke, leaving out what the wallet already holds there.
 */
export const toMigrationPositions = (
  opportunities: MigrationOpportunity[],
  context: MigrationPositionsContext = {}
) => ({
  earnPositions: opportunities
    .filter((opportunity) => opportunity.kind === 'EARN')
    .map((opportunity) => toEarnPosition(opportunity, context))
    .filter((position): position is EarnMigrationPosition => !!position),
  borrowPositions: opportunities
    .filter((opportunity) => opportunity.kind === 'BORROW')
    .map((opportunity) => toBorrowPosition(opportunity, context)),
});

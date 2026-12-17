import { MigrationOpportunity } from '../../hooks/useMigrationApi';
import { findV4Reserve, V4SupplyReserve } from '../../hooks/useV4Reserves';
import {
  listsPosition,
  toIneligibleDebug,
  toTargetIneligibleReason,
} from '../../V4MigrationPage/utils/opportunities';
import { IneligibleReason, IneligibleReasonDebug } from '../../V4MigrationPage/utils/types';
import { toEarnEntrySpokes } from './earnMarkets';

export interface EarnHub {
  /** The address of the V4 spoke the position moves through. */
  id: string;
  /** The hub's name; the spoke's when the V4 API could not tell which hub it belongs to. */
  name: string;
  /** The spoke's own name, which is its market's. */
  spokeName: string;
  apy: number;
  bestApy: boolean;
  unavailable: boolean;
  /** Why, when `unavailable`. */
  unavailableReason?: IneligibleReason;
  unavailableDebug?: IneligibleReasonDebug;
  /** Whether the spoke takes the asset as collateral. False when the V4 API could not tell. */
  canUseAsCollateral: boolean;
  /** The V4 reserve the position lands in, with the hub behind it. Missing as `name` says. */
  reserve?: V4SupplyReserve;
}

/**
 * The V4 hubs an earn position can move to, highest APY first. The migration API returns one
 * target per spoke, and several spokes can lead to the same hub, so a hub is shown once: through
 * the spoke Aave Pro deposits into that hub by (`toEarnEntrySpokes`), so the position lands where
 * a deposit made there would.
 *
 * When the API has no target for that spoke, or Aave Pro names none, the hub is entered through
 * the first of its spokes in the API's order, which puts eligible spokes first. `reserves`, from
 * the V4 API, say which hub a spoke belongs to; without them every spoke is listed on its own.
 */
export const toEarnHubs = (
  opportunity: MigrationOpportunity,
  reserves?: V4SupplyReserve[]
): EarnHub[] => {
  const best = opportunity.bestTarget?.spoke.address;
  const entries = toEarnEntrySpokes(opportunity.market.chain.chainId, reserves ?? []);
  const hubs = new Map<string, EarnHub>();

  for (const target of opportunity.targets.filter(listsPosition)) {
    const reserve = findV4Reserve(reserves, target.spoke.address);
    const key = reserve?.hubId ?? target.spoke.address;
    const bestApy = target.spoke.address === best;
    const shown = hubs.get(key);
    const isEntry = entries.get(key) === target.spoke.address.toLowerCase();

    if (shown && !isEntry) {
      shown.bestApy ||= bestApy;
      continue;
    }
    hubs.set(key, {
      id: target.spoke.address,
      name: reserve?.hubName ?? target.spoke.name,
      spokeName: target.spoke.name,
      apy: Number(target.apy?.value ?? 0),
      bestApy: bestApy || !!shown?.bestApy,
      unavailable: !target.eligible,
      unavailableReason: toTargetIneligibleReason(target),
      unavailableDebug: toIneligibleDebug(opportunity, target),
      // As collateral the position lands in the spoke's lowest reserve that takes it as such, which
      // need not be `reserve`.
      canUseAsCollateral: !!reserves?.some(
        (candidate) =>
          candidate.canUseAsCollateral &&
          candidate.spokeAddress.toLowerCase() === target.spoke.address.toLowerCase()
      ),
      reserve,
    });
  }

  return Array.from(hubs.values()).sort((a, b) => b.apy - a.apy);
};

/** A market the position can move to as collateral, with the reserve it lands in there. */
export type EarnMarket = EarnHub & { reserve: V4SupplyReserve };

/**
 * The V4 markets that take an earn position's asset as collateral, highest APY first. Unlike
 * `toEarnHubs` this lists every spoke: as collateral the position joins the wallet's position on
 * one market, so two markets of the same hub are different places to be.
 */
export const toEarnMarkets = (
  opportunity: MigrationOpportunity,
  reserves?: V4SupplyReserve[]
): EarnMarket[] => {
  const collateralReserves = reserves?.filter((reserve) => reserve.canUseAsCollateral);

  return opportunity.targets
    .filter(listsPosition)
    .flatMap((target) => {
      // The lowest reserve that takes the asset as collateral, as the migration API picks it.
      const reserve = findV4Reserve(collateralReserves, target.spoke.address);
      if (!reserve) return [];

      return [
        {
          id: target.spoke.address,
          name: reserve.hubName,
          spokeName: target.spoke.name,
          apy: Number(target.apy?.value ?? 0),
          bestApy: false,
          unavailable: !target.eligible,
          unavailableReason: toTargetIneligibleReason(target),
          unavailableDebug: toIneligibleDebug(opportunity, target),
          canUseAsCollateral: true,
          reserve,
        },
      ];
    })
    .sort((a, b) => b.apy - a.apy);
};

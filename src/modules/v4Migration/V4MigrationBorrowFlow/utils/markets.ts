import { MigrationOpportunity } from '../../hooks/useMigrationApi';
import { findV4Reserve, V4SupplyReserve } from '../../hooks/useV4Reserves';
import {
  listsPosition,
  toIneligibleDebug,
  toTargetIneligibleReason,
} from '../../V4MigrationPage/utils/opportunities';
import type { IneligibleReason, IneligibleReasonDebug } from '../../V4MigrationPage/utils/types';

export interface BorrowMarket {
  /** The V4 spoke's address. */
  id: string;
  name: string;
  /** The whole position's net APY once moved. Zero when the API ran no plan for the market. */
  apy: number;
  /** Missing when the API ran no plan for the market. */
  healthFactor?: string;
  /** The API's pick among the eligible markets. */
  best: boolean;
  unavailable: boolean;
  /** Why, when `unavailable`. */
  unavailableReason?: IneligibleReason;
  unavailableDebug?: IneligibleReasonDebug;
  /** The hubs the position's assets sit in on this market. Empty when the V4 API did not answer. */
  hubs: BorrowMarketHub[];
}

export interface BorrowMarketHub {
  id: string;
  name: string;
  curator?: { name: string; icon: string };
}

/** The hubs behind the reserves a position's assets land in on a spoke, its supplies' first. */
const toMarketHubs = (
  opportunity: MigrationOpportunity,
  spokeAddress: string,
  reserves: V4SupplyReserve[] | undefined
) => {
  const hubs = new Map<string, BorrowMarketHub>();
  for (const { currency } of [...opportunity.supplies, ...opportunity.debts]) {
    const reserve = findV4Reserve(reserves, spokeAddress, currency.address);
    if (reserve && !hubs.has(reserve.hubId)) {
      hubs.set(reserve.hubId, {
        id: reserve.hubId,
        name: reserve.hubName,
        curator: reserve.curator,
      });
    }
  }
  return Array.from(hubs.values());
};

/**
 * The V4 markets that list every asset of a borrow position: the API's pick first, then by net APY. The API
 * returns each market's name, APY, health factor and eligibility, but no history of that APY, so
 * a market has no 7-day average or chart. The hubs and their curators are read from the V4 API's `reserves`.
 */
export const toBorrowMarkets = (
  opportunity: MigrationOpportunity,
  reserves?: V4SupplyReserve[]
): BorrowMarket[] =>
  opportunity.targets
    .filter(listsPosition)
    .map((target) => {
      const apy = Number(target.apy?.value ?? 0);

      return {
        id: target.spoke.address,
        name: target.spoke.name,
        apy,
        healthFactor: target.standaloneHealthFactor ?? undefined,
        best: target.spoke.address === opportunity.bestTarget?.spoke.address,
        unavailable: !target.eligible,
        unavailableReason: toTargetIneligibleReason(target),
        unavailableDebug: toIneligibleDebug(opportunity, target),
        hubs: toMarketHubs(opportunity, target.spoke.address, reserves),
      };
    })
    .sort((a, b) => Number(b.best) - Number(a.best) || b.apy - a.apy);

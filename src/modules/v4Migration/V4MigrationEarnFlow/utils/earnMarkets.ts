import { ChainId } from '@aave/contract-helpers';

import { V4SupplyReserve } from '../../hooks/useV4Reserves';

/**
 * The market an Earn deposit enters each hub through, where a hub has several: Aave Pro's own
 * list, by the names the V4 API gives the hub and the market. Keep it in step with Aave Pro, so
 * a migrated position lands where a deposit made there would.
 */
const PREFERRED_EARN_MARKETS: Record<number, Record<string, string>> = {
  [ChainId.mainnet]: {
    Core: 'Main',
    Prime: 'Bluechip',
    Plus: 'Ethena Ecosystem',
    'Global Dollar': 'USDG Pendle',
    Sentora: 'RLUSD Yield',
  },
  [ChainId.avalanche]: { Core: 'Main' },
  [ChainId.base]: { 'Coinbase Stocks': 'Coinbase Stocks' },
};

const normalize = (name: string) => name.trim().toLowerCase();

const preferredMarketName = (chainId: number, hubName: string) =>
  Object.entries(PREFERRED_EARN_MARKETS[chainId] ?? {}).find(
    ([hub]) => normalize(hub) === normalize(hubName)
  )?.[1];

/**
 * The spoke an Earn deposit of one asset enters each hub through, by the hub's id, as Aave Pro
 * picks it: the only spoke that takes the asset there; else the hub's preferred one; else, when
 * that one does not take the asset, the one holding the most of it. A hub with several spokes and
 * no preferred one is left out.
 *
 * `reserves` are the reserves that take the asset as a supply, across the chain.
 */
export const toEarnEntrySpokes = (chainId: number, reserves: V4SupplyReserve[]) => {
  const spokesByHub = new Map<string, Map<string, V4SupplyReserve[]>>();
  for (const reserve of reserves) {
    const spokes = spokesByHub.get(reserve.hubId) ?? new Map<string, V4SupplyReserve[]>();
    const spoke = reserve.spokeAddress.toLowerCase();
    spokes.set(spoke, [...(spokes.get(spoke) ?? []), reserve]);
    spokesByHub.set(reserve.hubId, spokes);
  }

  const entries = new Map<string, string>();
  for (const [hubId, spokes] of spokesByHub) {
    const addresses = Array.from(spokes.keys());
    if (addresses.length === 1) {
      entries.set(hubId, addresses[0]);
      continue;
    }

    const [{ hubName }] = spokes.get(addresses[0]) ?? [];
    const preferred = preferredMarketName(chainId, hubName);
    if (!preferred) continue;

    const named = addresses.filter(
      (address) => normalize(spokes.get(address)?.[0].spokeName ?? '') === normalize(preferred)
    );
    // Two spokes under the preferred name cannot be told apart.
    if (named.length > 1) continue;

    const supplied = (address: string) =>
      (spokes.get(address) ?? []).reduce((sum, reserve) => sum + reserve.suppliedUSD, 0);
    const largest = addresses
      .slice()
      .sort((a, b) => supplied(b) - supplied(a) || a.localeCompare(b))[0];

    entries.set(hubId, named[0] ?? largest);
  }
  return entries;
};

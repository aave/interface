import { useQueries, useQuery } from '@tanstack/react-query';
import { gql, request } from 'graphql-request';
import { useMemo } from 'react';

/**
 * The Aave V4 API. The migration queries live on the V3 API and only describe a target by its
 * spoke, so everything else a hub card shows is read from here.
 */
const V4_API_URL = process.env.NEXT_PUBLIC_AAVE_V4_API_URL || 'https://api.aave.com/v4/graphql';

const RESERVES_QUERY = gql`
  query V4Reserves($request: ReservesRequest!) {
    reserves(request: $request) {
      id
      onChainId
      spoke {
        address
        name
      }
      canSupply
      canBorrow
      canUseAsCollateral
      settings {
        collateral
        borrowable
        collateralFactor {
          value
        }
      }
      summary {
        supplied {
          exchange {
            value
          }
        }
        supplyApy {
          value
        }
        trailingSupplyApy(window: LAST_WEEK, includeRewards: true) {
          value
        }
        underlyingApy {
          value
        }
        rewards {
          __typename
          ... on MerklSupplyReward {
            id
            startDate
            endDate
            extraApy {
              value
            }
            payoutToken {
              address
              info {
                symbol
                name
              }
            }
          }
          ... on SupplyPointsReward {
            id
            startDate
            endDate
            name
            multiplier
            program {
              iconUrl
            }
          }
        }
      }
      asset {
        id
        underlying {
          address
          info {
            symbol
            name
          }
        }
        summary {
          supplied {
            exchange {
              value
            }
          }
        }
        hub {
          id
          name
          externalCurator {
            name
            icon
          }
        }
      }
    }
  }
`;

const SUPPLY_APY_HISTORY_QUERY = gql`
  query V4SupplyApyHistory($request: SupplyApyHistoryRequest!) {
    supplyApyHistory(request: $request) {
      date
      avgRate {
        value
      }
    }
  }
`;

interface Value {
  value: string;
}

/** The details are only asked for on the supply side, the one an earn position is paid on. */
interface RewardResponse {
  __typename: string;
  id?: string;
  startDate?: string;
  endDate?: string | null;
  extraApy?: Value;
  payoutToken?: { address: string; info: { symbol: string; name: string } };
  name?: string | null;
  multiplier?: number | string;
  program?: { iconUrl: string | null } | null;
}

const SUPPLY_REWARDS = ['MerklSupplyReward', 'SupplyPointsReward'];

/** A campaign that pays suppliers and is running now, which is what Aave Pro marks a reserve for. */
const isActiveSupplyReward = ({ __typename, startDate, endDate }: RewardResponse, now: number) =>
  SUPPLY_REWARDS.includes(__typename) &&
  (!startDate || Date.parse(startDate) <= now) &&
  (!endDate || Date.parse(endDate) >= now);

/** A campaign paying the suppliers of a reserve right now. */
export interface V4SupplyReward {
  id: string;
  /** What the campaign pays in, when it pays a rate. A points campaign has none. */
  token?: V4Asset;
  /** The campaign's own name, for one that pays points. */
  name: string;
  /** A points campaign's own image. */
  iconUrl?: string;
  /** What it adds to the supply APY; 0.05 is 5%. Missing for a points campaign. */
  apy?: number;
  /** Missing for a campaign with no end. */
  endDate?: Date;
}

const toSupplyReward = (reward: RewardResponse, index: number): V4SupplyReward => {
  const token = reward.payoutToken && {
    symbol: reward.payoutToken.info.symbol,
    name: reward.payoutToken.info.name,
    address: reward.payoutToken.address,
  };
  const points = `${Number(reward.multiplier ?? 0).toFixed(0)}X ${
    reward.name || 'Points campaign'
  }`;

  return {
    id: reward.id ?? String(index),
    token,
    name: token ? token.symbol : points,
    iconUrl: reward.program?.iconUrl ?? undefined,
    apy: reward.extraApy ? Number(reward.extraApy.value) : undefined,
    endDate: reward.endDate ? new Date(reward.endDate) : undefined,
  };
};

type ReserveResponse = ReservesResponse['reserves'][number];

interface ReservesResponse {
  reserves: Array<{
    id: string;
    onChainId: string;
    spoke: { address: string; name: string };
    canSupply: boolean;
    canBorrow: boolean;
    canUseAsCollateral: boolean;
    settings: { collateral: boolean; borrowable: boolean; collateralFactor: Value };
    summary: {
      supplied: { exchange: Value };
      supplyApy: Value;
      trailingSupplyApy: Value;
      // Left out for an asset whose own yield is not known.
      underlyingApy: Value | null;
      rewards: RewardResponse[];
    };
    asset: {
      id: string;
      underlying: { address: string; info: { symbol: string; name: string } };
      // The API leaves the value out for a token it has no price for yet.
      summary: { supplied: { exchange: Value | null } };
      hub: {
        id: string;
        name: string;
        externalCurator: { name: string; icon: string } | null;
      };
    };
  }>;
}

interface SupplyApyHistoryResponse {
  supplyApyHistory: Array<{ date: string; avgRate: Value }>;
}

export interface V4Asset {
  symbol: string;
  name: string;
  address: string;
}

export interface V4ExposureAsset extends V4Asset {
  /** This asset's part of the collateral behind the reserve's loans, 0 to 1. */
  share: number;
  /** What it is worth. Zero for collateral that is accepted but backs nothing yet. */
  usd: number;
  /**
   * The lowest and highest collateral factor the markets lending the asset give this collateral,
   * 0 to 1. Missing when none of them takes it as collateral now.
   */
  collateralFactorRange?: { lowest: number; highest: number };
}

export interface V4SupplyReserve {
  /** The V4 API's reserve id, as `useV4SupplyApyHistory` takes it. */
  id: string;
  /** The reserve's number on its spoke. */
  onChainId: number;
  /** The underlying token's address. */
  token: string;
  symbol: string;
  spokeAddress: string;
  spokeName: string;
  hubId: string;
  hubName: string;
  /** Missing when the hub is not run by an external curator. */
  curator?: { name: string; icon: string };
  canSupply: boolean;
  canUseAsCollateral: boolean;
  /** 0 to 1. */
  collateralFactor: number;
  /** 0.05 is 5%. */
  supplyApy: number;
  /** Average supply APY over the last 7 days, with the rewards paid to suppliers, as Aave Pro shows it. */
  supplyApyAverage: number;
  /** What the asset earns by itself, outside the pool rate. Zero when it earns none or it is not known. */
  underlyingApy: number;
  /** The campaigns paying suppliers of this reserve right now. */
  rewards: V4SupplyReward[];
  /** Supplied to this reserve alone. */
  suppliedUSD: number;
  /** The collateral behind what the hub lends of this asset, the largest first. */
  exposure: V4ExposureAsset[];
  /** The assets that can be borrowed on the reserve's spoke. */
  borrowable: V4Asset[];
}

/** One collateral asset behind a hub asset's loans, as the V4 API reports it. */
interface BackingAsset extends V4Asset {
  /** The collateral's own hub asset id. */
  id: string;
  usd: number;
}

/**
 * The collateral behind each hub asset's loans, as Aave Pro shows it, by the hub asset's id.
 * `backing` is what the V4 API measured: the collateral of the positions that borrow the asset.
 * Collateral that the markets lending the asset accept, but that backs nothing yet, is listed at
 * zero, so an asset nobody borrows still says what it would be exposed to.
 */
const toAssetExposures = (
  reserves: ReserveResponse[],
  backing: Map<string, BackingAsset[]> | undefined
) => {
  const reservesByAsset = new Map<string, ReserveResponse[]>();
  const collateralBySpoke = new Map<string, ReserveResponse[]>();
  for (const reserve of reserves) {
    reservesByAsset.set(reserve.asset.id, [
      ...(reservesByAsset.get(reserve.asset.id) ?? []),
      reserve,
    ]);
    if (reserve.settings.collateral) {
      const spoke = reserve.spoke.address.toLowerCase();
      collateralBySpoke.set(spoke, [...(collateralBySpoke.get(spoke) ?? []), reserve]);
    }
  }

  const exposures = new Map<string, V4ExposureAsset[]>();
  for (const [assetId, listings] of reservesByAsset) {
    const measured = backing?.get(assetId) ?? [];
    const counted = new Set(measured.map((asset) => asset.id));
    // Every collateral reserve on a market that lends the asset.
    const collateral = listings
      .filter((reserve) => reserve.settings.borrowable)
      .flatMap((reserve) => collateralBySpoke.get(reserve.spoke.address.toLowerCase()) ?? []);
    const factorsByToken = new Map<string, number[]>();
    for (const { asset, settings } of collateral) {
      const key = asset.underlying.address.toLowerCase();
      const factor = Number(settings.collateralFactor.value);
      if (factor > 0) factorsByToken.set(key, [...(factorsByToken.get(key) ?? []), factor]);
    }
    const accepted = collateral
      .filter((reserve) => !counted.has(reserve.asset.id))
      .map(({ asset }) => ({
        symbol: asset.underlying.info.symbol,
        name: asset.underlying.info.name,
        address: asset.underlying.address,
        usd: 0,
      }));

    // A token can reach the hub through more than one hub asset, and is then listed once.
    const byToken = new Map<string, V4Asset & { usd: number }>();
    for (const asset of [...measured, ...accepted]) {
      const key = asset.address.toLowerCase();
      const held = byToken.get(key);
      byToken.set(key, {
        symbol: asset.symbol,
        name: asset.name,
        address: asset.address,
        usd: (held?.usd ?? 0) + asset.usd,
      });
    }

    const held = Array.from(byToken.values());
    const total = held.reduce((sum, { usd }) => sum + usd, 0);
    exposures.set(
      assetId,
      held
        .sort((a, b) => b.usd - a.usd)
        .map((asset) => {
          const factors = factorsByToken.get(asset.address.toLowerCase());
          return {
            ...asset,
            share: total > 0 ? asset.usd / total : 0,
            collateralFactorRange: factors && {
              lowest: Math.min(...factors),
              highest: Math.max(...factors),
            },
          };
        })
    );
  }
  return exposures;
};

/** What each spoke lends, by the spoke's address. */
const toSpokeBorrowables = (reserves: ReserveResponse[]) => {
  const assetsBySpoke = new Map<string, Map<string, V4Asset>>();
  for (const { spoke, canBorrow, asset } of reserves) {
    if (!canBorrow) continue;
    const key = spoke.address.toLowerCase();
    const assets = assetsBySpoke.get(key) ?? new Map<string, V4Asset>();
    assets.set(asset.underlying.address.toLowerCase(), {
      symbol: asset.underlying.info.symbol,
      name: asset.underlying.info.name,
      address: asset.underlying.address,
    });
    assetsBySpoke.set(key, assets);
  }
  return assetsBySpoke;
};

/** Every reserve, each with its hub's collateral assets and what its spoke lends. */
const toReserves = (
  { reserves }: ReservesResponse,
  backing: Map<string, BackingAsset[]> | undefined
): V4SupplyReserve[] => {
  const exposures = toAssetExposures(reserves, backing);
  const borrowables = toSpokeBorrowables(reserves);
  const now = Date.now();

  return reserves.map(
    ({ id, onChainId, spoke, canSupply, canUseAsCollateral, settings, summary, asset }) => ({
      id,
      onChainId: Number(onChainId),
      token: asset.underlying.address,
      symbol: asset.underlying.info.symbol,
      spokeAddress: spoke.address,
      spokeName: spoke.name,
      hubId: asset.hub.id,
      hubName: asset.hub.name,
      curator: asset.hub.externalCurator ?? undefined,
      canSupply,
      canUseAsCollateral,
      collateralFactor: Number(settings.collateralFactor.value),
      supplyApy: Number(summary.supplyApy.value),
      supplyApyAverage: Number(summary.trailingSupplyApy.value),
      underlyingApy: Number(summary.underlyingApy?.value ?? 0),
      rewards: summary.rewards
        .filter((reward) => isActiveSupplyReward(reward, now))
        .map(toSupplyReward),
      suppliedUSD: Number(summary.supplied.exchange.value),
      exposure: exposures.get(asset.id) ?? [],
      borrowable: Array.from(borrowables.get(spoke.address.toLowerCase())?.values() ?? []),
    })
  );
};

const EXPOSURES_QUERY = gql`
  query V4CollateralExposures($request: HubAssetsRequest!) {
    hubAssets(request: $request) {
      id
      collateralExposure {
        byAsset {
          asset {
            id
            underlying {
              address
              info {
                symbol
                name
              }
            }
          }
          value(currency: USD) {
            value
          }
        }
      }
    }
  }
`;

interface ExposuresResponse {
  hubAssets: Array<{
    id: string;
    collateralExposure: {
      byAsset: Array<{
        asset: {
          id: string;
          underlying: { address: string; info: { symbol: string; name: string } };
        };
        value: Value;
      }>;
    };
  }>;
}

const toBacking = ({ hubAssets }: ExposuresResponse) =>
  new Map<string, BackingAsset[]>(
    hubAssets.map(({ id, collateralExposure }) => [
      id,
      collateralExposure.byAsset.map(({ asset, value }) => ({
        id: asset.id,
        symbol: asset.underlying.info.symbol,
        name: asset.underlying.info.name,
        address: asset.underlying.address,
        usd: Number(value.value),
      })),
    ])
  );

/**
 * Every V4 reserve on `chainId`, fetched once for all tokens. The collateral behind each is asked
 * for alongside; if that fails the reserves still come, with the collateral they accept at zero.
 */
const reservesQuery = (chainId: number | undefined) => ({
  queryKey: ['v4', 'reserves', chainId],
  queryFn: ({ signal }: { signal: AbortSignal }) =>
    request<ReservesResponse>({
      url: V4_API_URL,
      document: RESERVES_QUERY,
      variables: { request: { query: { chainIds: [chainId] }, filter: 'ALL' } },
      signal,
    }),
  enabled: chainId !== undefined,
  staleTime: 60_000,
});

/**
 * The V4 reserves of several chains at once, by chain, without the collateral behind them. A chain
 * is missing while it loads, and stays so when the V4 API has nothing for it.
 */
export const useV4ReservesByChain = (chainIds: number[]) =>
  useQueries({
    queries: chainIds.map(reservesQuery),
    combine: (results) =>
      new Map(
        results.flatMap(({ data }, index) =>
          data ? [[chainIds[index], toReserves(data, undefined)] as const] : []
        )
      ),
  });

export const useV4Reserves = (chainId: number | undefined) => {
  const reserves = useQuery(reservesQuery(chainId));
  const backing = useQuery({
    queryKey: ['v4', 'collateralExposures', chainId],
    queryFn: ({ signal }) =>
      request<ExposuresResponse>({
        url: V4_API_URL,
        document: EXPOSURES_QUERY,
        variables: { request: { query: { chainIds: [chainId] } } },
        signal,
      }),
    enabled: chainId !== undefined,
    staleTime: 60_000,
    select: toBacking,
  });

  const data = useMemo(
    () => (reserves.data ? toReserves(reserves.data, backing.data) : undefined),
    [reserves.data, backing.data]
  );

  return {
    data: backing.isLoading ? undefined : data,
    isLoading: reserves.isLoading || backing.isLoading,
    isError: reserves.isError,
  };
};

const sameAddress = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * The V4 reserves on `chainId` that take `token` as a supply. Join them to a migration target on
 * the spoke address with `findV4Reserve`.
 */
export const useV4SupplyReserves = (chainId: number | undefined, token: string | undefined) => {
  const query = useV4Reserves(chainId);

  const data = useMemo(
    () =>
      token
        ? query.data?.filter((reserve) => reserve.canSupply && sameAddress(reserve.token, token))
        : undefined,
    [query.data, token]
  );

  return { data, isLoading: query.isLoading || (!token && !query.isError) };
};

/**
 * The reserve a migration to `spokeAddress` lands in. A spoke can list an asset through more than
 * one hub; the migration API then takes the reserve with the lowest on-chain id, and so do we.
 */
export const findV4Reserve = (
  reserves: V4SupplyReserve[] | undefined,
  spokeAddress: string,
  /** Needed when `reserves` holds more than one token's. */
  token?: string
) =>
  reserves
    ?.filter(
      (reserve) =>
        sameAddress(reserve.spokeAddress, spokeAddress) &&
        (!token || sameAddress(reserve.token, token))
    )
    .reduce<V4SupplyReserve | undefined>(
      (lowest, reserve) => (lowest && lowest.onChainId <= reserve.onChainId ? lowest : reserve),
      undefined
    );

export interface V4ApySample {
  date: Date;
  /** 0.05 is 5%. */
  value: number;
}

const toApySamples = ({ supplyApyHistory }: SupplyApyHistoryResponse): V4ApySample[] =>
  supplyApyHistory.map(({ date, avgRate }) => ({
    date: new Date(date),
    value: Number(avgRate.value),
  }));

/** A reserve's supply APY over the last 7 days, rewards included, oldest first. */
export const useV4SupplyApyHistory = (reserveId: string | undefined) =>
  useQuery({
    queryKey: ['v4', 'supplyApyHistory', reserveId],
    queryFn: ({ signal }) =>
      request<SupplyApyHistoryResponse>({
        url: V4_API_URL,
        document: SUPPLY_APY_HISTORY_QUERY,
        variables: { request: { reserve: reserveId, window: 'LAST_WEEK', includeRewards: true } },
        signal,
      }),
    enabled: !!reserveId,
    staleTime: 5 * 60_000,
    select: toApySamples,
  });

const USER_SUPPLIES_QUERY = gql`
  query V4UserSupplies($request: UserSuppliesRequest!) {
    userSupplies(request: $request) {
      reserve {
        id
      }
      isCollateral
    }
  }
`;

interface UserSuppliesResponse {
  userSupplies: Array<{ reserve: { id: string }; isCollateral: boolean }>;
}

export interface V4UserSupply {
  /** The V4 API's reserve id, as `V4SupplyReserve.id`. */
  reserveId: string;
  /** Whether the wallet has switched the reserve on as collateral, for everything it holds there. */
  isCollateral: boolean;
}

const toUserSupplies = ({ userSupplies }: UserSuppliesResponse): V4UserSupply[] =>
  userSupplies.map(({ reserve, isCollateral }) => ({ reserveId: reserve.id, isCollateral }));

/** The V4 API names a spoke by its chain and address, base64-encoded. */
const toSpokeId = (chainId: number, spokeAddress: string) => btoa(`${chainId}::${spokeAddress}`);

/** What `user` already supplies on one V4 spoke. Empty for a wallet with no position there. */
export const useV4UserSupplies = (
  chainId: number | undefined,
  spokeAddress: string | undefined,
  user: string | undefined
) =>
  useQuery({
    queryKey: ['v4', 'userSupplies', chainId, spokeAddress?.toLowerCase(), user?.toLowerCase()],
    queryFn: ({ signal }) =>
      request<UserSuppliesResponse>({
        url: V4_API_URL,
        document: USER_SUPPLIES_QUERY,
        variables: {
          request: {
            query: { userSpoke: { spoke: toSpokeId(chainId ?? 0, spokeAddress ?? ''), user } },
          },
        },
        signal,
      }),
    enabled: chainId !== undefined && !!spokeAddress && !!user,
    staleTime: 60_000,
    select: toUserSupplies,
  });

const USER_POSITIONS_QUERY = gql`
  query V4UserPositions($request: UserPositionsRequest!) {
    userPositions(request: $request) {
      spoke {
        address
      }
      healthFactor {
        current
      }
      netBalance {
        current {
          value
        }
      }
    }
  }
`;

interface UserPositionsResponse {
  userPositions: Array<{
    spoke: { address: string };
    healthFactor: { current: string | null };
    netBalance: { current: Value };
  }>;
}

export interface V4UserPosition {
  spokeAddress: string;
  /** Missing while the position owes nothing. */
  healthFactor?: string;
  netBalanceUSD: number;
}

const toUserPositions = ({ userPositions }: UserPositionsResponse): V4UserPosition[] =>
  userPositions.map(({ spoke, healthFactor, netBalance }) => ({
    spokeAddress: spoke.address,
    healthFactor: healthFactor.current ?? undefined,
    netBalanceUSD: Number(netBalance.current.value),
  }));

/** The positions `user` holds on the V4 spokes of `chainId`, one per spoke. */
export const useV4UserPositions = (chainId: number | undefined, user: string | undefined) =>
  useQuery({
    queryKey: ['v4', 'userPositions', chainId, user?.toLowerCase()],
    queryFn: ({ signal }) =>
      request<UserPositionsResponse>({
        url: V4_API_URL,
        document: USER_POSITIONS_QUERY,
        variables: { request: { user, filter: { chainIds: [chainId] } } },
        signal,
      }),
    enabled: chainId !== undefined && !!user,
    staleTime: 60_000,
    select: toUserPositions,
  });

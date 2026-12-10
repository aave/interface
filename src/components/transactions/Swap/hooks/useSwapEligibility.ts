import type { ReserveUserState } from '@aave/graphql';
import { useCallback, useMemo } from 'react';
import { useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';
import {
  isBlockedByZeroLTV,
  useZeroLTVBlockingWithdraw,
} from 'src/hooks/useZeroLTVBlockingWithdraw';
import { useRootStore } from 'src/store/root';

import { isSwapSupportedByCowProtocol } from '../helpers/shared/provider.helpers';
import { SwappableToken, SwapType, TokenType } from '../types';

type SwapFlagField =
  | 'canSwapSupplyFrom'
  | 'canSwapSupplyTo'
  | 'canSwapWithdrawFrom'
  | 'canSwapBorrowFrom'
  | 'canSwapBorrowTo'
  | 'canRepayWithSupply'
  | 'canRepayWithThisSupply'
  | 'canLeverage'
  | 'canLeverageWith';

type SwapFlags = Pick<ReserveUserState, SwapFlagField>;

type SwapSide = { flag: SwapFlagField; isSupply: boolean };

// The modal's first list, then its second. Leverage lists the collateral bought before the debt
// drawn, the reverse of the order's own sides. A withdraw swap buys any wallet token.
const SIDES: Partial<Record<SwapType, { source: SwapSide; destination?: SwapSide }>> = {
  [SwapType.CollateralSwap]: {
    source: { flag: 'canSwapSupplyFrom', isSupply: true },
    destination: { flag: 'canSwapSupplyTo', isSupply: true },
  },
  [SwapType.DebtSwap]: {
    source: { flag: 'canSwapBorrowFrom', isSupply: false },
    destination: { flag: 'canSwapBorrowTo', isSupply: false },
  },
  [SwapType.RepayWithCollateral]: {
    source: { flag: 'canRepayWithSupply', isSupply: false },
    destination: { flag: 'canRepayWithThisSupply', isSupply: true },
  },
  [SwapType.Leverage]: {
    source: { flag: 'canLeverageWith', isSupply: true },
    destination: { flag: 'canLeverage', isSupply: false },
  },
  [SwapType.WithdrawAndSwap]: {
    source: { flag: 'canSwapWithdrawFrom', isSupply: true },
  },
};

/**
 * The backend's answer to whether a reserve can be each side of a swap, for the open account. A
 * flag is false only when no amount can pass, so a missing one keeps the reserve. Pairs that run
 * on ParaSwap never reach the backend and keep their reserves too.
 */
export enum SwapClosedReason {
  /** The reserve's own flag is off: curation, frozen, paused or no flash loan. */
  AssetOff = 'assetOff',
  /** Zero-LTV collateral blocks removing any other collateral while the account has debt. */
  ZeroLtvHold = 'zeroLtvHold',
  NoBorrowingPower = 'noBorrowingPower',
  /** Leverage borrows more, which the pool checks against LTV, not the health factor. */
  NoLeverageRoom = 'noLeverageRoom',
  NothingToSwap = 'nothingToSwap',
}

export const useSwapEligibility = (swapType: SwapType) => {
  const { supplyReserves, borrowReserves, reserves, userReserves, user } = useAppDataContext();
  const zeroLtvBlocking = useZeroLTVBlockingWithdraw();
  const chainId = useRootStore((store) => store.currentMarketData.chainId);
  const pool = useRootStore((store) => store.currentMarketData.addresses.LENDING_POOL);
  const sides = SIDES[swapType];

  const flagsByUnderlying = useMemo(() => {
    const flags = new Map<string, { account: SwapFlags; reserve: SwapFlags }>();
    for (const reserve of [...supplyReserves, ...borrowReserves]) {
      flags.set(reserve.underlyingToken.address.toLowerCase(), {
        account: reserve.userState ?? reserve,
        reserve,
      });
    }
    return flags;
  }, [supplyReserves, borrowReserves]);

  const allowed = useCallback(
    (side: SwapSide | undefined, underlying: string, scope: 'account' | 'reserve' = 'account') =>
      !side || flagsByUnderlying.get(underlying.toLowerCase())?.[scope][side.flag] !== false,
    [flagsByUnderlying]
  );

  const viaBackend = useCallback(
    (from: string, to: string) => isSwapSupportedByCowProtocol(chainId, pool, from, to, swapType),
    [chainId, pool, swapType]
  );

  const sources = (tokens: SwappableToken[]) =>
    tokens.filter(
      (token) =>
        !viaBackend(token.addressToSwap, '') || allowed(sides?.source, token.underlyingAddress)
    );

  // Stable across renders so the swap inputs can refilter when the source changes.
  const destinations = useCallback(
    (tokens: SwappableToken[], source: SwappableToken | undefined) =>
      tokens.filter((token) => {
        if (!viaBackend(source?.addressToSwap ?? '', token.addressToSwap)) return true;
        // The backend's withdraw swap buys an ERC-20, never the native token.
        if (swapType === SwapType.WithdrawAndSwap && token.tokenType === TokenType.NATIVE) {
          return false;
        }
        return allowed(sides?.destination, token.underlyingAddress);
      }),
    [viaBackend, allowed, swapType, sides]
  );

  /** Why the swap opened from this position can't start, or undefined when it can. */
  const closedReason = (underlyingAsset: string): SwapClosedReason | undefined => {
    if (!sides) return undefined;
    const key = underlyingAsset.toLowerCase();
    const source = reserves.find((reserve) => reserve.underlyingAsset.toLowerCase() === key);
    if (!source) return undefined;

    const addressToSwap = (reserve: typeof source, side: SwapSide) =>
      side.isSupply ? reserve.aTokenAddress : reserve.underlyingAsset;
    const sourceAddress = addressToSwap(source, sides.source);
    if (!viaBackend(sourceAddress, '')) {
      // Leverage has no ParaSwap route to fall back on.
      return swapType === SwapType.Leverage ? SwapClosedReason.NothingToSwap : undefined;
    }
    if (!allowed(sides.source, key, 'reserve')) return SwapClosedReason.AssetOff;
    if (!allowed(sides.source, key)) {
      const userReserve = userReserves.find(
        (userReserve) => userReserve.underlyingAsset.toLowerCase() === key
      );
      return sides.source.isSupply &&
        userReserve &&
        isBlockedByZeroLTV(zeroLtvBlocking, userReserve)
        ? SwapClosedReason.ZeroLtvHold
        : SwapClosedReason.NothingToSwap;
    }
    if (swapType === SwapType.Leverage && user && Number(user.availableBorrowsUSD) === 0) {
      return SwapClosedReason.NoLeverageRoom;
    }

    const destinationSide = sides.destination;
    if (!destinationSide) return undefined;
    // Repaying with collateral withdraws a supply the account already holds.
    const held =
      swapType === SwapType.RepayWithCollateral
        ? new Set(
            userReserves
              .filter((userReserve) => userReserve.scaledATokenBalance !== '0')
              .map((userReserve) => userReserve.underlyingAsset.toLowerCase())
          )
        : undefined;
    const hasDestination = reserves.some((reserve) => {
      const underlying = reserve.underlyingAsset.toLowerCase();
      if (underlying === key) return false;
      if (held && !held.has(underlying)) return false;
      return (
        allowed(destinationSide, underlying) ||
        !viaBackend(sourceAddress, addressToSwap(reserve, destinationSide))
      );
    });
    if (hasDestination) return undefined;
    return swapType === SwapType.DebtSwap && user && Number(user.availableBorrowsUSD) === 0
      ? SwapClosedReason.NoBorrowingPower
      : SwapClosedReason.NothingToSwap;
  };

  /** Whether the swap opened from this position has a source and at least one destination. */
  const canOpen = (underlyingAsset: string) => closedReason(underlyingAsset) === undefined;

  return { sources, destinations, canOpen, closedReason };
};

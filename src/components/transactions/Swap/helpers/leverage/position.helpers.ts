import { valueToBigNumber } from '@aave/math-utils';
import { ExtendedFormattedUser } from 'src/hooks/app-data-provider/useAppDataProvider';
import { calculateUserYield } from 'src/hooks/pool/useUserYield';

type AddedLeg = { underlyingAsset: string; amountUSD: string };

type LeveragedUser = Pick<ExtendedFormattedUser, 'totalCollateralUSD' | 'totalBorrowsUSD'> & {
  userReservesData: Pick<
    ExtendedFormattedUser['userReservesData'][number],
    'underlyingAsset' | 'underlyingBalance' | 'usageAsCollateralEnabledOnUser' | 'variableBorrows'
  >[];
};

const isOnly = (held: { underlyingAsset: string }[], added: AddedLeg) =>
  held.every(
    ({ underlyingAsset }) => underlyingAsset.toLowerCase() === added.underlyingAsset.toLowerCase()
  );

/** The whole position once a leverage has supplied its collateral and drawn its debt. */
export const getTotalsAfterLeverage = (
  user: LeveragedUser,
  collateral: AddedLeg,
  debt: AddedLeg
) => ({
  collateralUSD: valueToBigNumber(user.totalCollateralUSD).plus(collateral.amountUSD).toString(),
  debtUSD: valueToBigNumber(user.totalBorrowsUSD).plus(debt.amountUSD).toString(),
  /** One collateral and one debt, so each total is also a single token's balance. */
  isSinglePair:
    isOnly(
      user.userReservesData.filter(
        (reserve) =>
          reserve.usageAsCollateralEnabledOnUser &&
          valueToBigNumber(reserve.underlyingBalance).gt(0)
      ),
      collateral
    ) &&
    isOnly(
      user.userReservesData.filter((reserve) => valueToBigNumber(reserve.variableBorrows).gt(0)),
      debt
    ),
});

type YieldParams = Parameters<typeof calculateUserYield>;

/**
 * The dashboard's net APY for the whole position once a leverage is added, at today's rates.
 * Undefined when no equity is left to earn on.
 */
export const getNetApyAfterLeverage = ({
  reserves,
  user,
  collateral,
  debt,
  meritIncentives,
  market,
}: {
  reserves: YieldParams[0];
  user: YieldParams[1];
  collateral: AddedLeg;
  debt: AddedLeg;
  meritIncentives: YieldParams[2];
  market: string;
}) => {
  const added = (leg: AddedLeg, underlyingAsset: string) =>
    leg.underlyingAsset.toLowerCase() === underlyingAsset.toLowerCase() ? leg.amountUSD : '0';
  const netWorthUSD = valueToBigNumber(user.netWorthUSD)
    .plus(collateral.amountUSD)
    .minus(debt.amountUSD);
  if (netWorthUSD.lte(0)) return undefined;

  return calculateUserYield(
    reserves,
    {
      totalLiquidityUSD: valueToBigNumber(user.totalLiquidityUSD)
        .plus(collateral.amountUSD)
        .toString(),
      totalBorrowsUSD: valueToBigNumber(user.totalBorrowsUSD).plus(debt.amountUSD).toString(),
      netWorthUSD: netWorthUSD.toString(),
      userReservesData: user.userReservesData.map((userReserve) => ({
        reserve: userReserve.reserve,
        underlyingBalanceUSD: valueToBigNumber(userReserve.underlyingBalanceUSD)
          .plus(added(collateral, userReserve.reserve.underlyingAsset))
          .toString(),
        variableBorrowsUSD: valueToBigNumber(userReserve.variableBorrowsUSD)
          .plus(added(debt, userReserve.reserve.underlyingAsset))
          .toString(),
      })),
    },
    meritIncentives,
    market
  ).netAPY;
};

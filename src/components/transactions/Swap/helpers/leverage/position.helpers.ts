import { valueToBigNumber } from '@aave/math-utils';
import { ExtendedFormattedUser } from 'src/hooks/app-data-provider/useAppDataProvider';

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

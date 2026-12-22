import {
  ComputedReserveData,
  ExtendedFormattedUser,
} from 'src/hooks/app-data-provider/useAppDataProvider';

/** Whether the user can switch their supply of this reserve on as collateral. */
export const canBeEnabledAsCollateral = (
  reserve: ComputedReserveData,
  user: ExtendedFormattedUser | undefined,
  debtCeilingIsMaxed: boolean
) => {
  if (!user || debtCeilingIsMaxed) return false;

  // Check if asset has non-zero liquidation threshold (base or in user's e-mode)
  const userEMode = reserve.eModes?.find((e) => e.id === user.userEmodeCategoryId);
  const hasLiquidationThreshold =
    reserve.reserveLiquidationThreshold !== '0' ||
    !!(user.isInEmode && userEMode?.collateralEnabled);

  return (
    hasLiquidationThreshold &&
    ((!reserve.isIsolated && !user.isInIsolationMode) ||
      user.isolatedReserve?.underlyingAsset === reserve.underlyingAsset ||
      (reserve.isIsolated && user.totalCollateralMarketReferenceCurrency === '0'))
  );
};

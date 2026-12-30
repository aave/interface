import { EmodeDataHumanized } from '@aave/contract-helpers';
import type { Market, Reserve } from '@aave/graphql';
import { normalize, valueToBigNumber } from '@aave/math-utils';
import { BigNumber } from 'bignumber.js';
import type { FormattedReservesAndIncentives } from 'src/hooks/pool/usePoolFormattedReserves';

// Raw on-chain state the backend does not expose. Nothing reads these from backend reserves.
export type ReserveFieldWithoutBackendSource =
  | 'originalId'
  | 'liquidityIndex'
  | 'variableBorrowIndex'
  | 'liquidityRate'
  | 'variableBorrowRate'
  | 'lastUpdateTimestamp'
  | 'totalScaledVariableDebt'
  | 'accruedToTreasury'
  | 'isSiloedBorrowing'
  | 'virtualUnderlyingBalance'
  | 'deficit'
  | 'supplyAPR'
  | 'variableBorrowAPR'
  // Only set for borrowable reserves; the reserve page reads them from the SDK reserve.
  | 'reserveFactor'
  | 'variableRateSlope1'
  | 'variableRateSlope2'
  | 'baseVariableBorrowRate'
  | 'optimalUsageRatio';

export type SdkLegacyReserve = Omit<
  FormattedReservesAndIncentives,
  ReserveFieldWithoutBackendSource | 'iconSymbol' | 'isWrappedBaseAsset'
>;

// v3 markets price in USD with 8 decimals.
export const SDK_MARKET_REFERENCE_CURRENCY_DECIMALS = 8;
export const SDK_MARKET_REFERENCE_PRICE_IN_USD = '100000000';

const LTV_PRECISION = 4;
const UINT255 = new BigNumber(2).pow(255);

const toMarketReference = (usd: string) =>
  valueToBigNumber(usd)
    .shiftedBy(SDK_MARKET_REFERENCE_CURRENCY_DECIMALS)
    .integerValue(BigNumber.ROUND_DOWN)
    .toFixed();

const num = (value: string) => valueToBigNumber(value).toFixed();

const usd = (amount: BigNumber | string, price: string) =>
  valueToBigNumber(amount).multipliedBy(price).toFixed();

const formatEModeCategory = (eMode: EmodeDataHumanized['eMode']) => ({
  ...eMode,
  formattedLtv: normalize(eMode.ltv, LTV_PRECISION),
  formattedLiquidationThreshold: normalize(eMode.liquidationThreshold, LTV_PRECISION),
  formattedLiquidationBonus: normalize(
    valueToBigNumber(eMode.liquidationBonus).minus(10 ** LTV_PRECISION),
    LTV_PRECISION
  ),
});

const reserveEModes = (reserve: Reserve, rpcEModes: EmodeDataHumanized[]) =>
  (reserve.eModeInfo ?? [])
    .filter((info) => info.canBeCollateral || info.canBeBorrowed)
    .flatMap((info) => {
      const category = rpcEModes.find((eMode) => eMode.id === info.categoryId);
      if (!category) return [];
      return [
        {
          id: info.categoryId,
          collateralEnabled: info.canBeCollateral,
          borrowingEnabled: info.canBeBorrowed,
          ltvzeroEnabled: info.hasLtvZero,
          eMode: formatEModeCategory(category.eMode),
        },
      ];
    });

const reserveIncentives = (reserve: Reserve) => {
  const aIncentivesData = [];
  const vIncentivesData = [];
  for (const incentive of reserve.incentives) {
    if (incentive.__typename === 'AaveSupplyIncentive') {
      aIncentivesData.push({
        incentiveAPR: incentive.extraSupplyApr.value,
        rewardTokenAddress: incentive.rewardTokenAddress,
        rewardTokenSymbol: incentive.rewardTokenSymbol,
      });
    } else if (incentive.__typename === 'AaveBorrowIncentive') {
      vIncentivesData.push({
        incentiveAPR: incentive.borrowAprDiscount.value,
        rewardTokenAddress: incentive.rewardTokenAddress,
        rewardTokenSymbol: incentive.rewardTokenSymbol,
      });
    }
  }
  return { aIncentivesData, vIncentivesData };
};

export const sdkLegacyReserve = (
  reserve: Reserve,
  chainId: number,
  poolAddressesProvider: string,
  rpcEModes: EmodeDataHumanized[]
): SdkLegacyReserve => {
  const { underlyingToken, supplyInfo, borrowInfo, isolationModeConfig } = reserve;
  const decimals = underlyingToken.decimals;
  const underlyingAsset = underlyingToken.address.toLowerCase();
  const price = reserve.usdExchangeRate;

  const totalDebt = valueToBigNumber(borrowInfo?.total.amount.value ?? '0');
  // A reserve that can't be borrowed has no borrow info; all of its supply is unborrowed.
  const unborrowedRaw = valueToBigNumber(
    borrowInfo?.availableLiquidity.amount.raw ?? supplyInfo.total.raw
  );
  const unborrowed = unborrowedRaw.shiftedBy(-decimals);
  const totalLiquidity = totalDebt.plus(unborrowed);
  const borrowCap = num(borrowInfo?.borrowCap.amount.value ?? '0');
  const supplyCap = num(supplyInfo.supplyCap.amount.value);

  // What can still be borrowed is bounded by the borrow cap, which is exclusive.
  const borrowableRaw =
    borrowCap === '0'
      ? unborrowedRaw
      : BigNumber.min(
          unborrowedRaw,
          valueToBigNumber(borrowCap)
            .shiftedBy(decimals)
            .minus(totalDebt.shiftedBy(decimals).plus(1))
        );
  const usageRatio = totalLiquidity.eq(0) ? '0' : totalDebt.dividedBy(totalLiquidity).toFixed();

  // The legacy field holds the on-chain value, 10000 + bonus, which is 0 on reserves never
  // made collateral. Backends report that case as 0 or as 0 - 10000 wrapped to uint256.
  const bonusRaw = valueToBigNumber(supplyInfo.liquidationBonus.raw);
  const liquidationBonus =
    supplyInfo.liquidationThreshold.raw === '0' && (bonusRaw.isZero() || bonusRaw.gte(UINT255))
      ? '0'
      : bonusRaw.plus(10 ** LTV_PRECISION).toFixed();

  const debtCeilingDecimals = isolationModeConfig?.debtCeilingDecimals ?? 2;
  // The pool stores the ceiling and isolated debt in USD with debtCeilingDecimals.
  const fromCeilingUsd = (usd: string | undefined) =>
    usd ? valueToBigNumber(usd).shiftedBy(debtCeilingDecimals).integerValue().toFixed() : '0';
  const debtCeiling = fromCeilingUsd(isolationModeConfig?.debtCeiling.usd);
  const isolationModeTotalDebt = fromCeilingUsd(isolationModeConfig?.totalBorrows.usd);
  const isIsolated = debtCeiling !== '0';
  const toCeilingUsd = (raw: BigNumber | string) =>
    valueToBigNumber(raw).shiftedBy(-debtCeilingDecimals).toFixed();

  return {
    id: `${chainId}-${underlyingAsset}-${poolAddressesProvider}`.toLowerCase(),
    underlyingAsset,
    name: underlyingToken.name,
    symbol: underlyingToken.symbol,
    decimals,
    baseLTVasCollateral: supplyInfo.maxLTV.raw,
    formattedBaseLTVasCollateral: num(supplyInfo.maxLTV.value),
    reserveLiquidationThreshold: supplyInfo.liquidationThreshold.raw,
    formattedReserveLiquidationThreshold: num(supplyInfo.liquidationThreshold.value),
    reserveLiquidationBonus: liquidationBonus,
    formattedReserveLiquidationBonus: normalize(
      valueToBigNumber(liquidationBonus).minus(10 ** LTV_PRECISION),
      LTV_PRECISION
    ),
    usageAsCollateralEnabled: supplyInfo.canBeCollateral,
    borrowingEnabled: borrowInfo?.borrowingState === 'ENABLED',
    isActive: true,
    isFrozen: reserve.isFrozen,
    isPaused: reserve.isPaused,
    flashLoanEnabled: reserve.flashLoanEnabled,
    aTokenAddress: reserve.aToken.address,
    variableDebtTokenAddress: reserve.vToken.address,
    interestRateStrategyAddress: reserve.interestRateStrategyAddress,
    priceOracle: reserve.usdOracleAddress,
    supplyAPY: num(supplyInfo.apy.value),
    variableBorrowAPY: num(borrowInfo?.apy.value ?? '0'),
    availableLiquidity: unborrowedRaw.toFixed(),
    // Uncapped, as math-utils returns it; only availableLiquidityUSD applies the borrow cap.
    formattedAvailableLiquidity: unborrowed.toFixed(),
    unborrowedLiquidity: unborrowed.toFixed(),
    totalDebt: totalDebt.toFixed(),
    totalVariableDebt: totalDebt.toFixed(),
    totalLiquidity: totalLiquidity.toFixed(),
    borrowUsageRatio: usageRatio,
    supplyUsageRatio: usageRatio,
    borrowCap,
    supplyCap,
    borrowCapUSD: usd(borrowCap, price),
    supplyCapUSD: usd(supplyCap, price),
    priceInMarketReferenceCurrency: toMarketReference(price),
    formattedPriceInMarketReferenceCurrency: price,
    priceInUSD: price,
    totalLiquidityUSD: usd(totalLiquidity, price),
    availableLiquidityUSD: usd(borrowableRaw.shiftedBy(-decimals), price),
    totalDebtUSD: usd(totalDebt, price),
    totalVariableDebtUSD: usd(totalDebt, price),
    debtCeiling,
    debtCeilingDecimals,
    isolationModeTotalDebt,
    isIsolated,
    debtCeilingUSD: isIsolated ? toCeilingUsd(debtCeiling) : '0',
    isolationModeTotalDebtUSD: isIsolated ? toCeilingUsd(isolationModeTotalDebt) : '0',
    availableDebtCeilingUSD: isIsolated
      ? toCeilingUsd(valueToBigNumber(debtCeiling).minus(isolationModeTotalDebt))
      : '0',
    borrowableInIsolation: isolationModeConfig?.canBeBorrowed ?? false,
    eModes: reserveEModes(reserve, rpcEModes),
    ...reserveIncentives(reserve),
  };
};

export const sdkLegacyReserves = (
  market: Market,
  poolAddressesProvider: string,
  rpcEModes: EmodeDataHumanized[]
): SdkLegacyReserve[] =>
  market.supplyReserves.map((reserve) =>
    sdkLegacyReserve(reserve, market.chain.chainId, poolAddressesProvider, rpcEModes)
  );

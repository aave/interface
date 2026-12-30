import { valueToBigNumber } from '@aave/math-utils';
import { IncentivesButton } from 'src/components/incentives/IncentivesButton';
import { useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useEnhancedUserYield } from 'src/hooks/useEnhancedUserYield';
import { useUserMeritIncentives } from 'src/hooks/useUserMeritIncentives';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';

import { getLeverageCosts } from '../helpers/leverage/costs.helpers';
import {
  getNetApyAfterLeverage,
  getTotalsAfterLeverage,
} from '../helpers/leverage/position.helpers';
import {
  chosenLeverageRates,
  isLeverageHealthFactorLoading,
  isLeverageQuoteLoading,
  ProtocolSwapState,
} from '../types';
import { LeverageOverview } from './LeverageOverview';

/** Collateral over equity; undefined without equity to lever. */
const positionLeverage = (collateralUSD: string, debtUSD: string) => {
  const collateral = valueToBigNumber(collateralUSD);
  const equity = collateral.minus(valueToBigNumber(debtUSD));
  if (collateral.lte(0) || equity.lte(0)) return undefined;
  return collateral.div(equity).toNumber();
};

/** Source is the collateral the order buys and supplies, destination the debt it draws. */
export const LeverageDetails = ({ state }: { state: ProtocolSwapState }) => {
  const { user, reserves } = useAppDataContext();
  const { currentAccount } = useWeb3Context();
  const market = useRootStore((store) => store.currentMarketData.market);
  const { netAPY } = useEnhancedUserYield();
  const { data: meritIncentives } = useUserMeritIncentives(currentAccount);
  const collateral = state.sourceReserve;
  const debt = state.destinationReserve;

  // Read off the quote: the amounts in state follow it a render later, so rows could mix two quotes.
  const rates = chosenLeverageRates(state);
  const boughtAmount = rates?.backendQuote.finalBuy.amount.value ?? '0';
  const soldAmount = rates?.backendQuote.finalSell.amount.value ?? '0';

  // Oracle prices, like the user's totals; the order's own USD values come from the quote.
  const addedCollateral = {
    underlyingAsset: collateral.underlyingAsset,
    amountUSD: valueToBigNumber(boughtAmount)
      .multipliedBy(collateral.reserve.priceInUSD)
      .toString(),
  };
  const addedDebt = {
    underlyingAsset: debt.underlyingAsset,
    amountUSD: valueToBigNumber(soldAmount).multipliedBy(debt.reserve.priceInUSD).toString(),
  };
  const totalsAfter = user && rates && getTotalsAfterLeverage(user, addedCollateral, addedDebt);
  const amountAfter = (held: string, added: string) =>
    totalsAfter?.isSinglePair
      ? valueToBigNumber(held).plus(valueToBigNumber(added)).toString()
      : undefined;

  // The dashboard's own figure, and the same calculation with the leverage added.
  const netApyAfter =
    user &&
    rates &&
    getNetApyAfterLeverage({
      reserves,
      user,
      collateral: addedCollateral,
      debt: addedDebt,
      meritIncentives,
      market,
    });

  const totalCollateralUSD = user?.totalCollateralUSD ?? '0';
  const totalDebtUSD = user?.totalBorrowsUSD ?? '0';
  const leverageBefore = positionLeverage(totalCollateralUSD, totalDebtUSD);
  const leverageAfter =
    rates &&
    positionLeverage(
      valueToBigNumber(totalCollateralUSD).plus(rates.srcSpotUSD).toString(),
      valueToBigNumber(totalDebtUSD).plus(rates.destSpotUSD).toString()
    );

  const incentives = collateral.reserve.aIncentivesData;

  return (
    <LeverageOverview
      loading={isLeverageQuoteLoading(state)}
      healthFactorLoading={isLeverageHealthFactorLoading(state)}
      costs={rates && getLeverageCosts(rates)}
      healthFactor={
        user && {
          current: user.healthFactor,
          after: rates ? state.hfAfterSwap.toString() : null,
        }
      }
      netApy={
        user && Number(user.netWorthUSD) > 0 ? { current: netAPY, after: netApyAfter } : undefined
      }
      leverage={
        leverageBefore === undefined ? undefined : { current: leverageBefore, after: leverageAfter }
      }
      rewards={
        incentives?.some(({ incentiveAPR }) => incentiveAPR !== '0') && (
          <IncentivesButton incentives={incentives} symbol={collateral.reserve.symbol} />
        )
      }
      collateralAfter={
        totalsAfter && {
          usd: totalsAfter.collateralUSD,
          symbol: collateral.reserve.symbol,
          iconSymbol: collateral.reserve.iconSymbol,
          amount: amountAfter(collateral.underlyingBalance, boughtAmount),
        }
      }
      debtAfter={
        totalsAfter && {
          usd: totalsAfter.debtUSD,
          symbol: debt.reserve.symbol,
          iconSymbol: debt.reserve.iconSymbol,
          amount: amountAfter(debt.variableBorrows, soldAmount),
        }
      }
    />
  );
};

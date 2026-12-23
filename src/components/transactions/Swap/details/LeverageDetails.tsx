import { valueToBigNumber } from '@aave/math-utils';
import { ArrowNarrowRightIcon } from '@heroicons/react/outline';
import { Trans } from '@lingui/macro';
import { Box, Skeleton, SvgIcon, Typography } from '@mui/material';
import { FormattedNumber } from 'src/components/primitives/FormattedNumber';
import { Row } from 'src/components/primitives/Row';
import { TokenIcon } from 'src/components/primitives/TokenIcon';
import { useAppDataContext } from 'src/hooks/app-data-provider/useAppDataProvider';
import { useEnhancedUserYield } from 'src/hooks/useEnhancedUserYield';
import { useUserMeritIncentives } from 'src/hooks/useUserMeritIncentives';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';

import {
  DetailsHFLine,
  DetailsIncentivesLine,
  TxModalDetails,
} from '../../FlowCommons/TxModalDetails';
import {
  getNetApyAfterLeverage,
  getTotalsAfterLeverage,
} from '../helpers/leverage/position.helpers';
import { ProtocolSwapParams, ProtocolSwapState } from '../types';
import { CowCostsDetails } from './CowCostsDetails';

/** Collateral over equity; undefined without equity to lever. */
const positionLeverage = (collateralUSD: string, debtUSD: string) => {
  const collateral = valueToBigNumber(collateralUSD);
  const equity = collateral.minus(valueToBigNumber(debtUSD));
  if (collateral.lte(0) || equity.lte(0)) return undefined;
  return collateral.div(equity);
};

const DetailsSkeletonLine = () => (
  <Skeleton variant="rectangular" height={20} width={100} sx={{ borderRadius: '4px' }} />
);

/** Source is the collateral the order buys and supplies, destination the debt it draws. */
export const LeverageDetails = ({
  state,
}: {
  params: ProtocolSwapParams;
  state: ProtocolSwapState;
}) => {
  const { user, reserves } = useAppDataContext();
  const { currentAccount } = useWeb3Context();
  const market = useRootStore((store) => store.currentMarketData.market);
  const { netAPY } = useEnhancedUserYield();
  const { data: meritIncentives } = useUserMeritIncentives(currentAccount);
  const collateral = state.sourceReserve;
  const debt = state.destinationReserve;
  const addedCollateralUSD = state.buyAmountUSD ?? '0';
  const addedDebtUSD = state.sellAmountUSD ?? '0';

  const collateralAfter = valueToBigNumber(collateral.underlyingBalance).plus(
    valueToBigNumber(state.buyAmountFormatted ?? '0')
  );
  const debtAfter = valueToBigNumber(debt.variableBorrows).plus(
    valueToBigNumber(state.sellAmountFormatted ?? '0')
  );

  // Oracle prices, like the user's totals; the order's own USD values come from the quote.
  const addedCollateral = {
    underlyingAsset: collateral.underlyingAsset,
    amountUSD: valueToBigNumber(state.buyAmountFormatted ?? '0')
      .multipliedBy(collateral.reserve.priceInUSD)
      .toString(),
  };
  const addedDebt = {
    underlyingAsset: debt.underlyingAsset,
    amountUSD: valueToBigNumber(state.sellAmountFormatted ?? '0')
      .multipliedBy(debt.reserve.priceInUSD)
      .toString(),
  };
  const totalsAfter = user && getTotalsAfterLeverage(user, addedCollateral, addedDebt);

  // The dashboard's own figure, and the same calculation with the leverage added.
  const netApyBefore = user && Number(user.netWorthUSD) > 0 ? netAPY : undefined;
  const netApyAfter =
    user && valueToBigNumber(addedCollateral.amountUSD).gt(0)
      ? getNetApyAfterLeverage({
          reserves,
          user,
          collateral: addedCollateral,
          debt: addedDebt,
          meritIncentives,
          market,
        })
      : undefined;

  const totalCollateralUSD = user?.totalCollateralUSD ?? '0';
  const totalDebtUSD = user?.totalBorrowsUSD ?? '0';
  const leverageBefore = positionLeverage(totalCollateralUSD, totalDebtUSD);
  const leverageAfter = positionLeverage(
    valueToBigNumber(totalCollateralUSD).plus(addedCollateralUSD).toString(),
    valueToBigNumber(totalDebtUSD).plus(addedDebtUSD).toString()
  );

  const tokenAmount = (symbol: string, iconSymbol: string, amount: string, usd: string) => (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
    >
      {state.ratesLoading ? (
        <DetailsSkeletonLine />
      ) : (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <TokenIcon symbol={iconSymbol} sx={{ mr: 2, ml: 4, fontSize: '16px' }} />
            <FormattedNumber value={amount} variant="h5" compact symbol={symbol} />
          </Box>
          <FormattedNumber
            value={usd}
            variant="helperText"
            compact
            symbol="USD"
            symbolsColor="fg-2"
            color="fg-2"
          />
        </>
      )}
    </Box>
  );

  const totalAfter = (symbol: string, iconSymbol: string, amount: string, usd: string) =>
    totalsAfter?.isSinglePair ? (
      tokenAmount(symbol, iconSymbol, amount, usd)
    ) : state.ratesLoading ? (
      <DetailsSkeletonLine />
    ) : (
      <FormattedNumber value={usd} variant="h5" compact symbol="USD" />
    );

  return (
    <TxModalDetails
      gasLimit={state.gasLimit}
      chainId={state.chainId}
      showGasStation={state.showGasStation}
    >
      <Row caption={<Trans>Buying</Trans>} captionVariant="description" mb={4}>
        {tokenAmount(
          collateral.reserve.symbol,
          collateral.reserve.iconSymbol,
          state.buyAmountFormatted ?? '0',
          addedCollateralUSD
        )}
      </Row>

      <Row caption={<Trans>Borrowing</Trans>} captionVariant="description" mb={4}>
        {tokenAmount(
          debt.reserve.symbol,
          debt.reserve.iconSymbol,
          state.sellAmountFormatted ?? '0',
          addedDebtUSD
        )}
      </Row>

      {user && (
        <DetailsHFLine
          healthFactor={user.healthFactor}
          futureHealthFactor={state.hfAfterSwap?.toString() ?? user.healthFactor}
          visibleHfChange={!!state.buyAmountFormatted}
          loading={state.ratesLoading || state.hfPreviewLoading}
        />
      )}

      {leverageBefore && (
        <Row caption={<Trans>Leverage</Trans>} captionVariant="description" mb={4}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            {state.ratesLoading ? (
              <DetailsSkeletonLine />
            ) : (
              <>
                <Typography variant="h5">{`${leverageBefore.toFixed(2)}x`}</Typography>
                {leverageAfter && (
                  <>
                    <SvgIcon color="primary" sx={{ fontSize: '14px', mx: 1 }}>
                      <ArrowNarrowRightIcon />
                    </SvgIcon>
                    <Typography variant="h5">{`${leverageAfter.toFixed(2)}x`}</Typography>
                  </>
                )}
              </>
            )}
          </Box>
        </Row>
      )}

      <Row
        caption={<Trans>Net APY</Trans>}
        captionVariant="description"
        mb={4}
        data-cy="leverageNetApy"
      >
        {state.ratesLoading || netApyAfter === undefined ? (
          <DetailsSkeletonLine />
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            {netApyBefore !== undefined && (
              <>
                <FormattedNumber value={netApyBefore} variant="h5" visibleDecimals={2} percent />
                <SvgIcon color="primary" sx={{ fontSize: '14px', mx: 1 }}>
                  <ArrowNarrowRightIcon />
                </SvgIcon>
              </>
            )}
            <FormattedNumber value={netApyAfter} variant="h5" visibleDecimals={2} percent />
          </Box>
        )}
      </Row>

      <DetailsIncentivesLine
        incentives={collateral.reserve.aIncentivesData}
        symbol={collateral.reserve.symbol}
        loading={state.ratesLoading}
      />

      {totalsAfter && (
        <>
          <Row
            caption={<Trans>Total collateral after</Trans>}
            captionVariant="description"
            mb={4}
            data-cy="leverageTotalCollateralAfter"
          >
            {totalAfter(
              collateral.reserve.symbol,
              collateral.reserve.iconSymbol,
              collateralAfter.toString(),
              totalsAfter.collateralUSD
            )}
          </Row>

          <Row
            caption={<Trans>Total borrow after</Trans>}
            captionVariant="description"
            mb={4}
            data-cy="leverageTotalBorrowAfter"
          >
            {totalAfter(
              debt.reserve.symbol,
              debt.reserve.iconSymbol,
              debtAfter.toString(),
              totalsAfter.debtUSD
            )}
          </Row>
        </>
      )}

      <CowCostsDetails state={state} />
    </TxModalDetails>
  );
};

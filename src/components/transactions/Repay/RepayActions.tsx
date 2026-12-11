import { gasLimitRecommendations, InterestRate, ProtocolAction } from '@aave/contract-helpers';
import { valueToBigNumber } from '@aave/math-utils';
import { TransactionResponse } from '@ethersproject/providers';
import { Trans } from '@lingui/macro';
import { BoxProps } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { parseUnits } from 'ethers/lib/utils';
import { useEffect, useState } from 'react';
import { refreshPoolData } from 'src/hooks/app-data-provider/refreshPoolData';
import { ComputedReserveData } from 'src/hooks/app-data-provider/useAppDataProvider';
import { SignedParams, useApprovalTx } from 'src/hooks/useApprovalTx';
import { usePoolApprovedAmount } from 'src/hooks/useApprovedAmount';
import { useModalContext } from 'src/hooks/useModal';
import { useWeb3Context } from 'src/libs/hooks/useWeb3Context';
import { useRootStore } from 'src/store/root';
import { ApprovalMethod } from 'src/store/walletSlice';
import { getErrorTextFromError, TxAction } from 'src/ui-config/errorMapping';
import { queryKeysFactory } from 'src/ui-config/queries';
import { useShallow } from 'zustand/shallow';

import { TxActionsWrapper } from '../TxActionsWrapper';
import { APPROVAL_GAS_LIMIT, checkRequiresApproval, getRepayAmountToApprove } from '../utils';
import { RepayAllowance, RepayAllowanceControl } from './RepayAllowanceControl';

export interface RepayActionProps extends BoxProps {
  amountToRepay: string;
  poolReserve: ComputedReserveData;
  isWrongNetwork: boolean;
  customGasPrice?: string;
  poolAddress: string;
  symbol: string;
  repayWithATokens: boolean;
  blocked?: boolean;
  maxApproveNeeded: string;
  setShowUSDTResetWarning?: (showUSDTResetWarning: boolean) => void;
  chainId?: number;
  maxAmountToRepay: string;
}

export const RepayActions = ({
  amountToRepay,
  poolReserve,
  poolAddress,
  isWrongNetwork,
  sx,
  symbol,
  repayWithATokens,
  blocked,
  maxApproveNeeded,
  setShowUSDTResetWarning,
  chainId,
  maxAmountToRepay,
  ...props
}: RepayActionProps) => {
  const [
    repay,
    repayWithPermit,
    encodeRepayParams,
    encodeRepayWithPermit,
    tryPermit,
    walletApprovalMethodPreference,
    estimateGasLimit,
    addTransaction,
    optimizedPath,
    currentMarketData,
  ] = useRootStore(
    useShallow((store) => [
      store.repay,
      store.repayWithPermit,
      store.encodeRepayParams,
      store.encodeRepayWithPermitParams,
      store.tryPermit,
      store.walletApprovalMethodPreference,
      store.estimateGasLimit,
      store.addTransaction,
      store.useOptimizedPath,
      store.currentMarketData,
    ])
  );
  const { sendTx } = useWeb3Context();
  const queryClient = useQueryClient();
  const [signatureParams, setSignatureParams] = useState<SignedParams | undefined>();
  const [allowance, setAllowance] = useState(RepayAllowance.UNLIMITED);
  const {
    approvalTxState,
    mainTxState,
    loadingTxns,
    setMainTxState,
    setTxError,
    setGasLimit,
    setLoadingTxns,
    setApprovalTxState,
  } = useModalContext();

  const {
    data: approvedAmount,
    refetch: fetchApprovedAmount,
    isFetching: fetchingApprovedAmount,
    isFetchedAfterMount,
  } = usePoolApprovedAmount(currentMarketData, poolAddress);

  const permitAvailable = tryPermit({
    reserveAddress: poolAddress,
    isWrappedBaseAsset: poolReserve.isWrappedBaseAsset,
  });
  const usePermit = permitAvailable && walletApprovalMethodPreference === ApprovalMethod.PERMIT;

  setLoadingTxns(fetchingApprovedAmount);

  // Single source for what the approval has to cover: the gate below and the approval we
  // build must never disagree, or a successful approval gets rejected on the next render.
  const amountRequiringApproval = Number(amountToRepay) === -1 ? maxApproveNeeded : amountToRepay;

  const requiresApproval =
    !repayWithATokens &&
    Number(amountToRepay) !== 0 &&
    checkRequiresApproval({
      approvedAmount: approvedAmount?.amount || '0',
      amount: amountRequiringApproval,
      signedAmount: signatureParams ? signatureParams.amount : '0',
    });

  const amountToApprove = getRepayAmountToApprove({
    amountRequiringApproval,
    isMaxRepay: Number(amountToRepay) === -1,
    decimals: poolReserve.decimals,
  });

  // Permit already signs for an exact amount, so the choice only applies to approve().
  const canChooseAllowance = !repayWithATokens && !usePermit && Number(amountToRepay) !== 0;
  const approveExactAmount = canChooseAllowance && allowance === RepayAllowance.EXACT;

  if (requiresApproval && approvalTxState?.success) {
    // There was a successful approval tx, but the approval amount is not enough.
    // Clear the state to prompt for another approval.
    setApprovalTxState({});
  }

  const { approval, requiresApprovalReset } = useApprovalTx({
    usePermit,
    approvedAmount,
    requiresApproval,
    assetAddress: poolAddress,
    symbol,
    decimals: poolReserve.decimals,
    signatureAmount: amountToRepay,
    amountToApprove: approveExactAmount
      ? parseUnits(amountToApprove, poolReserve.decimals).toString()
      : undefined,
    onApprovalTxConfirmed: fetchApprovedAmount,
    onSignTxCompleted: (signedParams) => setSignatureParams(signedParams),
    chainId,
    setShowUSDTResetWarning,
  });

  useEffect(() => {
    if (!isFetchedAfterMount && !repayWithATokens) {
      fetchApprovedAmount();
    }
  }, [fetchApprovedAmount, isFetchedAfterMount, repayWithATokens]);

  const action = async () => {
    try {
      setMainTxState({ ...mainTxState, loading: true });

      let response: TransactionResponse;
      let action = ProtocolAction.default;

      if (usePermit && signatureParams) {
        const repayWithPermitParams = {
          amount:
            amountToRepay === '-1'
              ? amountToRepay
              : parseUnits(amountToRepay, poolReserve.decimals).toString(),
          reserve: poolAddress,
          interestRateMode: InterestRate.Variable,
          signature: signatureParams.signature,
          deadline: signatureParams.deadline,
        };

        let encodedParams: [string, string, string] | undefined;
        if (optimizedPath()) {
          encodedParams = await encodeRepayWithPermit(repayWithPermitParams);
        }

        action = ProtocolAction.repayWithPermit;
        let signedRepayWithPermitTxData = repayWithPermit({
          ...repayWithPermitParams,
          encodedTxData: encodedParams ? encodedParams[0] : undefined,
        });

        signedRepayWithPermitTxData = await estimateGasLimit(signedRepayWithPermitTxData);
        response = await sendTx(signedRepayWithPermitTxData);
        await response.wait(1);
      } else {
        const repayParams = {
          amountToRepay:
            amountToRepay === '-1'
              ? amountToRepay
              : parseUnits(amountToRepay, poolReserve.decimals).toString(),
          poolAddress,
          repayWithATokens,
          debtType: InterestRate.Variable,
        };

        let encodedParams: string | undefined;
        if (optimizedPath()) {
          encodedParams = await encodeRepayParams(repayParams);
        }

        action = ProtocolAction.repay;
        let repayTxData = repay({
          ...repayParams,
          encodedTxData: encodedParams,
        });
        repayTxData = await estimateGasLimit(repayTxData);
        response = await sendTx(repayTxData);
        await response.wait(1);
      }
      setMainTxState({
        txHash: response.hash,
        loading: false,
        success: true,
      });
      addTransaction(response.hash, {
        action,
        txState: 'success',
        asset: poolAddress,
        amount: amountToRepay === '-1' ? maxAmountToRepay : amountToRepay,
        assetName: symbol,
        amountUsd: valueToBigNumber(amountToRepay === '-1' ? maxAmountToRepay : amountToRepay)
          .multipliedBy(poolReserve.priceInUSD)
          .toString(),
      });

      refreshPoolData(queryClient, response.hash, action);
      queryClient.invalidateQueries({ queryKey: queryKeysFactory.gho });
    } catch (error) {
      const parsedError = getErrorTextFromError(error, TxAction.GAS_ESTIMATION, false);
      setTxError(parsedError);
      setMainTxState({
        txHash: undefined,
        loading: false,
      });
    }
  };

  useEffect(() => {
    let supplyGasLimit = 0;
    if (usePermit) {
      supplyGasLimit = Number(gasLimitRecommendations[ProtocolAction.supplyWithPermit].recommended);
    } else {
      supplyGasLimit = Number(gasLimitRecommendations[ProtocolAction.supply].recommended);
      if (requiresApproval && !approvalTxState.success) {
        supplyGasLimit += Number(APPROVAL_GAS_LIMIT);
      }
    }
    setGasLimit(supplyGasLimit.toString());
  }, [requiresApproval, approvalTxState, usePermit, setGasLimit]);

  return (
    <TxActionsWrapper
      blocked={blocked}
      preparingTransactions={loadingTxns || !approvedAmount}
      symbol={poolReserve.symbol}
      mainTxState={mainTxState}
      approvalTxState={approvalTxState}
      requiresAmount
      amount={amountToRepay}
      requiresApproval={requiresApproval}
      isWrongNetwork={isWrongNetwork}
      sx={sx}
      {...props}
      handleAction={action}
      handleApproval={approval}
      actionText={<Trans>Repay {symbol}</Trans>}
      actionInProgressText={<Trans>Repaying {symbol}</Trans>}
      tryPermit={permitAvailable}
      approvalOptions={
        canChooseAllowance ? (
          <RepayAllowanceControl
            allowance={allowance}
            setAllowance={setAllowance}
            exactAmount={amountToApprove}
            symbol={symbol}
          />
        ) : undefined
      }
      requiresApprovalReset={requiresApprovalReset}
    />
  );
};

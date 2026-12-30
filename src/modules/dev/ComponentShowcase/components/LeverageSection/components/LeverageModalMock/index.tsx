import { Box } from '@mui/material';
import { ComponentProps, ReactNode, useEffect, useReducer, useRef } from 'react';
import { BasicModalSurface } from 'src/components/primitives/BasicModal';
import { TxModalTitle } from 'src/components/transactions/FlowCommons/TxModalTitle';
import { LeverageActions } from 'src/components/transactions/Swap/actions/Leverage/LeverageActions';
import { useHandleAnalytics } from 'src/components/transactions/Swap/analytics/useTrackAnalytics';
import { LIQUIDATION_DANGER_THRESHOLD } from 'src/components/transactions/Swap/constants/shared.constants';
import { LeverageOverview } from 'src/components/transactions/Swap/details/LeverageOverview';
import { LeverageInputs } from 'src/components/transactions/Swap/inputs/LeverageInputs';
import { SwapInputState } from 'src/components/transactions/Swap/inputs/SwapInputs';
import { LeverageFooter } from 'src/components/transactions/Swap/shared/LeverageFooter';
import {
  healthFactorInputs,
  ProtocolSwapParams,
  ProtocolSwapState,
  SwapDefaultParams,
  SwappableToken,
  SwapState,
  swapStateReducer,
  SwapType,
} from 'src/components/transactions/Swap/types';
import { shouldRequireConfirmationHFlow } from 'src/components/transactions/Swap/warnings/helpers';
import { ModalContext, useModalContext } from 'src/hooks/useModal';

import { AUTO_SLIPPAGE, healthFactorAt, overviewOf, quoteAt } from '../../utils/mocks';

export const FRAME_SX = {
  m: 0,
  width: { xs: '359px', xsm: '480px' },
  maxWidth: '100%',
  maxHeight: 'none',
} as const;

const PARAMS = { ...SwapDefaultParams, swapType: SwapType.Leverage } as ProtocolSwapParams;

const QUOTE_DELAY_MS = 900;

const noop = () => undefined;

interface LeverageModalMockProps {
  initial: ProtocolSwapState;
  overview?: ComponentProps<typeof LeverageOverview>;
  error?: ReactNode;
  frozen?: boolean;
}

export const LeverageModalMock = ({ initial, overview, error, frozen }: LeverageModalMockProps) => {
  const [state, setState] = useReducer(swapStateReducer, initial);
  const modalContext = useModalContext();
  const trackingHandlers = useHandleAnalytics({ state });

  const { sourceToken, destinationToken, slippage, autoSlippage } = state;
  const multiplier = state.debouncedLeverageMultiplier;
  const selectedSlippage = autoSlippage && slippage !== autoSlippage ? slippage : undefined;
  const inputs = [sourceToken.symbol, destinationToken.symbol, multiplier, selectedSlippage].join();
  const quoted = useRef(inputs);

  useEffect(() => setState(initial), []);

  useEffect(() => {
    if (frozen || inputs === quoted.current) return;
    setState({ ratesLoading: true });
    const timeout = setTimeout(() => {
      quoted.current = inputs;
      const healthFactor = healthFactorAt(multiplier ?? 2);
      const swapRate = quoteAt(multiplier, {
        slippage: selectedSlippage,
        collateral: sourceToken,
        debt: destinationToken,
      });
      setState({
        swapRate,
        ratesLoading: false,
        autoSlippage: AUTO_SLIPPAGE,
        slippage: selectedSlippage ?? AUTO_SLIPPAGE,
        showSlippageWarning: Number(selectedSlippage ?? AUTO_SLIPPAGE) < Number(AUTO_SLIPPAGE),
        hfAfterSwap: healthFactor,
        hfInputs: JSON.stringify(healthFactorInputs({ ...state, swapRate })),
        isLiquidatable: healthFactor < LIQUIDATION_DANGER_THRESHOLD,
        isHFLow: shouldRequireConfirmationHFlow(healthFactor),
        buyAmountUSD: '100',
        sellAmountUSD: '100',
      });
    }, QUOTE_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [inputs]);

  const pick = (token: Partial<Pick<SwapState, 'sourceToken' | 'destinationToken'>>) =>
    setState({ ...token, autoSlippage: '', actionsBlocked: {} });

  const swapState = {
    inputAssets: state.sourceTokens,
    outputAssets: state.destinationTokens,
    handleSelectedInputToken: (token: SwappableToken) => pick({ sourceToken: token }),
    handleSelectedOutputToken: (token: SwappableToken) => pick({ destinationToken: token }),
    setSlippage: (value: string) => setState({ slippage: value }),
  } as SwapInputState;

  return (
    <ModalContext.Provider
      value={{ ...modalContext, mainTxState: initial.mainTxState, close: noop }}
    >
      <BasicModalSurface sx={FRAME_SX}>
        <TxModalTitle title="Leverage" />
        <LeverageInputs state={state} swapState={swapState} setState={setState} />
        <LeverageOverview {...(overview ?? overviewOf(state))} />
        <LeverageFooter params={PARAMS} state={state} setState={setState} alerts={error}>
          <Box onClickCapture={(event) => event.stopPropagation()} sx={{ display: 'contents' }}>
            <LeverageActions
              params={PARAMS}
              state={state as ProtocolSwapState}
              setState={setState}
              trackingHandlers={trackingHandlers}
            />
          </Box>
        </LeverageFooter>
      </BasicModalSurface>
    </ModalContext.Provider>
  );
};

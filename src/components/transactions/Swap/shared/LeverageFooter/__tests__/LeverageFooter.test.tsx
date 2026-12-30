import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import { healthFactorInputs, SwapParams, SwapProvider, SwapState, SwapType } from '../../../types';
import { LeverageFooter } from '..';

jest.mock('src/components/transactions/TxActionsWrapper', () => ({ PINNED_FOOTER_SX: {} }));
jest.mock('../../../warnings/SwapPostInputWarnings', () => ({
  SwapPostInputWarnings: ({ state }: { state: SwapState }) => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { useState: useTicked } = require('react');
    const [ticked, setTicked] = useTicked(false);
    return (
      <button onClick={() => setTicked(true)}>
        {`health factor ${state.hfAfterSwap}${ticked ? ' ticked' : ''}`}
      </button>
    );
  },
}));

const quoted = (multiplier: number, hfAfterSwap: number) =>
  ({
    swapType: SwapType.Leverage,
    leverageMultiplier: multiplier,
    hfAfterSwap,
    swapRate: {
      provider: SwapProvider.COW_PROTOCOL,
      backendQuote: {},
      leverage: { multiplier },
    },
  } as unknown as SwapState);

const settled = (state: SwapState) => ({
  ...state,
  hfInputs: JSON.stringify(healthFactorInputs(state)),
});

const Harness = () => {
  const [state, setState] = useState(settled(quoted(4, 1.07)));
  return (
    <>
      <button onClick={() => setState({ ...quoted(1.75, 1.07), hfInputs: state.hfInputs })}>
        new quote, old health factor
      </button>
      <button onClick={() => setState(settled(quoted(1.75, 1.95)))}>new health factor</button>
      <LeverageFooter params={{} as SwapParams} state={state} setState={jest.fn()}>
        <span>button</span>
      </LeverageFooter>
    </>
  );
};

const warning = () => screen.getByText(/^health factor/);

beforeAll(() => {
  global.ResizeObserver = class {
    observe = jest.fn();
    unobserve = jest.fn();
    disconnect = jest.fn();
  } as unknown as typeof ResizeObserver;
});

describe('LeverageFooter', () => {
  it('holds the warnings until the new health factor is in, then starts them afresh', () => {
    render(<Harness />);
    fireEvent.click(warning());
    expect(warning().textContent).toBe('health factor 1.07 ticked');

    fireEvent.click(screen.getByText('new quote, old health factor'));
    expect(warning().textContent).toBe('health factor 1.07 ticked');

    fireEvent.click(screen.getByText('new health factor'));
    expect(warning().textContent).toBe('health factor 1.95');
  });
});

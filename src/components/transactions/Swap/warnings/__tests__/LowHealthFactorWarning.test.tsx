import { fireEvent, render, screen } from '@testing-library/react';
import { ReactNode, useState } from 'react';

import { ActionsBlockedReason, SwapParams, SwapState, SwapType } from '../../types';
import { shouldRequireConfirmationHFlow, shouldWarnLeverageHF } from '../helpers';
import { LowHealthFactorWarning } from '../postInputs/LowHealthFactorWarning';

let userEmodeCategoryId = 0;

jest.mock('@lingui/macro', () => ({ Trans: ({ children }: { children: ReactNode }) => children }));
jest.mock('src/hooks/app-data-provider/useAppDataProvider', () => ({
  useAppDataContext: () => ({ user: { userEmodeCategoryId } }),
}));

let blocked: SwapState['actionsBlocked'];

const Harness = ({ state: initial }: { state: Partial<SwapState> }) => {
  const [state, setState] = useState({ actionsBlocked: {}, ...initial } as SwapState);
  blocked = state.actionsBlocked;
  return (
    <LowHealthFactorWarning
      params={{} as SwapParams}
      state={state}
      setState={(next) => setState((s) => ({ ...s, ...next } as SwapState))}
    />
  );
};

const show = (hfAfterSwap: number | undefined, extra: Partial<SwapState> = {}) => {
  const hf = Number(hfAfterSwap);
  render(
    <Harness
      state={{
        swapType: SwapType.Leverage,
        hfAfterSwap,
        isHFLow: hf >= 1.01 && hf < 1.05,
        isLiquidatable: hf >= 0 && hf < 1.01,
        ...extra,
      }}
    />
  );
};

const alert = () => screen.queryByRole('alert');
const checkbox = () => screen.queryByRole('checkbox');

beforeEach(() => {
  userEmodeCategoryId = 0;
});

describe('shouldWarnLeverageHF', () => {
  it.each([
    [1.0499, false],
    [1.05, true],
    [1.1499, true],
    [1.15, false],
    [0, false],
    [-1, false],
    [NaN, false],
  ])('without an e-mode, %p warns: %p', (healthFactor, warns) => {
    expect(shouldWarnLeverageHF(healthFactor, 0)).toBe(warns);
  });

  it('leaves an e-mode to the confirmation below 1.05', () => {
    expect(shouldWarnLeverageHF(1.05, 1)).toBe(false);
    expect(shouldRequireConfirmationHFlow(1.05)).toBe(false);
    expect(shouldRequireConfirmationHFlow(1.0499)).toBe(true);
    expect(shouldRequireConfirmationHFlow(1.01)).toBe(true);
    expect(shouldRequireConfirmationHFlow(1.0099)).toBe(false);
  });
});

describe('LowHealthFactorWarning', () => {
  it('warns without blocking from 1.05 to 1.15, rounding the health factor down', () => {
    show(1.1499);
    expect(alert()?.textContent).toContain('drop to 1.14.');
    expect(checkbox()).toBeNull();
    expect(blocked[ActionsBlockedReason.LOW_HEALTH_FACTOR]).toBeUndefined();
  });

  it.each([0, 1])('blocks until confirmed below 1.05 (e-mode %p)', (eMode) => {
    userEmodeCategoryId = eMode;
    show(1.0499);
    expect(alert()?.textContent).toContain('drop to 1.04.');
    expect(blocked[ActionsBlockedReason.LOW_HEALTH_FACTOR]).toBe(true);
    fireEvent.click(checkbox() as HTMLElement);
    expect(blocked[ActionsBlockedReason.LOW_HEALTH_FACTOR]).toBeUndefined();
  });

  it('shows nothing from 1.05 in an e-mode', () => {
    userEmodeCategoryId = 1;
    show(1.1);
    expect(alert()).toBeNull();
  });

  it.each([1.15, 1.0099, undefined])('shows nothing at %p', (healthFactor) => {
    show(healthFactor);
    expect(alert()).toBeNull();
  });

  it('waits for the health factor of the chosen multiplier', () => {
    show(1.1, { hfPreviewLoading: true });
    expect(alert()).toBeNull();
  });

  it('keeps the other swaps as they were', () => {
    show(1.1, { swapType: SwapType.DebtSwap });
    expect(alert()).toBeNull();
  });

  it('keeps the swap wording for the other swaps', () => {
    show(1.04, { swapType: SwapType.DebtSwap });
    expect(alert()?.textContent).toContain('Low health factor after swap');
  });
});

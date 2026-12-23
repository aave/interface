import { act, fireEvent, render, screen } from '@testing-library/react';
import { ReactNode, useState } from 'react';

import { SwapState } from '../../../types';
import { LeverageMultiplierSelector } from '../LeverageMultiplierSelector';

jest.mock('@lingui/macro', () => ({ Trans: ({ children }: { children: ReactNode }) => children }));
jest.mock('../../../types', () => ({ isBackendRates: () => false }));

const RANGE = { min: 1, max: 5 };
// The multipliers a quote was requested for.
let quoted: (number | undefined)[];

const Harness = () => {
  const [state, setState] = useState({
    leverageRange: undefined,
    destinationToken: { underlyingAddress: '0x1' },
    mainTxState: {},
  } as unknown as SwapState);

  return (
    <>
      <button onClick={() => setState((s) => ({ ...s, leverageRange: RANGE }))}>range</button>
      <LeverageMultiplierSelector
        state={state}
        setState={(next) => {
          if (
            next.debouncedLeverageMultiplier !== undefined &&
            next.debouncedLeverageMultiplier !== quoted[quoted.length - 1]
          ) {
            quoted.push(next.debouncedLeverageMultiplier);
          }
          setState((s) => ({ ...s, ...next } as SwapState));
        }}
      />
    </>
  );
};

const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));
const label = () =>
  document.querySelector('[data-cy=leverageMultiplierValue]')?.textContent?.replace(/\s+/g, ' ');

const setup = () => {
  render(<Harness />);
  wait(0);
  fireEvent.click(screen.getByText('range'));
  wait(1000);
  const slider = document.querySelector('[data-cy=leverageMultiplierSlider]') as HTMLElement;
  // 100px per multiplier unit.
  slider.getBoundingClientRect = () =>
    ({ left: 0, bottom: 10, width: 400, height: 10 } as unknown as DOMRect);
  return slider;
};

beforeEach(() => {
  quoted = [];
  jest.useFakeTimers();
});

afterEach(() => jest.useRealTimers());

describe('LeverageMultiplierSelector', () => {
  it('requests one quote, for the value the slider is released on', () => {
    const slider = setup();

    fireEvent.mouseDown(slider, { button: 0, buttons: 1, clientX: 50, clientY: 5 });
    for (const clientX of [100, 150, 200]) {
      fireEvent.mouseMove(document.body, { buttons: 1, clientX, clientY: 5 });
      wait(1000);
    }
    expect(label()).toBe('1.00x → 3.00x');
    expect(quoted).toEqual([]);

    fireEvent.mouseUp(document.body, { clientX: 200, clientY: 5 });
    wait(0);
    expect(quoted).toEqual([3]);
    wait(1000);
    expect(quoted).toEqual([3]);
    expect(label()).toBe('1.00x → 3.00x');
  });

  it('requests one quote for a run of arrow key presses', () => {
    setup();
    const input = screen.getByRole('slider');

    for (const value of ['1.5', '1.51', '1.52']) {
      fireEvent.change(input, { target: { value } });
      wait(100);
    }
    expect(label()).toBe('1.00x → 1.52x');
    expect(quoted).toEqual([]);

    wait(400);
    expect(quoted).toEqual([1.52]);
  });

  it('shows the range under the slider and reaches its maximum', () => {
    setup();
    const text = (id: string) => document.querySelector(`[data-cy=${id}]`)?.textContent;
    expect(text('leverageMultiplierMin')).toBe('1.00x');
    expect(text('leverageMultiplierMax')).toBe('5.00x');
    expect(screen.queryByRole('button', { name: /x$|max/i })).toBeNull();

    fireEvent.change(screen.getByRole('slider'), { target: { value: '5' } });
    wait(400);
    expect(quoted).toEqual([5]);
  });
});

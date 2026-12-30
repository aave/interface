import { act, fireEvent, render, screen } from '@testing-library/react';
import { ReactNode, useState } from 'react';

import { SwapState } from '../../../types';
import { LeverageMultiplierSelector } from '../LeverageMultiplierSelector';

jest.mock('@lingui/macro', () => ({ Trans: ({ children }: { children: ReactNode }) => children }));
jest.mock('src/components/InfoLabel', () => ({
  InfoLabel: ({ id, label }: { id?: string; label: ReactNode }) => <span id={id}>{label}</span>,
}));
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
      <button
        onClick={() => setState((s) => ({ ...s, error: { message: 'failed' } } as SwapState))}
      >
        fail
      </button>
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
const box = () => screen.getByRole('textbox') as HTMLInputElement;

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
    expect(box().value).toBe('3.00');
    expect(quoted).toEqual([]);

    fireEvent.mouseUp(document.body, { clientX: 200, clientY: 5 });
    wait(0);
    expect(quoted).toEqual([3]);
    wait(1000);
    expect(quoted).toEqual([3]);
    expect(box().value).toBe('3.00');
  });

  it('requests one quote for a run of arrow key presses', () => {
    setup();
    const slider = screen.getByRole('slider');

    for (const shown of ['1.25', '1.50', '1.75']) {
      fireEvent.keyDown(slider, { key: 'ArrowRight' });
      expect(box().value).toBe(shown);
      wait(100);
    }
    expect(quoted).toEqual([]);

    wait(400);
    expect(quoted).toEqual([1.75]);
  });

  it('shows the range under the slider and reaches its maximum', () => {
    setup();
    for (const stop of ['1x', '2x', '3x', '4x']) expect(screen.getByText(stop)).toBeTruthy();
    expect(screen.getByText('5x', { exact: false }).textContent).toBe('Max 5x');

    fireEvent.keyDown(screen.getByRole('slider'), { key: 'End' });
    wait(400);
    expect(quoted).toEqual([5]);
  });

  it('takes a typed multiplier on Enter and keeps it in range', () => {
    setup();

    fireEvent.focus(box());
    fireEvent.change(box(), { target: { value: '2.5' } });
    wait(1000);
    expect(quoted).toEqual([]);
    fireEvent.blur(box());
    wait(0);
    expect(quoted).toEqual([2.5]);

    fireEvent.change(box(), { target: { value: '80' } });
    fireEvent.blur(box());
    wait(0);
    expect(quoted).toEqual([2.5, 5]);
    expect(box().value).toBe('5.00');
  });

  it('turns off with a dash when the first quote failed', () => {
    render(<Harness />);
    wait(0);
    expect(screen.queryByRole('slider')).toBeNull();

    fireEvent.click(screen.getByText('fail'));
    expect(screen.getByRole('slider').hasAttribute('disabled')).toBe(true);
    expect(box().value).toBe('');
    expect(box().placeholder).toBe('—');
    expect(box().disabled).toBe(true);
  });
});

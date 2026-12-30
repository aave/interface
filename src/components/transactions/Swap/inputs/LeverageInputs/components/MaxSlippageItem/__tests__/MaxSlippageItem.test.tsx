import { fireEvent, render, screen } from '@testing-library/react';
import { ReactNode, useState } from 'react';

import { MaxSlippageItem } from '..';

jest.mock('@lingui/macro', () => ({
  Trans: ({ children }: { children: ReactNode }) => children,
  t: ([text]: TemplateStringsArray) => text,
}));
jest.mock('src/components/InfoLabel', () => ({
  InfoLabel: ({ label }: { label: ReactNode }) => <span>{label}</span>,
}));

let requested: string[];

const Harness = ({ auto = '0.34' }: { auto?: string }) => {
  const [state, setState] = useState({ slippage: auto || '0.10', autoSlippage: auto });

  return (
    <>
      <button onClick={() => setState({ slippage: '0.4', autoSlippage: '0.4' })}>new quote</button>
      <MaxSlippageItem
        {...state}
        onChange={(slippage) => {
          requested.push(slippage);
          setState((s) => ({ ...s, slippage }));
        }}
      />
    </>
  );
};

const box = () => screen.getByRole('textbox') as HTMLInputElement;
const auto = () => screen.getByText('Auto');
const type = (value: string) => {
  fireEvent.change(box(), { target: { value } });
  fireEvent.blur(box());
};

beforeEach(() => {
  requested = [];
});

describe('MaxSlippageItem', () => {
  it('shows the suggested slippage until one is typed', () => {
    render(<Harness />);
    expect(box().value).toBe('0.34');
    expect(auto().getAttribute('aria-pressed')).toBe('true');

    type('1.5');
    expect(box().value).toBe('1.50');
    expect(auto().getAttribute('aria-pressed')).toBe('false');
    expect(requested).toEqual(['1.5']);
  });

  it('goes back to the suggested slippage on Auto', () => {
    render(<Harness />);
    type('1.5');
    fireEvent.click(auto());
    expect(box().value).toBe('0.34');
    expect(auto().getAttribute('aria-pressed')).toBe('true');
    expect(requested).toEqual(['1.5', '0.34']);
  });

  it('keeps a typed slippage through a quote that suggests another', () => {
    render(<Harness />);
    fireEvent.change(box(), { target: { value: '0.3' } });
    type('0.34');
    fireEvent.click(screen.getByText('new quote'));
    expect(box().value).toBe('0.34');
    expect(requested).toEqual(['0.34']);
  });

  it('follows a new suggestion while on Auto', () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('new quote'));
    expect(box().value).toBe('0.40');
    expect(requested).toEqual([]);
  });

  it('caps what is typed at 100% and waits for a first suggestion', () => {
    const { unmount } = render(<Harness />);
    type('250');
    expect(requested).toEqual(['100']);
    unmount();

    render(<Harness auto="" />);
    expect(box().placeholder).toBe('—');
    expect(box().disabled).toBe(true);
  });
});

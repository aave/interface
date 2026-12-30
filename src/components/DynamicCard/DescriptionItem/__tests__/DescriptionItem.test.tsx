import { render, screen } from '@testing-library/react';
import { ReactNode } from 'react';

import { DescriptionItem } from '..';

jest.mock('src/components/InfoLabel', () => ({
  InfoLabel: ({ label }: { label: ReactNode }) => <span>{label}</span>,
}));

const isOutOfRow = (element: Element | null) => !!element?.closest('[data-motion-pop-id]');

beforeEach(() => {
  const computed = window.getComputedStyle.bind(window);
  jest.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
    const { height, direction } = computed(element);
    return { width: '80px', height: height || '12px', direction } as CSSStyleDeclaration;
  });
});

afterEach(() => jest.restoreAllMocks());

describe('DescriptionItem', () => {
  it('fades the old value out in place, without the skeleton pushing it aside', () => {
    const { rerender } = render(<DescriptionItem label="Rate" value="1 USDT" />);
    expect(isOutOfRow(screen.getByText('1 USDT'))).toBe(false);

    rerender(<DescriptionItem label="Rate" value="1 USDT" isLoading />);
    expect(isOutOfRow(screen.getByText('1 USDT'))).toBe(true);
    expect(isOutOfRow(document.querySelector('.MuiSkeleton-root'))).toBe(false);
  });

  it('does the same for the skeleton once the value is in', () => {
    const { rerender } = render(<DescriptionItem label="Rate" value={undefined} isLoading />);

    rerender(<DescriptionItem label="Rate" value="1 USDT" />);
    expect(isOutOfRow(document.querySelector('.MuiSkeleton-root'))).toBe(true);
    expect(isOutOfRow(screen.getByText('1 USDT'))).toBe(false);
  });
});

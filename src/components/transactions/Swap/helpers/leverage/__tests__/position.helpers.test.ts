import { getTotalsAfterLeverage } from '../position.helpers';

const reserve = (
  underlyingAsset: string,
  supplied: string,
  borrowed: string,
  collateral = true
) => ({
  underlyingAsset,
  underlyingBalance: supplied,
  usageAsCollateralEnabledOnUser: collateral,
  variableBorrows: borrowed,
});

const user = (...userReservesData: ReturnType<typeof reserve>[]) => ({
  totalCollateralUSD: '1000',
  totalBorrowsUSD: '200',
  userReservesData,
});

const eth = { underlyingAsset: '0xEth', amountUSD: '500' };
const usdc = { underlyingAsset: '0xUsdc', amountUSD: '505' };

describe('getTotalsAfterLeverage', () => {
  it('adds the leverage to the whole position', () => {
    expect(getTotalsAfterLeverage(user(reserve('0xeth', '1', '0')), eth, usdc)).toEqual({
      collateralUSD: '1500',
      debtUSD: '705',
      isSinglePair: true,
    });
  });

  it.each([
    ['the same pair again', [reserve('0xeth', '1', '0'), reserve('0xusdc', '0', '200')], true],
    [
      'a supply that is not collateral',
      [reserve('0xeth', '1', '0'), reserve('0xdai', '5', '0', false)],
      true,
    ],
    ['another collateral', [reserve('0xeth', '1', '0'), reserve('0xdai', '5', '0')], false],
    ['another debt', [reserve('0xeth', '1', '0'), reserve('0xdai', '0', '5')], false],
  ])('with %s', (_, reserves, expected) => {
    expect(getTotalsAfterLeverage(user(...reserves), eth, usdc).isSinglePair).toBe(expected);
  });
});

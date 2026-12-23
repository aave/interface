import { getNetApyAfterLeverage, getTotalsAfterLeverage } from '../position.helpers';

// Only the pure calculation is under test; the hooks around it pull in the wallet stack.
jest.mock('src/hooks/useMeritIncentives', () => ({ getMeritData: () => undefined }));
jest.mock('src/hooks/useUserMeritIncentives', () => ({}));
jest.mock('src/hooks/pool/usePoolFormattedReserves', () => ({}));
jest.mock('src/hooks/pool/useUserSummaryAndIncentives', () => ({}));
jest.mock('src/hooks/pool/utils', () => ({}));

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

describe('getNetApyAfterLeverage', () => {
  const pool = (underlyingAsset: string, supplyAPY: string, variableBorrowAPY: string) => ({
    underlyingAsset,
    symbol: underlyingAsset,
    supplyAPY,
    variableBorrowAPY,
    aIncentivesData: [],
    vIncentivesData: [],
  });
  const position = (underlyingAsset: string, supplied: string, borrowed: string) => ({
    reserve: { underlyingAsset },
    underlyingBalanceUSD: supplied,
    variableBorrowsUSD: borrowed,
  });
  const base = {
    reserves: [pool('0xeth', '0.02', '0.03'), pool('0xusdc', '0.04', '0.05')],
    user: {
      totalLiquidityUSD: '1000',
      totalBorrowsUSD: '0',
      netWorthUSD: '1000',
      userReservesData: [position('0xeth', '1000', '0'), position('0xusdc', '0', '0')],
    },
    meritIncentives: null,
    market: 'proto_mainnet_v3',
  };

  it("matches the position's own yield when nothing is added", () => {
    const none = { ...eth, amountUSD: '0' };
    expect(
      getNetApyAfterLeverage({ ...base, collateral: none, debt: { ...usdc, amountUSD: '0' } })
    ).toBeCloseTo(0.02, 10);
  });

  it('spreads the whole yield over the equity left', () => {
    // (1500 * 2% - 505 * 5%) / 995
    expect(getNetApyAfterLeverage({ ...base, collateral: eth, debt: usdc })).toBeCloseTo(
      4.75 / 995,
      10
    );
  });

  it('keeps the other assets and the rewards in', () => {
    const reward = { incentiveAPR: '0.01' } as never;
    const reserves = [{ ...base.reserves[0], aIncentivesData: [reward] }, base.reserves[1]];
    const user = {
      totalLiquidityUSD: '1200',
      totalBorrowsUSD: '100',
      netWorthUSD: '1100',
      userReservesData: [position('0xeth', '1000', '0'), position('0xusdc', '200', '100')],
    };
    // (1500 * 3% + 200 * 4% - 605 * 5%) / 1095
    expect(
      getNetApyAfterLeverage({ ...base, reserves, user, collateral: eth, debt: usdc })
    ).toBeCloseTo(22.75 / 1095, 10);
  });

  it('is undefined when no equity is left', () => {
    expect(
      getNetApyAfterLeverage({ ...base, collateral: eth, debt: { ...usdc, amountUSD: '1500' } })
    ).toBeUndefined();
  });
});

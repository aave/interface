import { normalize } from '@aave/math-utils';
import { useQuery } from '@tanstack/react-query';
import { Contract } from 'ethers';
import { formatUnits } from 'ethers/lib/utils';
import { usePoolReservesHumanized } from 'src/hooks/pool/usePoolReserves';
import { useGasPrice } from 'src/hooks/useGetGasPrices';
import { getProvider, marketsData } from 'src/utils/marketsAndNetworksConfig';

/*
 * Gas a migration uses. The transaction only exists once the user has signed its permits, so the
 * form cannot simulate it. These figures come from running the migration recipe the API builds on
 * a mainnet fork, across one to three collaterals and debts. They match the migrations made on
 * Ethereum to within about 1%. Only the number of legs and whether the user has already approved
 * the spoke's position managers change the gas: the amounts and assets barely move it.
 */

/** An earn migration that leaves the supply out of collateral, into a spoke already approved. */
const EARN_GAS = 800_000;
/** Added when the supply arrives as collateral: the recipe sets the collateral permission. */
const EARN_COLLATERAL_GAS = 140_000;
/** Added on an earn migration that also approves the spoke's position managers. */
const EARN_APPROVAL_GAS = 160_000;

/**
 * A borrow migration grows faster than linearly with its legs, as the recipe executor's memory
 * grows with the recipe. Fitted to the fork runs, which it matches to within 1.5%.
 */
const BORROW_GAS = { base: 764_000, collateral: 494_000, debt: 568_000, legsSquared: 53_700 };
/** Added on a borrow migration that also approves the spoke's position managers. */
const BORROW_APPROVAL_GAS = 250_000;

export const earnMigrationGas = (useAsCollateral: boolean, approvesManagers: boolean) =>
  EARN_GAS +
  (useAsCollateral ? EARN_COLLATERAL_GAS : 0) +
  (approvesManagers ? EARN_APPROVAL_GAS : 0);

export const borrowMigrationGas = (collaterals: number, debts: number, approvesManagers: boolean) =>
  BORROW_GAS.base +
  BORROW_GAS.collateral * collaterals +
  BORROW_GAS.debt * debts +
  BORROW_GAS.legsSquared * (collaterals + debts) ** 2 +
  (approvesManagers ? BORROW_APPROVAL_GAS : 0);

/** The position manager the migration supplies through, which a first migration approves. */
const GIVER_POSITION_MANAGER: Record<number, string> = {
  1: '0x17A54b8d6D9C68e7fa1C7112AC998EA1BA51d11e',
};

const SPOKE_ABI = [
  'function isPositionManager(address user, address positionManager) view returns (bool)',
];

/**
 * Whether the migration will also approve the spoke's position managers, as a user's first one
 * into that spoke does. Assumed to until the spoke answers, so the estimate errs high.
 */
export const useApprovesPositionManagers = (user: string, spoke: string, chainId: number) => {
  const giver = GIVER_POSITION_MANAGER[chainId];
  const { data: approved } = useQuery({
    queryKey: ['v4Migration', 'positionManagerApproved', chainId, spoke, user.toLowerCase()],
    queryFn: () =>
      new Contract(spoke, SPOKE_ABI, getProvider(chainId)).isPositionManager(
        user,
        giver
      ) as Promise<boolean>,
    enabled: !!user && !!spoke && !!giver,
    staleTime: 60_000,
  });

  return approved !== true;
};

/**
 * What `gasUnits` cost on `chainId` right now, in USD: the chain's gas price times the native
 * token's price, as the transaction modals estimate theirs. Undefined until both are known.
 */
export const useMigrationNetworkFee = (chainId: number, gasUnits: number) => {
  // Any V3 market on the chain prices its native token.
  const market = Object.values(marketsData).find((data) => data.chainId === chainId);
  const { data: reserves } = usePoolReservesHumanized(market ?? Object.values(marketsData)[0]);
  const { data: gasPrice } = useGasPrice(chainId);

  if (!market || !reserves?.baseCurrencyData || !gasPrice) return undefined;

  const nativeUsd = Number(
    normalize(
      reserves.baseCurrencyData.networkBaseTokenPriceInUsd,
      reserves.baseCurrencyData.networkBaseTokenPriceDecimals
    )
  );
  const weiPerGas = BigInt(gasPrice.normal.legacyGasPrice);
  if (weiPerGas === BigInt(0) || !Number.isFinite(nativeUsd)) return undefined;

  return Number(formatUnits((weiPerGas * BigInt(gasUnits)).toString(), 18)) * nativeUsd;
};

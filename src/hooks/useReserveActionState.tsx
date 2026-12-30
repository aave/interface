import { Trans } from '@lingui/macro';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { ArrowUpRightIcon } from 'src/components/icons/ArrowUpRightIcon';
import { Link, ROUTES } from 'src/components/primitives/Link';
import { getEmodeMessage } from 'src/components/transactions/Emode/EmodeNaming';
import { isFunSupplyAsset } from 'src/components/transactions/FunCheckout/funSupplyAssets';
import {
  ComputedReserveData,
  useAppDataContext,
} from 'src/hooks/app-data-provider/useAppDataProvider';
import { useAssetCaps } from 'src/hooks/useAssetCaps';
import { WalletEmptyInfo } from 'src/modules/dashboard/lists/SupplyAssetsList/WalletEmptyInfo';
import { useRootStore } from 'src/store/root';
import { assetCanBeBorrowedByUser } from 'src/utils/getMaxAmountAvailableToBorrow';
import { displayGhoForMintableMarket } from 'src/utils/ghoUtilities';
import { replaceUnderscoresWithSpaces } from 'src/utils/utils';
import { useShallow } from 'zustand/shallow';

import { useModalContext } from './useModal';

const ALERTS_SX = { mt: '1.5rem', '&:empty': { display: 'none' } };

interface ReserveActionStateProps {
  balance: string;
  maxAmountToSupply: string;
  maxAmountToBorrow: string;
  reserve: ComputedReserveData;
}

export const useReserveActionState = ({
  balance,
  maxAmountToSupply,
  maxAmountToBorrow,
  reserve,
}: ReserveActionStateProps) => {
  const { user, eModes } = useAppDataContext();
  const { supplyCap, borrowCap, debtCeiling } = useAssetCaps();
  const [currentMarket, currentNetworkConfig, currentChainId, currentMarketData] = useRootStore(
    useShallow((store) => [
      store.currentMarket,
      store.currentNetworkConfig,
      store.currentChainId,
      store.currentMarketData,
    ])
  );
  const { openFaucet } = useModalContext();

  const { bridge, name: networkName } = currentNetworkConfig;

  const assetCanBeBorrowedFromPool = user ? assetCanBeBorrowedByUser(reserve, user) : false;
  const userHasNoCollateralSupplied = user?.totalCollateralMarketReferenceCurrency === '0';
  const isolationModeBorrowDisabled = user?.isInIsolationMode && !reserve.borrowableInIsolation;
  const eModeBorrowDisabled =
    user?.isInEmode && !reserve.eModes.find((e) => e.id === user.userEmodeCategoryId);

  const isGho = displayGhoForMintableMarket({ symbol: reserve.symbol, currentMarket });

  // fun-routed assets can be supplied from any EVM asset / fiat via the funkit
  // checkout, so an empty wallet (balance / maxAmountToSupply === '0') shouldn't
  // disable the button — only a maxed supply cap does (mirrors SupplyAssetsList).
  // fun assets are never GHO, so that guard is moot for them.
  const isFunSupply = isFunSupplyAsset(currentMarket, reserve.underlyingAsset);

  return {
    disableSupplyButton: isFunSupply
      ? !!supplyCap?.isMaxed
      : balance === '0' || maxAmountToSupply === '0' || isGho,
    disableBorrowButton:
      !assetCanBeBorrowedFromPool ||
      userHasNoCollateralSupplied ||
      isolationModeBorrowDisabled ||
      eModeBorrowDisabled ||
      maxAmountToBorrow === '0',
    supplyAlerts: (
      <Stack gap={3} sx={ALERTS_SX}>
        {balance === '0' && !isGho && (
          <>
            {currentNetworkConfig.isTestnet ? (
              <Alert sx={{ width: '100%', mb: 0 }} severity="info" data-size="small">
                <Trans>
                  Your {networkName} wallet is empty. Get free test {reserve.name} at
                </Trans>{' '}
                {!currentMarketData.addresses.FAUCET ? (
                  <Button
                    variant="text"
                    href="https://faucet.circle.com/"
                    component={Link}
                    sx={{ verticalAlign: 'top' }}
                    disableRipple
                    endIcon={<ArrowUpRightIcon sx={{ width: 14, height: 14 }} />}
                  >
                    <Typography variant="caption">
                      <Trans>{networkName} Faucet</Trans>
                    </Typography>
                  </Button>
                ) : (
                  <Button
                    variant="text"
                    sx={{ verticalAlign: 'top' }}
                    onClick={() => openFaucet(reserve.underlyingAsset)}
                    disableRipple
                  >
                    <Typography variant="caption">
                      <Trans>{networkName} Faucet</Trans>
                    </Typography>
                  </Button>
                )}
              </Alert>
            ) : (
              <WalletEmptyInfo
                sx={{ mb: 0 }}
                name={networkName}
                bridge={bridge}
                chainId={currentChainId}
              />
            )}
          </>
        )}

        {maxAmountToSupply === '0' &&
          supplyCap?.determineWarningDisplay({ supplyCap, icon: false, sx: { mb: 0 } })}
        {reserve.isIsolated &&
          balance !== '0' &&
          user?.totalCollateralUSD !== '0' &&
          debtCeiling?.determineWarningDisplay({ debtCeiling, icon: false, sx: { mb: 0 } })}
      </Stack>
    ),
    borrowAlerts: (
      <Stack gap={3} sx={ALERTS_SX}>
        {(balance !== '0' || isGho) && user?.totalCollateralMarketReferenceCurrency === '0' && (
          <Alert sx={{ width: '100%', mb: 0 }} severity="info" data-size="small">
            <Trans>To borrow you need to supply any asset to be used as collateral.</Trans>
          </Alert>
        )}

        {isolationModeBorrowDisabled && (
          <Alert sx={{ width: '100%', mb: 0 }} severity="warning" data-size="small">
            <Trans>Collateral usage is limited because of Isolation mode.</Trans>
          </Alert>
        )}

        {eModeBorrowDisabled && isolationModeBorrowDisabled && (
          <Alert sx={{ width: '100%', mb: 0 }} severity="info" data-size="small">
            <Trans>
              Borrowing is unavailable because you’ve enabled Efficiency Mode (E-Mode) and Isolation
              mode. To manage E-Mode and Isolation mode visit your{' '}
              <Link href={ROUTES.dashboard}>Dashboard</Link>.
            </Trans>
          </Alert>
        )}

        {eModeBorrowDisabled && !isolationModeBorrowDisabled && (
          <Alert sx={{ width: '100%', mb: 0 }} severity="info" data-size="small">
            <Trans>
              Borrowing is unavailable because you’ve enabled Efficiency Mode (E-Mode) for{' '}
              {replaceUnderscoresWithSpaces(
                getEmodeMessage(eModes[user.userEmodeCategoryId].label)
              )}{' '}
              category. To manage E-Mode categories visit your{' '}
              <Link href={ROUTES.dashboard}>Dashboard</Link>.
            </Trans>
          </Alert>
        )}

        {!eModeBorrowDisabled && isolationModeBorrowDisabled && (
          <Alert sx={{ width: '100%', mb: 0 }} severity="info" data-size="small">
            <Trans>
              Borrowing is unavailable because you’re using Isolation mode. To manage Isolation mode
              visit your <Link href={ROUTES.dashboard}>Dashboard</Link>.
            </Trans>
          </Alert>
        )}

        {maxAmountToBorrow === '0' &&
          borrowCap?.determineWarningDisplay({ borrowCap, icon: false, sx: { mb: 0 } })}
      </Stack>
    ),
  };
};

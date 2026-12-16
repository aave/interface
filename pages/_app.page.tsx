import '/public/fonts/inter/inter.css';
import '/public/fonts/inter/inter-variable.css';
import '/src/styles/variables.css';
// Preflight must come before funkit's own styles so funkit rules win source-order ties.
import '/src/ui-config/funkit/funkitPreflight.css';
import '@funkit/connect/styles.css';

import { AaveClient, AaveProvider } from '@aave/react';
import { CacheProvider, EmotionCache } from '@emotion/react';
import { NoSsr } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ConnectKitProvider } from 'connectkit';
import { NextPage } from 'next';
import { AppProps } from 'next/app';
import dynamic from 'next/dynamic';
import Head from 'next/head';
import { ReactNode, useEffect, useState } from 'react';
import { AddressBlocked } from 'src/components/AddressBlocked';
import { Meta } from 'src/components/Meta';
import { TransactionEventHandler } from 'src/components/TransactionEventHandler';
import { GasStationProvider } from 'src/components/transactions/GasStation/GasStationProvider';
import { CowOrderToast } from 'src/components/transactions/Swap/modals/result/CowOrderToast';
import { FeatureFlagsProvider } from 'src/flags/FeatureFlagsProvider';
import { FlagOverrideReader } from 'src/flags/FlagOverrideReader';
import { LDFeatureFlagsProvider } from 'src/flags/LDFeatureFlagsProvider';
import { AppDataProvider } from 'src/hooks/app-data-provider/useAppDataProvider';
import { ComplianceProvider } from 'src/hooks/compliance/compliance';
import { ModalContextProvider } from 'src/hooks/useModal';
import { SwapOrdersTrackingProvider } from 'src/hooks/useSwapOrdersTracking';
import { Web3ContextProvider } from 'src/libs/web3-data-provider/Web3Provider';
import { useRootStore } from 'src/store/root';
import { SharedDependenciesProvider } from 'src/ui-config/SharedDependenciesProvider';
import { wagmiConfig } from 'src/ui-config/wagmiConfig';
import { SDK_ENVIRONMENT } from 'src/utils/sdkEnvironment';
import { WagmiProvider } from 'wagmi';

import createEmotionCache from '../src/createEmotionCache';
import { AppGlobalStyles } from '../src/layouts/AppGlobalStyles';
import { LanguageProvider } from '../src/libs/LanguageProvider';

const SwapModal = dynamic(() =>
  import('src/components/transactions/Swap/modals/SwapModal').then((module) => module.SwapModal)
);

const CollateralSwapModal = dynamic(() =>
  import('src/components/transactions/Swap/modals/CollateralSwapModal').then(
    (module) => module.CollateralSwapModal
  )
);

const LeverageModal = dynamic(() =>
  import('src/components/transactions/Swap/modals/LeverageModal').then(
    (module) => module.LeverageModal
  )
);

const DebtSwapModal = dynamic(() =>
  import('src/components/transactions/Swap/modals/DebtSwapModal').then(
    (module) => module.DebtSwapModal
  )
);

const BridgeModal = dynamic(() =>
  import('src/components/transactions/Bridge/BridgeModal').then((module) => module.BridgeModal)
);

// ssr: false (unlike the other modal hosts) because `@funkit/connect` is a
// client-only, ESM/browser package.
const FunkitCheckout = dynamic(
  () =>
    import('src/components/transactions/FunCheckout/FunkitCheckout').then(
      (module) => module.FunkitCheckout
    ),
  { ssr: false }
);

const BorrowModal = dynamic(() =>
  import('src/components/transactions/Borrow/BorrowModal').then((module) => module.BorrowModal)
);
const ClaimRewardsModal = dynamic(() =>
  import('src/components/transactions/ClaimRewards/ClaimRewardsModal').then(
    (module) => module.ClaimRewardsModal
  )
);
const EmodeModal = dynamic(() =>
  import('src/components/transactions/Emode/EmodeModal').then((module) => module.EmodeModal)
);
const FaucetModal = dynamic(() =>
  import('src/components/transactions/Faucet/FaucetModal').then((module) => module.FaucetModal)
);
const RepayModal = dynamic(() =>
  import('src/components/transactions/Repay/RepayModal').then((module) => module.RepayModal)
);
const SupplyModal = dynamic(() =>
  import('src/components/transactions/Supply/SupplyModal').then((module) => module.SupplyModal)
);
const WithdrawModal = dynamic(() =>
  import('src/components/transactions/Withdraw/WithdrawModal').then(
    (module) => module.WithdrawModal
  )
);
const StakingMigrateModal = dynamic(() =>
  import('src/components/transactions/StakingMigrate/StakingMigrateModal').then(
    (module) => module.StakingMigrateModal
  )
);
const CancelCowOrderModal = dynamic(() =>
  import('src/components/transactions/CancelCowOrder/CancelCowOrderModal').then(
    (module) => module.CancelCowOrderModal
  )
);
const ReadOnlyModal = dynamic(() =>
  import('src/components/WalletConnection/ReadOnlyModal').then((module) => module.ReadOnlyModal)
);
const CollateralChangeModal = dynamic(() =>
  import('src/components/transactions/CollateralChange/CollateralChangeModal').then(
    (module) => module.CollateralChangeModal
  )
);

// Client-side cache, shared for the whole session of the user in the browser.
const clientSideEmotionCache = createEmotionCache();

type NextPageWithLayout = NextPage & {
  getLayout?: (page: React.ReactElement) => React.ReactNode;
};

export const client = AaveClient.create({ environment: SDK_ENVIRONMENT });

interface MyAppProps extends AppProps {
  emotionCache?: EmotionCache;
  Component: NextPageWithLayout;
}
export default function MyApp(props: MyAppProps) {
  const { Component, emotionCache = clientSideEmotionCache, pageProps } = props;
  const getLayout = Component.getLayout ?? ((page: ReactNode) => page);
  const initializeEventsTracking = useRootStore((store) => store.initializeEventsTracking);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_AMPLITUDE_API_KEY) {
      initializeEventsTracking();
    } else {
      console.debug('no analytics tracking');
    }
  }, []);

  const cleanLocalStorage = () => {
    localStorage.removeItem('readOnlyModeAddress');
  };

  return (
    <CacheProvider value={emotionCache}>
      <Head>
        <meta name="viewport" content="initial-scale=1, width=device-width" />
      </Head>
      <Meta
        title={'Open Source Liquidity Protocol'}
        description={
          'Aave is an Open Source Protocol to create Non-Custodial Liquidity Markets to earn interest on supplying and borrowing assets with a variable interest rate. The protocol is designed for easy integration into your products and services.'
        }
        imageUrl="https://app.aave.com/aave-opengraph.png"
      />
      <NoSsr>
        <AaveProvider client={client}>
          <LanguageProvider>
            <WagmiProvider config={wagmiConfig}>
              <QueryClientProvider client={queryClient}>
                <ConnectKitProvider onDisconnect={cleanLocalStorage}>
                  <Web3ContextProvider>
                    <FeatureFlagsProvider>
                      <LDFeatureFlagsProvider>
                        <FlagOverrideReader />
                        <AppGlobalStyles>
                          <ComplianceProvider>
                            <AddressBlocked>
                              <SwapOrdersTrackingProvider>
                                <ModalContextProvider>
                                  <SharedDependenciesProvider>
                                    <AppDataProvider>
                                      <GasStationProvider>
                                        {getLayout(<Component {...pageProps} />)}
                                        <SupplyModal />
                                        <FunkitCheckout />
                                        <WithdrawModal />
                                        <BorrowModal />
                                        <RepayModal />
                                        <CollateralChangeModal />
                                        <ClaimRewardsModal />
                                        <EmodeModal />
                                        <FaucetModal />
                                        <TransactionEventHandler />
                                        <StakingMigrateModal />
                                        <BridgeModal />
                                        <ReadOnlyModal />

                                        {/* Swap Modals */}
                                        <SwapModal />
                                        <CollateralSwapModal />
                                        <LeverageModal />
                                        <DebtSwapModal />
                                        <CancelCowOrderModal />
                                        <CowOrderToast />
                                      </GasStationProvider>
                                    </AppDataProvider>
                                  </SharedDependenciesProvider>
                                </ModalContextProvider>
                              </SwapOrdersTrackingProvider>
                            </AddressBlocked>
                          </ComplianceProvider>
                        </AppGlobalStyles>
                      </LDFeatureFlagsProvider>
                    </FeatureFlagsProvider>
                  </Web3ContextProvider>
                </ConnectKitProvider>
                <ReactQueryDevtools initialIsOpen={false} />
              </QueryClientProvider>
            </WagmiProvider>
          </LanguageProvider>
        </AaveProvider>
      </NoSsr>
    </CacheProvider>
  );
}

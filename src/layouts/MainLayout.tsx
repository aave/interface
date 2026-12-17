import { Box } from '@mui/material';
import React, { ReactNode, useLayoutEffect, useRef, useState } from 'react';
import AnalyticsConsent from 'src/components/Analytics/AnalyticsConsent';
import { AndroidIcon } from 'src/components/icons/AndroidIcon';
// import { useModalContext } from 'src/hooks/useModal';
import { SupportModal } from 'src/layouts/SupportModal';
import { FORK_ENABLED, getSupportedChainIds } from 'src/utils/marketsAndNetworksConfig';

import { AppFooter } from './AppFooter';
import { AppHeader } from './AppHeader';
import { HEADER_HEIGHT } from './headerLayout';
import { LowHealthFactorBanner } from './LowHealthFactorBanner';
import TopBarNotify from './TopBarNotify';

const CHROME_SX = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  zIndex: 'appBar',
  pointerEvents: 'none',
  '& > *': { pointerEvents: 'auto' },
} as const;

const BANNER_SX = { position: 'relative', zIndex: 1 } as const;

// Shown on every supported chain. Bump bannerVersion to re-show it to users who dismissed it.
const globalCampaign = {
  notifyText: 'The Aave mobile app is now available on iOS and Android',
  customIcon: <AndroidIcon />,
  buttonText: 'Get the app',
  buttonAction: {
    type: 'url' as const,
    value: 'https://aave.com/app',
    target: '_blank' as const,
  },
  bannerVersion: 'aave-app-ios-android-v1',
};

const getCampaignConfigs = () =>
  Object.fromEntries(getSupportedChainIds().map((chainId) => [chainId, globalCampaign]));

// For defining Route specific campaigns if needed in future
const routeCampaigns = {
  // '/sgho': {
  //   notifyText: "Earn 4% higher yield on savings GHO using OKX's GHO staking vault.",
  //   buttonText: 'Learn more',
  //   buttonAction: {
  //     type: 'url' as const,
  //     value: 'https://web3.okx.com/earn/activity/aave-gho',
  //     target: '_blank' as const,
  //   },
  //   bannerVersion: 'sgho-okx-v1',
  // },
};

export function MainLayout({ children }: { children: ReactNode }) {
  const campaignConfigs = getCampaignConfigs();
  const chromeRef = useRef<HTMLDivElement>(null);
  const [chromeHeight, setChromeHeight] = useState(HEADER_HEIGHT);

  useLayoutEffect(() => {
    const chrome = chromeRef.current;
    if (!chrome) return;
    const measure = () => setChromeHeight(chrome.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(chrome);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <Box ref={chromeRef} className="mui-fixed" sx={CHROME_SX}>
        <Box sx={BANNER_SX}>
          <TopBarNotify campaigns={campaignConfigs} routeCampaigns={routeCampaigns} />
        </Box>
        <AppHeader />
      </Box>
      <Box sx={{ height: chromeHeight, flexShrink: 0 }} />
      <LowHealthFactorBanner />
      <Box component="main" sx={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        {children}
      </Box>
      <AppFooter />
      <SupportModal />
      {FORK_ENABLED ? null : <AnalyticsConsent />}
    </>
  );
}

import { Trans } from '@lingui/macro';
import { Box, keyframes, useMediaQuery, useTheme } from '@mui/material';
import AppBar from '@mui/material/AppBar';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import { SxProps, Theme } from '@mui/material/styles';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { useRouter } from 'next/router';
import { ReactNode, useEffect, useState } from 'react';
import { ArrowUpRightIcon } from 'src/components/icons/ArrowUpRightIcon';
import { CloseIcon } from 'src/components/icons/CloseIcon';
import { MarketLogo } from 'src/components/MarketSwitcher';
import { Link } from 'src/components/primitives/Link';
import { useRootStore } from 'src/store/root';
import { figVars } from 'src/utils/figmaColors';

import { TopBarSmoke, topBarSmokeHoverTarget } from './components/TopBarSmoke';

export type ButtonAction =
  | { type: 'url'; value: string; target?: '_blank' | '_self' }
  | { type: 'function'; value: () => void }
  | { type: 'route'; value: string }
  | { type: 'modal'; value: string; params?: Record<string, unknown> };

interface CampaignConfig {
  notifyText: ReactNode;
  learnMoreLink?: string | (() => void);
  buttonText?: string;
  buttonAction?: ButtonAction;
  bannerVersion: string;
  icon?: string;
  customIcon?: ReactNode;
}

interface NetworkCampaigns {
  [chainId: number]: CampaignConfig;
}
interface RouteCampaigns {
  [route: string]: CampaignConfig;
}
interface TopBarNotifyProps {
  campaigns: NetworkCampaigns;
  routeCampaigns?: RouteCampaigns;
  /**
   * Showcase/preview mode (e.g. /dev/components): force the banner visible regardless of the
   * per-chain localStorage dismissal state, skip persisting any dismissal, and fall back to the
   * first configured campaign when none matches the current chain. Never set in production.
   */
  preview?: boolean;
}

const iconBob = keyframes`
  0% {
    translate: 0 0.0625rem;
  }
  100% {
    translate: 0 -0.0625rem;
  }
`;

const iconSway = keyframes`
  0% {
    rotate: -1.5deg;
  }
  100% {
    rotate: 1.5deg;
  }
`;

const iconFloatSx = {
  display: 'inline-flex',
  animation: `${iconBob} 3.2s ease-in-out infinite alternate, ${iconSway} 4.6s ease-in-out -2.3s infinite alternate`,
} as const;

export default function TopBarNotify({
  campaigns,
  routeCampaigns,
  preview = false,
}: TopBarNotifyProps) {
  const { breakpoints } = useTheme();
  const sm = useMediaQuery(breakpoints.down('sm'));
  const router = useRouter();

  const currentChainId = useRootStore((store) => store.currentChainId);
  const mobileDrawerOpen = useRootStore((state) => state.mobileDrawerOpen);

  const getCurrentCampaign = (): CampaignConfig | null => {
    return campaigns[currentChainId] || null;
  };

  const currentCampaign =
    routeCampaigns?.[router.pathname] ??
    getCurrentCampaign() ??
    (preview ? Object.values(campaigns)[0] ?? null : null);

  const [showWarning, setShowWarning] = useState(() => {
    if (!currentCampaign) return false;
    if (preview) return true;

    const storedBannerVersion = localStorage.getItem(`bannerVersion_${currentChainId}`);
    const warningBarOpen = localStorage.getItem(`warningBarOpen_${currentChainId}`);

    if (storedBannerVersion !== currentCampaign.bannerVersion) {
      return true;
    }

    return warningBarOpen !== 'false';
  });

  useEffect(() => {
    if (!currentCampaign || preview) return;

    const storedBannerVersion = localStorage.getItem(`bannerVersion_${currentChainId}`);

    if (storedBannerVersion !== currentCampaign.bannerVersion) {
      localStorage.setItem(`bannerVersion_${currentChainId}`, currentCampaign.bannerVersion);
      localStorage.setItem(`warningBarOpen_${currentChainId}`, 'true');
      setShowWarning(true);
    }
  }, [currentCampaign, currentChainId, preview]);

  // If no campaign is configured for the current network, don't show anything
  if (!currentCampaign) {
    return null;
  }

  const handleClose = () => {
    if (!preview) {
      localStorage.setItem(`warningBarOpen_${currentChainId}`, 'false');
    }
    setShowWarning(false);
  };

  const handleButtonAction = () => {
    if (!currentCampaign.buttonAction) return;

    switch (currentCampaign.buttonAction.type) {
      case 'url':
        if (currentCampaign.buttonAction.target === '_blank') {
          window.open(currentCampaign.buttonAction.value, '_blank');
        } else {
          window.location.href = currentCampaign.buttonAction.value;
        }
        break;
      case 'function':
        currentCampaign.buttonAction.value();
        break;
      case 'route':
        router.push(currentCampaign.buttonAction.value);
        break;
      // case 'modal':
      //   console.log(
      //     'Modal action:',
      //     currentCampaign.buttonAction.value,
      //     currentCampaign.buttonAction.params
      //   );
      // break;
    }
  };

  // Note: hide warnings when mobile menu is open
  if (mobileDrawerOpen && !preview) return null;

  // Resolve the single call-to-action. A URL action becomes a real external <Link> (proper anchor
  // semantics; the primitive adds target=_blank + rel=noopener); any other action type — or a
  // function-style learnMoreLink — falls back to a click handler.
  const { buttonAction, learnMoreLink } = currentCampaign;
  const ctaHref =
    buttonAction?.type === 'url'
      ? buttonAction.value
      : typeof learnMoreLink === 'string'
      ? learnMoreLink
      : undefined;
  const ctaOnClick =
    buttonAction && buttonAction.type !== 'url'
      ? handleButtonAction
      : typeof learnMoreLink === 'function'
      ? learnMoreLink
      : undefined;
  const ctaLabel = currentCampaign.buttonText ?? 'Learn more';
  const showCta = Boolean(ctaHref || ctaOnClick);

  // "Learn more" text link — purple-1, H5 type, with the arrow 0.25rem after the label. Shared
  // by both the <Link> (URL) and <Button> (handler) render paths.
  const ctaSx: SxProps<Theme> = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    minWidth: 'auto',
    p: 0,
    color: 'purple-1',
    fontSize: '0.875rem',
    fontWeight: 500,
    lineHeight: '1.125rem',
    letterSpacing: 0,
    textTransform: 'none',
    textDecoration: 'underline',
    textDecorationColor: 'transparent',
    transition: 'text-decoration-color 100ms ease',
    '&:hover': { textDecorationColor: 'inherit', backgroundColor: 'transparent' },
  };

  // Label + trailing arrow, shared by the <Link> (URL) and <Button> (handler) render paths.
  const ctaInner = (
    <>
      <Trans>{ctaLabel}</Trans>
      <ArrowUpRightIcon sx={{ fontSize: '1rem' }} />
    </>
  );

  if (showWarning) {
    return (
      <AppBar
        component="header"
        position="static"
        className={topBarSmokeHoverTarget}
        sx={{
          bgcolor: 'bg-1',
          '&&': {
            backgroundImage: `linear-gradient(180deg, transparent 0%, ${figVars['top-bar-purple']} 100%)`,
          },
          color: 'fg-1',
          borderRadius: 0,
          boxShadow: `inset 0px -1px 0px ${figVars['border-0']}`,
        }}
      >
        <Toolbar
          variant="dense"
          sx={{
            position: 'relative',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignItems: 'center',
            columnGap: '0.5rem',
            rowGap: '0.125rem',
            width: '100%',
            px: 6,
            py: 3,
            isolation: 'isolate',
          }}
        >
          <TopBarSmoke />

          <Typography
            component="div"
            variant="base"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.375rem',
              textAlign: 'center',
              color: 'fg-1',
            }}
          >
            {currentCampaign.customIcon ? (
              <>
                <TopBarSmoke variant="icon" />
                <Box component="span" sx={iconFloatSx}>
                  {currentCampaign.customIcon}
                </Box>
              </>
            ) : null}

            <Trans>{currentCampaign.notifyText}</Trans>

            {currentCampaign.icon && !sm ? (
              <MarketLogo sx={{ ml: 2 }} size={28} logo={currentCampaign.icon} />
            ) : null}
          </Typography>

          {showCta ? (
            ctaHref ? (
              <Link href={ctaHref} sx={ctaSx}>
                {ctaInner}
              </Link>
            ) : (
              <Button onClick={ctaOnClick} disableRipple sx={ctaSx}>
                {ctaInner}
              </Button>
            )
          ) : null}

          <IconButton
            onClick={handleClose}
            aria-label="Dismiss notification"
            sx={{
              position: 'absolute',
              right: '0.75rem',
              top: '50%',
              mt: '-0.625rem',
              p: 0,
              color: 'fg-chevron',
            }}
          >
            <CloseIcon sx={{ fontSize: '1.25rem' }} />
          </IconButton>
        </Toolbar>
      </AppBar>
    );
  }
  return null;
}

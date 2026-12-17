import { Box, Typography } from '@mui/material';
import AnalyticsBanner from 'src/components/Analytics/AnalyticsConsent';
import { AndroidIcon } from 'src/components/icons/AndroidIcon';
import { topBarSmokeGradients } from 'src/layouts/components/TopBarSmoke';
import TopBarNotify from 'src/layouts/TopBarNotify';
import { SavingsGhoBanner } from 'src/modules/markets/Gho/GhoBanner';
import { figVars } from 'src/utils/figmaColors';

import { Section } from '../Section';
import { Specimen } from '../Specimen';

// Mainnet-keyed mock campaign so the (preview) top-bar banner always has content to render,
// independent of the store's current chain — TopBarNotify's preview mode also falls back to the
// first campaign here if the active chain doesn't match.
const PREVIEW_CAMPAIGNS = {
  1: {
    notifyText: 'Aave V4 is now live on Ethereum mainnet.',
    buttonText: 'Try it out',
    buttonAction: {
      type: 'url' as const,
      value: 'https://pro.aave.com',
      target: '_blank' as const,
    },
    bannerVersion: 'showcase',
  },
};

const ANDROID_CAMPAIGNS = {
  1: {
    notifyText: 'The Aave mobile app is now available on Android',
    customIcon: <AndroidIcon />,
    buttonText: 'Learn more',
    buttonAction: {
      type: 'url' as const,
      value: 'https://aave.com/app',
      target: '_blank' as const,
    },
    bannerVersion: 'showcase-android',
  },
};

const SMOKE_SHAPES = [
  { name: 'Wisp', gradient: 'smoke', fill: 'soft', width: 25, height: 3.75 },
  { name: 'Gas ball', gradient: 'smoke', fill: 'soft', width: 7.5, height: 4.25 },
  { name: 'Plume puff', gradient: 'halo', fill: 'soft', width: 4, height: 2.875 },
  { name: 'Halo puff', gradient: 'halo', fill: 'soft', width: 2.5, height: 2.5 },
  { name: 'Halo', gradient: 'haloCore', fill: 'flat', width: 3, height: 3 },
  { name: 'Hover glow', gradient: 'haloCore', fill: 'flat', width: 3.5, height: 4 },
] as const;

const checkerboard = `repeating-conic-gradient(color-mix(in srgb, ${figVars['fg-1']} 9%, transparent) 0% 25%, transparent 0% 50%)`;

/**
 * Live gallery of the app's page-level banners. The two normally state-gated banners
 * (`TopBarNotify`, `AnalyticsBanner`) are rendered in `preview` mode so they always show and don't
 * read/mutate real dismissal or consent state; `SavingsGhoBanner` renders live off app context.
 *
 * The Specimen stage is a flex row (children size to content), so each banner is wrapped in a
 * full-width box to make it span the stage the way it does its real page.
 */
export const BannersSection = () => (
  <Section
    title="Banners"
    description="Page-level promotional, announcement, and consent banners from across the app."
  >
    <Specimen label="sGHO markets banner — SavingsGhoBanner (default)" fullWidth>
      <Box sx={{ width: '100%' }}>
        <SavingsGhoBanner hasLegacyPositionOverride={false} />
      </Box>
    </Specimen>
    <Specimen label="sGHO markets banner — SavingsGhoBanner (legacy stkGHO holder)" fullWidth>
      <Box sx={{ width: '100%' }}>
        <SavingsGhoBanner hasLegacyPositionOverride />
      </Box>
    </Specimen>
    <Specimen label="V4 top-bar announcement — TopBarNotify" fullWidth>
      <Box sx={{ width: '100%' }}>
        <TopBarNotify preview campaigns={PREVIEW_CAMPAIGNS} />
      </Box>
    </Specimen>
    <Specimen label="Android app campaign — TopBarNotify (icon gas, float, hover glow)" fullWidth>
      <Box sx={{ width: '100%' }}>
        <TopBarNotify preview campaigns={ANDROID_CAMPAIGNS} />
      </Box>
    </Specimen>
    <Specimen label="TopBarNotify smoke — gas shapes as rendered, dashed line = box" fullWidth>
      {SMOKE_SHAPES.map(({ name, gradient, fill, width, height }) => (
        <Box key={name} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box
            sx={{
              display: 'grid',
              placeItems: 'center',
              p: '1.5rem',
              borderRadius: '0.75rem',
              bgcolor: 'bg-1',
              backgroundImage: checkerboard,
              backgroundSize: '1rem 1rem',
              backgroundPosition: '50%',
            }}
          >
            <Box
              component="span"
              className={topBarSmokeGradients[gradient]}
              sx={{
                display: 'block',
                width: `${width}rem`,
                height: `${height}rem`,
                outline: `1px dashed ${figVars['border-2']}`,
              }}
            />
          </Box>
          <Typography variant="caption" color="fg-2">
            {name} · {fill} radial gradient · {width}×{height}rem
          </Typography>
        </Box>
      ))}
    </Specimen>
    <Specimen label="Analytics consent — AnalyticsBanner" fullWidth>
      <Box sx={{ width: '100%' }}>
        <AnalyticsBanner preview />
      </Box>
    </Specimen>
  </Section>
);

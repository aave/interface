import { Theme } from '@mui/material';
import { SystemStyleObject } from '@mui/system';
import { figVars } from 'src/utils/figmaColors';
import { darkScheme } from 'src/utils/theme';

/** The page band surface (light bg-3 / dark bg-1), for anything that must sit flush with the band. */
export const pageBandSurfaceSx: SystemStyleObject<Theme> = {
  bgcolor: 'bg-3',
  ...darkScheme({ backgroundColor: figVars['bg-1'] }),
};

/**
 * The outer band shared by the two page-header components (`PageHeader` and `TopInfoPanel`):
 * vertical rhythm, ink colour, surface, and the bottom hairline. Defined once so the two can't
 * drift — they have twice been edited in lockstep.
 */
export const pageBandSx: SystemStyleObject<Theme> = {
  pt: { xs: 10, md: 12 },
  pb: { xs: 10, md: 12 },
  color: 'fg-1',
  boxShadow: `0px 1px 0px ${figVars['border-0']}`,
  ...pageBandSurfaceSx,
};

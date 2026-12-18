import { t, Trans } from '@lingui/macro';
import {
  Box,
  Button,
  ButtonBase,
  Divider,
  FormControlLabel,
  Popover,
  Switch,
  Typography,
} from '@mui/material';
import { Fragment, ReactNode, useState } from 'react';
import { ManageIcon } from 'src/components/icons/ManageIcon';
import { TextWithTooltip } from 'src/components/TextWithTooltip';
import { figVars } from 'src/utils/figmaColors';

export interface DisplaySetting {
  key: string;
  label: ReactNode;
  ariaLabel: string;
  tooltip?: ReactNode;
  checked: boolean;
  onChange: (value: boolean) => void;
}

interface DisplaySettingsMenuProps {
  /** Each inner array is a section; sections are split by a divider. Empty sections are skipped. */
  sections: DisplaySetting[][];
  onReset: () => void;
  /** Disables Reset while every setting is already at its default. */
  isDefault: boolean;
  /**
   * `inline` sits in a line of text, such as a section's heading: a bare icon for the trigger and
   * quieter, tighter rows.
   */
  variant?: 'button' | 'inline';
}

// Panel geometry mirrors Aave Pro's Display dropdown.
const PANEL_INSET = '0.3125rem';
const ROW_INSET = '0.375rem';

/** Icon button opening a "Display" panel of switches, with a Reset on its heading. */
export const DisplaySettingsMenu = ({
  sections,
  onReset,
  isDefault,
  variant = 'button',
}: DisplaySettingsMenuProps) => {
  const inline = variant === 'inline';
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const open = Boolean(anchorEl);
  const visibleSections = sections.filter((section) => section.length > 0);

  if (visibleSections.length === 0) return null;

  return (
    <>
      {inline ? (
        <ButtonBase
          onClick={(event) => setAnchorEl(event.currentTarget)}
          aria-label={t`Display settings`}
          aria-haspopup="true"
          aria-expanded={open}
          sx={{
            flexShrink: 0,
            borderRadius: '0.25rem',
            color: open ? 'fg-1' : 'fg-3',
            '&:hover, &.Mui-focusVisible': { color: 'fg-1' },
            '& path': { strokeWidth: 1.25 },
          }}
        >
          <ManageIcon sx={{ fontSize: 20 }} />
        </ButtonBase>
      ) : (
        <Button
          variant="outlined"
          onClick={(event) => setAnchorEl(event.currentTarget)}
          aria-label={t`Display settings`}
          aria-haspopup="true"
          aria-expanded={open}
          sx={{
            width: '36px',
            px: 0,
            flexShrink: 0,
            color: open ? 'fg-1' : 'fg-3',
            '&:hover': { color: 'fg-1' },
          }}
        >
          <ManageIcon sx={{ fontSize: 20 }} />
        </Button>
      )}

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            variant: 'outlined',
            sx: {
              width: '16.625rem',
              mt: '8px',
              p: PANEL_INSET,
              borderRadius: '0.75rem',
              ...(inline && {
                width: '17.125rem',
                border: 0,
                bgcolor: 'bg-3',
                backgroundImage: 'none',
                boxShadow: `0 0 0 1px ${figVars['shadow-stroke-1']}, 0 16px 32px 0 ${figVars['shadow-high']}`,
              }),
            },
          },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 4,
            p: `${ROW_INSET} ${ROW_INSET} 0.25rem`,
            mb: PANEL_INSET,
            color: 'fg-4',
            fontSize: '0.6875rem',
            fontWeight: 600,
            lineHeight: 1.2,
            textTransform: 'uppercase',
          }}
        >
          <Trans>Display</Trans>
          <ButtonBase
            onClick={onReset}
            disabled={isDefault}
            sx={{
              font: 'inherit',
              textTransform: 'inherit',
              color: 'fg-2',
              '&:hover, &.Mui-focusVisible': { color: 'fg-1' },
              '&.Mui-disabled': { color: 'fg-4' },
            }}
          >
            <Trans>Reset</Trans>
          </ButtonBase>
        </Box>

        {visibleSections.map((section, index) => (
          <Fragment key={section[0].key}>
            {index > 0 && <Divider sx={{ my: PANEL_INSET }} />}
            {section.map((setting) => (
              <FormControlLabel
                key={setting.key}
                labelPlacement="start"
                control={
                  <Switch
                    checked={setting.checked}
                    onChange={(event) => setting.onChange(event.target.checked)}
                    inputProps={{ 'aria-label': setting.ariaLabel }}
                  />
                }
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Typography
                      variant={inline ? 'base' : 'buttonM'}
                      color={inline ? 'fg-3' : 'fg-1'}
                    >
                      {setting.label}
                    </Typography>
                    {setting.tooltip && (
                      // Keeps the info icon's click from also toggling the switch via the label.
                      <Box onClick={(event) => event.preventDefault()}>
                        <TextWithTooltip iconMargin={2} iconSize={inline ? 16 : undefined}>
                          <>{setting.tooltip}</>
                        </TextWithTooltip>
                      </Box>
                    )}
                  </Box>
                }
                sx={{
                  m: 0,
                  width: '100%',
                  justifyContent: 'space-between',
                  gap: 4,
                  p: '0.5rem',
                  ...(inline && {
                    height: '2rem',
                    px: ROW_INSET,
                    py: 0,
                    '& + &': { mt: PANEL_INSET },
                  }),
                }}
              />
            ))}
          </Fragment>
        ))}
      </Popover>
    </>
  );
};

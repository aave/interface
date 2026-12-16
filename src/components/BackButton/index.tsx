import { Trans } from '@lingui/macro';
import { ButtonBase, Typography } from '@mui/material';
import { useRouter } from 'next/router';
import { ArrowLeftIcon } from 'src/components/icons/ArrowLeftIcon';

interface BackButtonProps {
  /**
   * Where to go when there is nothing to pop — a deep link, a fresh tab, or the first entry in
   * the session's history (https://github.com/vercel/next.js/discussions/34980).
   */
  fallbackHref: string;
}

/** The "← Back" affordance above a detail page's title. Owns the gap down to that title. */
export const BackButton = ({ fallbackHref }: BackButtonProps) => {
  const router = useRouter();

  return (
    <ButtonBase
      onClick={() => {
        if (history.state?.idx) router.back();
        else router.push(fallbackHref);
      }}
      sx={{ gap: '0.25rem', mb: '1.25rem', color: 'fg-3', '&:hover': { color: 'fg-1' } }}
    >
      <ArrowLeftIcon sx={{ fontSize: '1rem' }} />
      <Typography
        variant="description"
        sx={{ color: 'inherit', lineHeight: '0.875rem', letterSpacing: 0 }}
      >
        <Trans>Back</Trans>
      </Typography>
    </ButtonBase>
  );
};

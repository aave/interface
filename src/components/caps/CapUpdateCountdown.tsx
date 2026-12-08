import { Trans } from '@lingui/macro';
import { Box } from '@mui/material';
import { ReactNode, useEffect, useState } from 'react';
import { useCurrentTimestamp } from 'src/hooks/useCurrentTimestamp';
import { DynamicBorrowCap, getNextUpdateAt } from 'src/utils/dynamicBorrowCap';
import { formatDuration } from 'src/utils/formatDuration';

// Tick every second near the raise so the seconds countdown is live; otherwise
// every 15s is enough for a minute-level label.
const FAST_TICK_WINDOW_MS = 90_000;

const Highlight = ({ children }: { children: ReactNode }) => (
  <Box component="span" sx={{ color: 'fg-1', fontWeight: 500 }}>
    {children}
  </Box>
);

/**
 * When the dynamic cap next rises: "in 12 mins", "in 45 secs", or "soon" once the
 * scheduled raise is due but not yet executed.
 */
export const CapUpdateCountdown = ({ dynamicCap }: { dynamicCap: DynamicBorrowCap }) => {
  const [tickSeconds, setTickSeconds] = useState(15);
  const timestamp = useCurrentTimestamp(tickSeconds);
  const now = timestamp ? timestamp * 1000 : Date.now();
  const nextUpdateAt = getNextUpdateAt(dynamicCap);
  const remaining = nextUpdateAt === null ? null : nextUpdateAt - now;
  const wantedTick =
    remaining !== null && remaining > 0 && remaining <= FAST_TICK_WINDOW_MS ? 1 : 15;

  useEffect(() => {
    setTickSeconds(wantedTick);
  }, [wantedTick]);

  if (remaining === null) return null;
  if (remaining <= 0) {
    return (
      <Trans>
        <Highlight>soon</Highlight>
      </Trans>
    );
  }
  return (
    <Trans>
      in <Highlight>{formatDuration(remaining)}</Highlight>
    </Trans>
  );
};

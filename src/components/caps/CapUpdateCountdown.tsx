import { useEffect, useState } from 'react';
import { useCurrentTimestamp } from 'src/hooks/useCurrentTimestamp';
import { DynamicBorrowCap, getNextUpdateAt } from 'src/utils/dynamicBorrowCap';
import { formatDuration } from 'src/utils/formatDuration';

// Tick every second near the raise so the seconds countdown is live; otherwise
// every 15s is enough for a minute-level label.
const FAST_TICK_WINDOW_MS = 90_000;

/** Time left until the dynamic cap next rises, e.g. "45 secs" or "12 mins". */
export const CapUpdateCountdown = ({ dynamicCap }: { dynamicCap: DynamicBorrowCap }) => {
  const [tickSeconds, setTickSeconds] = useState(15);
  const timestamp = useCurrentTimestamp(tickSeconds);
  const now = timestamp ? timestamp * 1000 : Date.now();
  const nextUpdateAt = getNextUpdateAt(dynamicCap, now);
  const remaining = nextUpdateAt === null ? null : nextUpdateAt - now;
  const wantedTick = remaining !== null && remaining <= FAST_TICK_WINDOW_MS ? 1 : 15;

  useEffect(() => {
    setTickSeconds(wantedTick);
  }, [wantedTick]);

  if (remaining === null) return null;
  return <>{formatDuration(remaining)}</>;
};

/**
 * Short duration for cap countdowns, e.g. "45 secs", "13 mins", "2h 5m". Seconds
 * show under a minute; longer values round up to the minute.
 * Pass `adjective` for attributive use ("a 30 min delay").
 */
export const formatDuration = (ms: number, { adjective = false } = {}): string => {
  const totalSeconds = Math.max(Math.ceil(ms / 1000), 1);
  if (totalSeconds < 60) {
    return totalSeconds === 1 || adjective ? `${totalSeconds} sec` : `${totalSeconds} secs`;
  }

  const totalMinutes = Math.ceil(totalSeconds / 60);
  if (totalMinutes < 60) {
    return totalMinutes === 1 || adjective ? `${totalMinutes} min` : `${totalMinutes} mins`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
};

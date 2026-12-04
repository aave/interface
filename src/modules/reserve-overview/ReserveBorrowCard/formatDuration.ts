/**
 * Short, rounded-up duration for cap countdowns, e.g. "13 mins", "1 min", "2h 5m".
 * Pass `adjective` for attributive use ("a 30 min delay").
 */
export const formatDuration = (ms: number, { adjective = false } = {}): string => {
  const totalMinutes = Math.max(Math.ceil(ms / 60_000), 1);
  if (totalMinutes < 60) {
    return totalMinutes === 1 || adjective ? `${totalMinutes} min` : `${totalMinutes} mins`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
};

import { LeverageQuoteRange } from '../../types';

// The quote's maxSafeMultiplier is the liquidation edge; the selector stops short of it.
const SAFETY_BUFFER = 0.9;
const MAX_INNER_TICKS = 3;
const NICE_MULTIPLES = [1, 2, 2.5, 5, 10];
const LINEAR_SHARE = 0.75;
const TAIL_STEPS = 10;
const STOPS_PER_TICK = 20;
const MIN_TICK_CLEARANCE = 0.5;

/** Aave Pro's multiplier scale: linear up to the last tick, with the stretch past it compressed. */
type MultiplierScale = {
  min: number;
  max: number;
  ticks: number[];
  lastTick: number;
  lastTickPosition: number;
  stopSpacing: number;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// Two decimals, so the next stop up clears the unrounded value the backend checks against.
export const usableRange = ({ minMultiplier, maxSafeMultiplier }: LeverageQuoteRange) => ({
  min: round2(minMultiplier),
  max: Math.floor(maxSafeMultiplier * SAFETY_BUFFER * 100) / 100,
});

const niceFloor = (target: number) => {
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const multiple = [...NICE_MULTIPLES].reverse().find((m) => m * magnitude <= target) ?? 1;
  return multiple * magnitude;
};

const niceCeil = (target: number) => {
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const multiple = NICE_MULTIPLES.find((m) => m * magnitude >= target) ?? 10;
  return multiple * magnitude;
};

const narrowStep = (max: number) => (max <= 10 ? 0.25 : max <= 50 ? 0.5 : 1);

const ticksFor = (min: number, max: number, step: number) => {
  const ticks: number[] = [];
  for (let value = step; value < max; value += step) {
    if (value >= min + step * MIN_TICK_CLEARANCE) ticks.push(value);
  }
  return ticks;
};

const buildTicks = (min: number, max: number) => {
  let step = Math.max(niceCeil((max - min) / (MAX_INNER_TICKS + 1)), 1);
  let ticks = ticksFor(min, max, step);
  while (ticks.length > MAX_INNER_TICKS) {
    step = niceCeil(step * 1.01);
    ticks = ticksFor(min, max, step);
  }
  return { ticks, step };
};

export const buildScale = (max: number, min: number): MultiplierScale => {
  const { ticks, step } = buildTicks(min, max);

  if (ticks.length === 0) {
    return {
      min,
      max,
      ticks,
      lastTick: max,
      lastTickPosition: 1,
      stopSpacing: narrowStep(max),
    };
  }
  return {
    min,
    max,
    ticks,
    lastTick: ticks[ticks.length - 1],
    lastTickPosition: LINEAR_SHARE,
    stopSpacing: Math.max(niceFloor(step / STOPS_PER_TICK), 0.25),
  };
};

export const toPosition = (scale: MultiplierScale, value: number) => {
  const { min, max, lastTick, lastTickPosition } = scale;
  const v = clamp(value, min, max);
  if (v <= lastTick) {
    return lastTick === min ? 0 : ((v - min) / (lastTick - min)) * lastTickPosition;
  }
  return lastTickPosition + ((v - lastTick) / (max - lastTick)) * (1 - lastTickPosition);
};

const fromPosition = (scale: MultiplierScale, position: number) => {
  const { min, max, lastTick, lastTickPosition } = scale;
  const p = clamp(position, 0, 1);
  if (p <= lastTickPosition) {
    return min + (p / lastTickPosition) * (lastTick - min);
  }
  return lastTick + ((p - lastTickPosition) / (1 - lastTickPosition)) * (max - lastTick);
};

// Stops: the min, multiples of stopSpacing, the last tick, then up to TAIL_STEPS to the max
const grid = (scale: MultiplierScale) => {
  const first = Math.floor(scale.min / scale.stopSpacing) + 1;
  const linear = Math.max(Math.ceil(scale.lastTick / scale.stopSpacing) - first, 0);
  const lastIndex = linear + 1;
  const tail =
    scale.lastTickPosition < 1
      ? clamp(Math.floor((scale.max - scale.lastTick) * 100), 1, TAIL_STEPS)
      : 0;
  return { first, linear, lastIndex, tail, count: lastIndex + tail + 1 };
};

const valueAt = (scale: MultiplierScale, index: number) => {
  const { first, linear, lastIndex, tail } = grid(scale);
  if (index <= 0) return scale.min;
  if (index <= linear) return round2((first + index - 1) * scale.stopSpacing);
  if (index === lastIndex) return scale.lastTick;
  const step = index - lastIndex;
  if (step >= tail) return scale.max;
  return Math.min(round2(scale.lastTick + (step / tail) * (scale.max - scale.lastTick)), scale.max);
};

const indexOf = (scale: MultiplierScale, value: number) => {
  const { first, lastIndex, tail, count } = grid(scale);
  const guess =
    value <= scale.lastTick
      ? Math.round(value / scale.stopSpacing) - first + 1
      : lastIndex + Math.round(((value - scale.lastTick) / (scale.max - scale.lastTick)) * tail);
  let best = clamp(guess, 0, count - 1);
  for (const candidate of [guess - 1, guess + 1]) {
    if (candidate < 0 || candidate >= count) continue;
    if (Math.abs(valueAt(scale, candidate) - value) < Math.abs(valueAt(scale, best) - value)) {
      best = candidate;
    }
  }
  return best;
};

export const valueAtPosition = (scale: MultiplierScale, position: number) =>
  valueAt(scale, indexOf(scale, fromPosition(scale, position)));

export const stepFrom = (scale: MultiplierScale, value: number, delta: number) => {
  const { count } = grid(scale);
  return valueAt(scale, clamp(indexOf(scale, value) + delta, 0, count - 1));
};

export const formatMultiplier = (value: number) =>
  `${Number.isInteger(value) ? value : value.toFixed(2)}x`;

// To add a flag: add ONE entry to FLAGS. Types, defaults, and key mappings are derived from it.
// The flag's TypeScript type is inferred from its default value.
// Mirrors interface-v4 (apps/web-pro/src/flags/definitions.ts); keep the two in step.

type LDFlagValue = boolean | string | number | Record<string, unknown> | readonly unknown[];

interface FlagDef {
  key: string; // LaunchDarkly flag key (kebab-case)
  default: LDFlagValue; // Value before LaunchDarkly loads, and when it can't; also sets the type
  description: string; // Shown in the Vercel Flags Explorer
}

export const FLAGS = {
  v4Migration: {
    key: 'v4-migration',
    default: false,
    description:
      'V3 → V4 migration: the /migrate pages, the earn and borrow flows, and every entry point to them',
  },
} as const satisfies Record<string, FlagDef>;

// --- Everything below is derived. No manual maintenance. ---

export type FlagName = keyof typeof FLAGS;

// A literal default such as `false` would narrow the type to `false`; widen it to its primitive.
type Widen<T> = T extends boolean
  ? boolean
  : T extends string
  ? string
  : T extends number
  ? number
  : T;

export type FeatureFlags = {
  [K in FlagName]: Widen<(typeof FLAGS)[K]['default']>;
};

export const defaultFlags: FeatureFlags = Object.fromEntries(
  Object.entries(FLAGS).map(([name, def]) => [name, def.default])
) as FeatureFlags;

// LaunchDarkly key -> our property name (e.g. 'v4-migration' -> 'v4Migration')
export const ldKeyToFlagName = Object.fromEntries(
  Object.entries(FLAGS).map(([name, def]) => [def.key, name])
) as Record<string, FlagName>;

/** Type-checks a LaunchDarkly value against the expected default's type. */
export function matchesFlagType(value: unknown, defaultValue: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (Array.isArray(defaultValue)) return Array.isArray(value);
  if (defaultValue !== null && typeof defaultValue === 'object')
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  return typeof value === typeof defaultValue;
}

/** Maps LaunchDarkly values (keyed by LaunchDarkly key) onto the defaults, dropping mistyped ones. */
export function mapLDFlags(ldFlags: Record<string, unknown>): FeatureFlags {
  const mapped = { ...defaultFlags };
  for (const [ldKey, value] of Object.entries(ldFlags)) {
    const flagName = ldKeyToFlagName[ldKey];
    if (flagName && matchesFlagType(value, FLAGS[flagName].default)) {
      (mapped as Record<string, unknown>)[flagName] = value;
    }
  }
  return mapped;
}

/** Parses the `flag-overrides` cookie (keyed by LaunchDarkly key) into typed overrides. */
export function parseFlagOverrides(cookieValue: string | undefined): Partial<FeatureFlags> | null {
  if (!cookieValue) return null;
  try {
    const raw = JSON.parse(decodeURIComponent(cookieValue));
    const overrides: Partial<FeatureFlags> = {};
    for (const [key, value] of Object.entries(raw)) {
      const flagName: FlagName | undefined = ldKeyToFlagName[key];
      if (flagName && matchesFlagType(value, FLAGS[flagName].default)) {
        (overrides as Record<string, unknown>)[flagName] = value;
      }
    }
    return Object.keys(overrides).length > 0 ? overrides : null;
  } catch {
    return null;
  }
}

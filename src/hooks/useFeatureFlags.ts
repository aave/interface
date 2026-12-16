import type { FeatureFlags } from 'src/flags/definitions';
import { useFeatureFlagsContext } from 'src/flags/FeatureFlagsProvider';

export function useFeatureFlags(): FeatureFlags {
  return useFeatureFlagsContext().flags;
}

/** False until LaunchDarkly has answered or timed out; use it to avoid flashing gated UI. */
export function useFlagsReady(): boolean {
  return useFeatureFlagsContext().resolved;
}

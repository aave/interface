import { useSyncExternalStore } from 'react';
import { DisplaySettingsMenu } from 'src/components/DisplaySettingsMenu';

import { PREVIEW_DISPLAY } from '../utils/copy';

export interface PreviewDisplay {
  /** Each figure is shown before and after the migration, not only after. */
  showChanges: boolean;
  /** The V4 side counts what the wallet already holds there, not only what the migration brings. */
  includeExisting: boolean;
}

const DEFAULTS: PreviewDisplay = { showChanges: true, includeExisting: true };

// Kept for the session and shared by the earn and borrow previews: the review step swaps its
// preview for a new one on every amount, and the choice has to outlive that.
let settings = DEFAULTS;
const listeners = new Set<() => void>();

const update = (next: PreviewDisplay) => {
  settings = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const usePreviewDisplay = () =>
  useSyncExternalStore(
    subscribe,
    () => settings,
    () => DEFAULTS
  );

/** The preview's "Display" menu: how much of the before and after its cells spell out. */
export const PreviewDisplayMenu = () => {
  const display = usePreviewDisplay();

  return (
    <DisplaySettingsMenu
      variant="inline"
      isDefault={display === DEFAULTS}
      onReset={() => update(DEFAULTS)}
      sections={[
        (['showChanges', 'includeExisting'] as const).map((key) => ({
          key,
          ...PREVIEW_DISPLAY[key],
          ariaLabel: PREVIEW_DISPLAY[key].ariaLabel(),
          checked: display[key],
          onChange: (checked: boolean) => {
            const next = { ...display, [key]: checked };
            update(next.showChanges && next.includeExisting ? DEFAULTS : next);
          },
        })),
      ]}
    />
  );
};

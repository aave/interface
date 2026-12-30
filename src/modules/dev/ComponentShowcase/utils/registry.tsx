import dynamic from 'next/dynamic';
import { ComponentType } from 'react';

export interface ShowcaseSection {
  slug: string;
  label: string;
  group: string;
  Component: ComponentType;
  /** Opt out of the layout's max-width content container (e.g. full-width page banners). */
  fullBleed?: boolean;
}

// One entry per route (`/dev/components/<slug>`). Each section is lazily loaded so a
// given page only ships its own section's code — keeping every page light.
export const SHOWCASE_SECTIONS: ShowcaseSection[] = [
  {
    slug: 'colors',
    label: 'Colors',
    group: 'Foundations',
    Component: dynamic(() => import('../components/ColorsSection').then((m) => m.ColorsSection)),
  },
  {
    slug: 'typography',
    label: 'Typography',
    group: 'Foundations',
    Component: dynamic(() =>
      import('../components/TypographySection').then((m) => m.TypographySection)
    ),
  },
  {
    slug: 'icons',
    label: 'Icons',
    group: 'Foundations',
    Component: dynamic(() => import('../components/IconsSection').then((m) => m.IconsSection)),
  },
  {
    slug: 'buttons',
    label: 'Buttons',
    group: 'Inputs & actions',
    Component: dynamic(() => import('../components/ButtonsSection').then((m) => m.ButtonsSection)),
  },
  {
    slug: 'form-controls',
    label: 'Form controls',
    group: 'Inputs & actions',
    Component: dynamic(() =>
      import('../components/FormControlsSection').then((m) => m.FormControlsSection)
    ),
  },
  {
    slug: 'toggles-badges',
    label: 'Toggles & badges',
    group: 'Inputs & actions',
    Component: dynamic(() =>
      import('../components/TogglesBadgesSection').then((m) => m.TogglesBadgesSection)
    ),
  },
  {
    slug: 'feedback',
    label: 'Feedback',
    group: 'Feedback & overlays',
    Component: dynamic(() =>
      import('../components/FeedbackSection').then((m) => m.FeedbackSection)
    ),
  },
  {
    slug: 'overlays',
    label: 'Overlays & modal',
    group: 'Feedback & overlays',
    Component: dynamic(() =>
      import('../components/OverlaysSection').then((m) => m.OverlaysSection)
    ),
  },
  {
    slug: 'empty-states',
    label: 'Empty states',
    group: 'Feedback & overlays',
    Component: dynamic(() =>
      import('../components/EmptyStatesSection').then((m) => m.EmptyStatesSection)
    ),
  },
  {
    slug: 'surfaces',
    label: 'Surfaces & cards',
    group: 'Data & surfaces',
    Component: dynamic(() =>
      import('../components/SurfacesSection').then((m) => m.SurfacesSection)
    ),
  },
  {
    slug: 'data-primitives',
    label: 'Data primitives',
    group: 'Data & surfaces',
    Component: dynamic(() =>
      import('../components/DataPrimitivesSection').then((m) => m.DataPrimitivesSection)
    ),
  },
  {
    slug: 'charts',
    label: 'Charts',
    group: 'Data & surfaces',
    Component: dynamic(() => import('../components/ChartsSection').then((m) => m.ChartsSection)),
  },
  {
    slug: 'banners',
    label: 'Banners',
    group: 'Data & surfaces',
    fullBleed: true,
    Component: dynamic(() => import('../components/BannersSection').then((m) => m.BannersSection)),
  },
  {
    slug: 'tx-final-states',
    label: 'Final states',
    group: 'Transactions',
    fullBleed: true,
    Component: dynamic(() =>
      import('../components/TxFinalStatesSection').then((m) => m.TxFinalStatesSection)
    ),
  },
  {
    slug: 'leverage',
    label: 'Leverage',
    group: 'Transactions',
    fullBleed: true,
    Component: dynamic(() =>
      import('../components/LeverageSection').then((m) => m.LeverageSection)
    ),
  },
  {
    slug: 'migration-banners',
    label: 'Banners',
    group: 'Migration',
    fullBleed: true,
    Component: dynamic(() =>
      import('../components/MigrationBannersSection').then((m) => m.MigrationBannersSection)
    ),
  },
  {
    slug: 'migration-hub-cards',
    label: 'Hub cards',
    group: 'Migration',
    Component: dynamic(() =>
      import('../components/MigrationHubCardsSection').then((m) => m.MigrationHubCardsSection)
    ),
  },
  {
    slug: 'migration-hover-cards',
    label: 'Hover cards',
    group: 'Migration',
    Component: dynamic(() =>
      import('../components/MigrationHoverCardsSection').then((m) => m.MigrationHoverCardsSection)
    ),
  },
  {
    slug: 'migration-flow',
    label: 'Flow',
    group: 'Migration',
    Component: dynamic(() =>
      import('../components/MigrationFlowSection').then((m) => m.MigrationFlowSection)
    ),
  },
  {
    slug: 'migration-amount',
    label: 'Amount',
    group: 'Migration',
    Component: dynamic(() =>
      import('../components/MigrationAmountSection').then((m) => m.MigrationAmountSection)
    ),
  },
  {
    slug: 'migration-preview',
    label: 'Preview',
    group: 'Migration',
    Component: dynamic(() =>
      import('../components/MigrationPreviewSection').then((m) => m.MigrationPreviewSection)
    ),
  },
  {
    slug: 'migration-transaction',
    label: 'Transaction',
    group: 'Migration',
    Component: dynamic(() =>
      import('../components/MigrationTransactionSection').then((m) => m.MigrationTransactionSection)
    ),
  },
];

// Sections grouped for the sidebar, preserving declaration order.
export const SHOWCASE_GROUPS = SHOWCASE_SECTIONS.reduce<
  { label: string; sections: ShowcaseSection[] }[]
>((groups, section) => {
  const group = groups.find((g) => g.label === section.group);
  if (group) {
    group.sections.push(section);
  } else {
    groups.push({ label: section.group, sections: [section] });
  }
  return groups;
}, []);

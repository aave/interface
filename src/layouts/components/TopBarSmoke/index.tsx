import { memo } from 'react';

import styles from './styles.module.scss';

const names = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);

const PUFFS = {
  edge: [...names('wisp', 4), ...names('particle', 16)],
  icon: [...names('plume', 3), ...names('haloPuff', 2), 'halo', 'hoverGlow'],
};

export const topBarSmokeGradients = {
  smoke: styles.smokeGradient,
  halo: styles.haloGradient,
  haloCore: styles.haloCoreGradient,
};

export const topBarSmokeHoverTarget = styles.hoverTarget;

type TopBarSmokeProps = {
  variant?: keyof typeof PUFFS;
};

export const TopBarSmoke = memo(({ variant = 'edge' }: TopBarSmokeProps) => (
  <div aria-hidden className={styles[variant]}>
    {PUFFS[variant].map((name) => (
      <span key={name} className={styles[name]} />
    ))}
  </div>
));

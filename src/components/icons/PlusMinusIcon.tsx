import { SvgIcon, SvgIconProps } from '@mui/material';
import { motion } from 'motion/react';

const TRANSITION = { duration: 0.2 } as const;

export const PlusMinusIcon = ({ open, ...rest }: SvgIconProps & { open: boolean }) => (
  <SvgIcon viewBox="0 0 18 18" fill="none" {...rest}>
    <motion.path
      d="M8.9996 3.63662V14.43662"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      initial={false}
      animate={{ rotate: open ? 90 : 0 }}
      transition={TRANSITION}
    />
    <motion.path
      d="M3.59961 9.03662H14.3996"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      initial={false}
      animate={{ rotate: open ? 90 : 0, opacity: open ? 0 : 1 }}
      transition={TRANSITION}
    />
  </SvgIcon>
);

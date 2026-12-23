import { SvgIcon, SvgIconProps } from '@mui/material';
import { useId } from 'react';

// Double chevron up, filled with the purple gradient of the leverage card.
export const LeverageIcon = (props: SvgIconProps) => {
  const gradientId = useId();

  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <defs>
        <linearGradient
          id={gradientId}
          x1="11.9896"
          y1="2.61415"
          x2="11.9896"
          y2="20.9949"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#9391FF" />
          <stop offset="1" stopColor="#6D6BD4" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradientId})`}
        d="M11.222 12.3905C11.647 11.9699 12.332 11.9699 12.7571 12.3905L19.5647 19.1288C19.9926 19.5527 19.9963 20.2437 19.5725 20.6718C19.1488 21.0997 18.4578 21.103 18.0296 20.6796L11.9895 14.7011L5.9495 20.6796C5.52141 21.1032 4.83037 21.0996 4.40653 20.6718C3.98276 20.2436 3.9863 19.5526 4.41434 19.1288L11.222 12.3905ZM11.222 2.92958C11.6471 2.5092 12.3321 2.50904 12.7571 2.92958L19.5647 9.66786C19.9928 10.0916 19.9961 10.7826 19.5725 11.2108C19.1487 11.639 18.4578 11.6425 18.0296 11.2186L11.9895 5.24013L5.9495 11.2186C5.5213 11.6425 4.83037 11.639 4.40653 11.2108C3.98275 10.7826 3.98622 10.0917 4.41434 9.66786L11.222 2.92958Z"
      />
    </SvgIcon>
  );
};

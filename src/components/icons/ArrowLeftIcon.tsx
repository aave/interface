import { SvgIcon, SvgIconProps } from '@mui/material';

export const ArrowLeftIcon = ({ sx, ...rest }: SvgIconProps) => (
  <SvgIcon
    sx={[{ fill: 'none', stroke: 'currentColor' }, ...(Array.isArray(sx) ? sx : [sx])]}
    viewBox="0 0 16 16"
    xmlns="http://www.w3.org/2000/svg"
    {...rest}
  >
    <path
      d="M12.8 8.03271L3.20005 8.03271M7.24215 4.03271L3.20005 8.03271L7.24215 12.0327"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </SvgIcon>
);

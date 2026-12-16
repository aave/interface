import { SvgIcon, SvgIconProps } from '@mui/material';

export const DynamicCapIcon = ({ sx, ...props }: SvgIconProps) => (
  <SvgIcon
    viewBox="0 0 20 20"
    sx={[{ fontSize: '1.25rem', fill: 'none' }, ...(Array.isArray(sx) ? sx : [sx])]}
    {...props}
  >
    <path
      d="M17.1875 17.8125H4.6875C3.30679 17.8125 2.1875 16.6932 2.1875 15.3125V2.8125"
      stroke="currentColor"
      strokeWidth="1.875"
      strokeLinecap="round"
    />
    <path
      d="M6.25 13.75H10C10.6904 13.75 11.25 13.1904 11.25 12.5V6.25C11.25 5.55964 11.8096 5 12.5 5H16.25"
      stroke="currentColor"
      strokeWidth="1.875"
      strokeLinecap="round"
    />
  </SvgIcon>
);

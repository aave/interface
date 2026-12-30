import { Box, Typography } from '@mui/material';
import { ReactNode } from 'react';
import { darkScheme } from 'src/utils/theme';

const CARD_SX = { display: 'flex', flexDirection: 'column', width: '14.375rem' } as const;

const LINE_SX = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '1rem',
  typography: 'h5',
  color: 'fg-1',
} as const;

const HEAD_SX = { ...LINE_SX, py: '0.625rem', px: '0.5rem' } as const;

export const BREAKDOWN_LIST_SX = {
  display: 'flex',
  flexDirection: 'column',
  m: 0,
  px: '0.25rem',
  py: 0,
  listStyle: 'none',
  borderRadius: '0.4375rem',
  bgcolor: 'bg-3',
  ...darkScheme({ bgcolor: 'bg-4' }),
} as const;

const ROW_SX = { ...LINE_SX, px: '0.25rem', py: '0.5rem' } as const;

interface BreakdownCardProps {
  title: ReactNode;
  total: ReactNode;
  rows: { id: string; label: ReactNode; value: ReactNode }[];
}

export const BreakdownCard = ({ title, total, rows }: BreakdownCardProps) => (
  <Box sx={CARD_SX}>
    <Box sx={HEAD_SX}>
      <span>{title}</span>
      {total}
    </Box>
    <Box component="ul" sx={BREAKDOWN_LIST_SX}>
      {rows.map(({ id, label, value }) => (
        <Box component="li" key={id} sx={ROW_SX}>
          <Typography variant="base" component="span" color="fg-1">
            {label}
          </Typography>
          {value}
        </Box>
      ))}
    </Box>
  </Box>
);

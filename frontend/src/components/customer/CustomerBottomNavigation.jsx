
import React from 'react';
import {
  Paper,
  ButtonBase,
  Typography,
} from '@mui/material';

import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import CleaningServicesRoundedIcon from '@mui/icons-material/CleaningServicesRounded';
import BuildRoundedIcon from '@mui/icons-material/BuildRounded';
import Face4Icon from '@mui/icons-material/Face4';
import ContentCutRoundedIcon from '@mui/icons-material/ContentCutRounded';
import AppsRoundedIcon from '@mui/icons-material/AppsRounded';

const COLORS = {
  background: '#1D2731',
  active: '#A78BFA',
  inactive: '#C5C9D1',
  activeBackground: 'rgba(167, 139, 250, 0.13)',
};

const navigationItems = [
  {
    label: 'Home',
    value: 'HOME',
    icon: HomeRoundedIcon,
  },
  {
    label: 'Cleaning',
    value: 'CLEANING',
    icon: CleaningServicesRoundedIcon,
  },
  {
    label: 'Upkeep',
    value: 'SERVICING',
    icon: BuildRoundedIcon,
  },
  {
    label: 'Salon',
    value: 'SALON',
    icon: Face4Icon,
  },
  {
    label: 'Other Services',
    value: 'OTHER',
    icon: AppsRoundedIcon,
  },
  
];

export default function CustomerBottomNavigation({
  value = 'HOME',
  onChange,
}) {
  return (
    <Paper
      component="nav"
      aria-label="Customer service navigation"
      elevation={0}
      sx={{
        display: { xs: 'grid', md: 'none' },
        gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',

        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,

        zIndex: 1100,

        borderRadius: 0,
        bgcolor: COLORS.background,
        borderTop: '1px solid rgba(255,255,255,0.10)',
        boxShadow: '0 -5px 22px rgba(15,23,42,0.16)',

        pt: 0.8,
        pb: 'calc(env(safe-area-inset-bottom, 0px) + 5px)',
        px: 0.3,
      }}
    >
      {navigationItems.map((item) => {
        const selected = value === item.value;
        const Icon = item.icon;

        return (
          <ButtonBase
            key={item.value}
            onClick={() => onChange?.(item.value)}
            aria-label={item.label.replace('\n', ' ')}
            aria-current={selected ? 'page' : undefined}
            sx={{
              minWidth: 0,
              minHeight: 55,

              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',

              gap: 0.45,
              mx: 0.15,
              px: 0.2,
              py: 0.5,

              borderRadius: 2,

              color: selected
                ? COLORS.active
                : COLORS.inactive,

              bgcolor: selected
                ? COLORS.activeBackground
                : 'transparent',

              transition: 'all 0.2s ease',

              '&:active': {
                bgcolor: COLORS.activeBackground,
              },
            }}
          >
            <Icon
              sx={{
                fontSize: 22,
                flexShrink: 0,
              }}
            />

            <Typography
              component="span"
              sx={{
                fontSize: {
                  xs: item.value === 'SERVICING' ? 8 : 9,
                  sm: 10,
                },
                fontWeight: selected ? 800 : 600,
                lineHeight: 1.2,
                textAlign: 'center',
                whiteSpace: 'pre-line',
                color: 'inherit',
                overflowWrap: 'anywhere',
              }}
            >
              {item.label}
            </Typography>
          </ButtonBase>
        );
      })}
    </Paper>
  );
}

import React, { useState } from 'react';
import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Button,
  Box,
  Chip,
  Avatar,
  Stack,
} from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import AcUnitIcon from '@mui/icons-material/AcUnit';
import CleaningServicesIcon from '@mui/icons-material/CleaningServices';
import ElectricalServicesIcon from '@mui/icons-material/ElectricalServices';
import PlumbingIcon from '@mui/icons-material/Plumbing';
import FemaleIcon from '@mui/icons-material/Female';
import HomeRepairServiceIcon from '@mui/icons-material/HomeRepairService';
import SpaIcon from '@mui/icons-material/Spa';

import ServiceDetailsDialog from './ServiceDetailsDialog';

const COLORS = {
  primary: '#4338CA',
  primaryDark: '#3730A3',
  purple: '#8B5CF6',
  soft: '#F5F3FF',
  border: '#E7E3F2',
  text: '#17172F',
  muted: '#64748B',
};

function getCategoryVisual(category = '', title = '') {
  const text = `${category} ${title}`.toLowerCase();

  if (
    text.includes('ac') ||
    text.includes('appliance') ||
    text.includes('fridge') ||
    text.includes('washing')
  ) {
    return { Icon: AcUnitIcon, color: '#0284C7', bgColor: '#E0F2FE' };
  }

  if (
    text.includes('clean') ||
    text.includes('bathroom') ||
    text.includes('kitchen') ||
    text.includes('sofa')
  ) {
    return { Icon: CleaningServicesIcon, color: '#0D9488', bgColor: '#CCFBF1' };
  }

  if (
    text.includes('electric') ||
    text.includes('mcb') ||
    text.includes('switch') ||
    text.includes('wiring')
  ) {
    return { Icon: ElectricalServicesIcon, color: '#D97706', bgColor: '#FEF3C7' };
  }

  if (
    text.includes('plumb') ||
    text.includes('pipe') ||
    text.includes('tap') ||
    text.includes('leak')
  ) {
    return { Icon: PlumbingIcon, color: '#2563EB', bgColor: '#DBEAFE' };
  }

  if (text.includes('skin') || text.includes('beauty')) {
    return { Icon: SpaIcon, color: '#7C3AED', bgColor: '#EDE9FE' };
  }

  if (text.includes('hair') || text.includes('makeup')) {
    return { Icon: FemaleIcon, color: '#7C3AED', bgColor: '#EDE9FE' };
  }

  return {
    Icon: HomeRepairServiceIcon,
    color: COLORS.primary,
    bgColor: COLORS.soft,
  };
}

export default function ServiceCard({ service, onSelectService }) {
  const { Icon, color, bgColor } = getCategoryVisual(
    service.category,
    service.title
  );

  const formattedPrice = Number(service.base_price || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const [detailsOpen, setDetailsOpen] = useState(false);

  return (
    <Card
      variant="outlined"
      sx={{
        height: '100%',
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: { xs: 2, sm: 2.5 },
        borderColor: COLORS.border,
        bgcolor: '#FFFFFF',
        overflow: 'hidden',
        transition: 'transform 150ms ease, box-shadow 150ms ease',
        '&:hover': {
          transform: { sm: 'translateY(-2px)' },
          boxShadow: { sm: '0 6px 18px rgba(67, 56, 202, 0.10)' },
          borderColor: { sm: '#C7C2F2' },
        },
      }}
    >
      <CardContent
        sx={{
          p: { xs: 1, sm: 2 },
          pb: { xs: 0.8, sm: 1.5 },
          flex: 1,
          minWidth: 0,
          '&:last-child': {
            pb: { xs: 0.8, sm: 1.5 },
          },
        }}
      >
        {/* ICON, CATEGORY AND DURATION */}
        <Box
  sx={{
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: { xs: 0.6, sm: 1 },
    minWidth: 0,
    mb: { xs: 0.8, sm: 1.5 },
  }}
>
          <Avatar
            variant="rounded"
            sx={{
              bgcolor: bgColor,
              color,
              width: { xs: 30, sm: 40 },
              height: { xs: 30, sm: 40 },
              borderRadius: { xs: 1.2, sm: 1.5 },
              flexShrink: 0,
            }}
          >
            <Icon sx={{ fontSize: { xs: 17, sm: 21 } }} />
          </Avatar>

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Chip
              label={service.category || 'Service'}
              size="small"
              variant="outlined"
              sx={{
                maxWidth: '100%',
                height: { xs: 19, sm: 23 },
                borderColor: COLORS.border,
                color: COLORS.muted,
                fontSize: { xs: 8, sm: 10 },
                fontWeight: 650,
                '& .MuiChip-label': {
                  px: { xs: 0.65, sm: 1 },
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                },
              }}
            />
          </Box>
        </Box>

        {/* SERVICE TITLE */}
        <Typography
          sx={{
            color: COLORS.text,
            fontSize: { xs: 11.5, sm: 16 },
            fontWeight: 800,
            lineHeight: 1.3,
            minHeight: { xs: 30, sm: 42 },
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            overflowWrap: 'anywhere',
          }}
        >
          {service.title}
        </Typography>

        {/* DESCRIPTION */}
        <Typography
          sx={{
            mt: { xs: 0.35, sm: 0.6 },
            color: COLORS.muted,
            fontSize: { xs: 9, sm: 12 },
            lineHeight: 1.4,
            minHeight: { xs: 25, sm: 34 },
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {service.description || 'Professional home service at your location.'}
        </Typography>

        {/* DURATION AND PRICE */}
       <Box
  sx={{
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 0.5,
    mt: { xs: 0.65, sm: 1.2 },
    pt: { xs: 0.65, sm: 1 },
    borderTop: `1px solid ${COLORS.border}`,
    minWidth: 0,
  }}
>
          {service.duration_mins ? (
            <Box
  sx={{
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0.35,
    minWidth: 0,
    color: COLORS.muted,
  }}
>
              <AccessTimeIcon sx={{ fontSize: { xs: 11, sm: 15 }, flexShrink: 0 }} />
              <Typography
                sx={{
                  fontSize: { xs: 8, sm: 11 },
                  whiteSpace: 'nowrap',
                }}
              >
                {service.duration_mins} min
              </Typography>
            </Box>
          ) : (
            <Box />
          )}

          <Typography
            sx={{
              color: COLORS.primary,
              fontSize: { xs: 11.5, sm: 16 },
              fontWeight: 850,
              whiteSpace: 'nowrap',
              textAlign: 'right',
            }}
          >
            ₹{formattedPrice}
          </Typography>
        </Box>
      </CardContent>

      {/* BOOKING ACTION */}
     <CardActions
  sx={{
    p: { xs: 0.7, sm: 1.2 },
    pt: 0,
    display: 'flex',
    gap: 0.7,
  }}
>
  <Button
    fullWidth
    variant="outlined"
    onClick={() => setDetailsOpen(true)}
    sx={{
      minWidth: 0,
      minHeight: { xs: 31, sm: 38 },
      borderRadius: 1.5,
      borderColor: COLORS.primary,
      color: COLORS.primary,
      fontSize: { xs: 9, sm: 11 },
      fontWeight: 750,
      textTransform: 'none',
      px: 0.5,
    }}
  >
    View Details
  </Button>

    {/*<Button
    fullWidth
    variant="contained"
    onClick={() => onSelectService(service)}
    sx={{
      minWidth: 0,
      minHeight: { xs: 31, sm: 38 },
      borderRadius: 1.5,
      bgcolor: COLORS.primary,
      color: '#FFFFFF',
      fontSize: { xs: 9, sm: 11 },
      fontWeight: 800,
      textTransform: 'none',
      px: 0.5,
      boxShadow: 'none',
      '&:hover': {
        bgcolor: COLORS.primaryDark,
        boxShadow: 'none',
      },
    }}
  >
    Availability
  </Button>*/}
</CardActions>

<ServiceDetailsDialog
  open={detailsOpen}
  service={service}
  onClose={() => setDetailsOpen(false)}
  onBook={onSelectService}
/>
    </Card>
  );
}

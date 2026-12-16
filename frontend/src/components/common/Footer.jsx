import React from 'react';

import {
  Box,
  Typography,
  Divider,
  Stack,
  Link,
} from '@mui/material';

import HomeRepairServiceRoundedIcon from '@mui/icons-material/HomeRepairServiceRounded';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';

const COLORS = {
  background: '#1d2731',
  surface: '#242442',
  heading: '#FFFFFF',
  text: '#C5C5D8',
  muted: '#9292AD',
  accent: '#A78BFA',
  accentSoft: 'rgba(167, 139, 250, 0.12)',
  accentBorder: 'rgba(167, 139, 250, 0.24)',
  divider: 'rgba(255,255,255,0.10)',
};

export default function Footer() {
  const sectionHeadingSx = {
    color: COLORS.heading,
    fontSize: { xs: 12.5, sm: 13.5 },
    fontWeight: 800,
    letterSpacing: 0.35,
    mb: { xs: 1.1, sm: 1.5 },
  };

  const featureSx = {
    display: 'flex',
    alignItems: 'center',
    gap: 1,
    minHeight: { xs: 25, sm: 27 },
    color: COLORS.text,
    fontSize: { xs: 11.5, sm: 12 },
    lineHeight: 1.45,
    minWidth: 0,
  };

  const contactSx = {
    display: 'flex',
    alignItems: 'center',
    gap: 1,
    minWidth: 0,
    minHeight: { xs: 25, sm: 27 },
    color: COLORS.text,
    fontSize: { xs: 12, sm: 12.5 },
    textDecoration: 'none',
    overflowWrap: 'anywhere',
    transition: 'color 0.2s ease',
    '&:hover': {
      color: COLORS.accent,
    },
  };

  return (
    <Box
      component="footer"
      sx={{
        width: '100%',
        minWidth: 0,
        mt: 'auto',
        bgcolor: COLORS.background,
        color: COLORS.text,
        pt: { xs: 3, sm: 4, md: 5 },
        pb: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
        boxSizing: 'border-box',
      }}
    >
      <Box
        sx={{
          width: '100%',
          maxWidth: 1440,
          mx: 'auto',
          px: { xs: 2, sm: 3, md: 4, lg: 5 },
          boxSizing: 'border-box',
        }}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr) minmax(0, 1fr)',
              sm: 'minmax(0, 1.35fr) minmax(0, 0.9fr) minmax(0, 1.2fr)',
              md: 'minmax(0, 1.5fr) minmax(0, 0.95fr) minmax(0, 1.2fr)',
            },
            columnGap: { xs: 2, sm: 3, md: 5 },
            rowGap: { xs: 2.5, sm: 3 },
            alignItems: 'start',
            '& > *': {
              minWidth: 0,
            },
          }}
        >
          {/* Brand */}
          <Box
            sx={{
              gridColumn: { xs: '1 / -1', sm: 'auto' },
              minWidth: 0,
            }}
          >
<Box
  sx={{
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    mb: 1.1,
  }}
>
  <Box
    sx={{
      width: 38,
      height: 38,
      flexShrink: 0,
      borderRadius: 2,
      display: 'grid',
      placeItems: 'center',
      bgcolor: COLORS.surface,
      color: COLORS.accent,
      border: `1px solid ${COLORS.accentBorder}`,
    }}
  >
    <HomeRepairServiceRoundedIcon sx={{ fontSize: 21 }} />
  </Box>

  <Typography
    sx={{
      color: COLORS.heading,
      fontWeight: 850,
      fontSize: { xs: 19, sm: 20 },
      letterSpacing: -0.5,
    }}
  >
    UrbanService
  </Typography>
</Box>

            <Typography
              sx={{
                maxWidth: 330,
                color: COLORS.text,
                fontSize: { xs: 12, sm: 12.5 },
                lineHeight: 1.7,
              }}
            >
              Local home services, delivered by trusted professionals across
              active service zones.
            </Typography>
          </Box>

          {/* Safety measures */}
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={sectionHeadingSx}>Safety Measures</Typography>

            <Stack spacing={0.55}>
              <Box sx={featureSx}>
                <VerifiedUserOutlinedIcon
                  sx={{
                    fontSize: 18,
                    color: COLORS.accent,
                    flexShrink: 0,
                          }}
                />
                <Typography sx={{ fontSize: 'inherit', lineHeight: 'inherit' }}>
                  KYC-Verified Technicians
                </Typography>
              </Box>

              <Box sx={featureSx}>
                <PaymentsOutlinedIcon
                  sx={{
                    fontSize: 18,
                    color: COLORS.accent,
                    flexShrink: 0,
                    flexShrink: 0,
                  }}
                />
                <Typography sx={{ fontSize: 'inherit', lineHeight: 'inherit' }}>
                  COD. No Advance Payment
                </Typography>
              </Box>
            </Stack>
          </Box>

          {/* Customer support */}
          <Box
            sx={{
              gridColumn: 'auto',
              minWidth: 0,
            }}
          >
            <Typography sx={sectionHeadingSx}>Customer Support</Typography>

            <Stack spacing={0.55}>
              <Link href="tel:+913340001234" sx={contactSx}>
                <PhoneOutlinedIcon
                  sx={{ color: COLORS.accent, fontSize: 18, flexShrink: 0 }}
                />
                <Typography
                  sx={{
                    minWidth: 0,
                    fontSize: 'inherit',
                    overflowWrap: 'anywhere',
                    lineHeight: 1.45,
                  }}
                >
                  +91 33 4000 1234
                </Typography>
              </Link>

              <Link href="mailto:support@urbanservice.in" sx={contactSx}>
                <EmailOutlinedIcon
                  sx={{ color: COLORS.accent, fontSize: 18, flexShrink: 0 }}
                />
                <Typography
                  sx={{
                    minWidth: 0,
                    fontSize: 'inherit',
                    overflowWrap: 'anywhere',
                    lineHeight: 1.45,
                  }}
                >
                  support@urbanservice.in
                </Typography>
              </Link>
            </Stack>
          </Box>
        </Box>

        <Divider
          sx={{
            my: { xs: 2.3, sm: 3 },
            borderColor: COLORS.divider,
          }}
        />

        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            justifyContent: 'space-between',
            alignItems: { xs: 'flex-start', sm: 'center' },
            gap: 0.6,
          }}
        >
          <Typography
            sx={{
              fontSize: 11.5,
              color: COLORS.muted,
              lineHeight: 1.7,
            }}
          >
            © {new Date().getFullYear()} UrbanService. All rights reserved.
          </Typography>

          <Typography
            sx={{
              fontSize: 11,
              color: '#8585A2',
              lineHeight: 1.7,
            }}
          >
            Quality service. Trusted professionals.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}

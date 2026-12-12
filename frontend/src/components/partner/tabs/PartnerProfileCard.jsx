
import React from 'react';
import { useState } from 'react';
import {
  Collapse,
  IconButton,
  Tooltip,
} from '@mui/material';

import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';

import {
  Paper,
  Stack,
  Box,
  Typography,
  Avatar,
  Chip,
  Switch,
  Divider,
  CircularProgress,
} from '@mui/material';

import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import HandymanOutlinedIcon from '@mui/icons-material/HandymanOutlined';
import WifiRoundedIcon from '@mui/icons-material/WifiRounded';
import WifiOffRoundedIcon from '@mui/icons-material/WifiOffRounded';

const C = {
  // Indigo + Purple theme aligned with PartnerDashboard.
  orange: '#4338CA',
  orangeDark: '#3730A3',
  orangeSoft: '#F1EDFF',
  purple: '#8B5CF6',
  purpleSoft: '#F5F3FF',
  cream: '#FAF9FF',
  charcoal: '#17172F',
  muted: '#69677D',
  border: '#E7E3F2',
  green: '#15803D',
  greenSoft: '#ECFDF3',
  red: '#DC2626',
  redSoft: '#FEF2F2',
};

// --------------------------------------------------
// INFORMATION SECTION
// --------------------------------------------------

function InfoSection({ icon, title, values, emptyText }) {
  return (
    <Box
      sx={{
        minWidth: 0,
        width: '100%',
        p: { xs: 1.1, sm: 1.6 },
        borderRadius: 2.5,
        bgcolor: C.cream,
        border: `1px solid ${C.border}`,
        boxSizing: 'border-box',
      }}
    >
      <Stack
        direction="row"
        spacing={0.8}
        sx={{
          alignItems: 'center',
          mb: 0.8,
          minWidth: 0,
        }}
      >
        <Box
          sx={{
            width: 30,
            height: 30,
            display: 'grid',
            placeItems: 'center',
            borderRadius: 2,
            bgcolor: C.orangeSoft,
            color: C.orange,
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>

        <Typography
          sx={{
            fontSize: 11,
            fontWeight: 850,
            letterSpacing: 0.6,
            color: C.muted,
            textTransform: 'uppercase',
            overflowWrap: 'anywhere',
          }}
        >
          {title}
        </Typography>
      </Stack>

      {values.length > 0 ? (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 0.7,
            minWidth: 0,
          }}
        >
          {values.map((value, index) => (
            <Chip
              key={`${value}-${index}`}
              label={value}
              size="small"
              sx={{
                height: 'auto',
                maxWidth: '100%',
                bgcolor: '#FFFFFF',
                border: `1px solid ${C.border}`,
                color: C.charcoal,
                fontWeight: 650,

                '& .MuiChip-label': {
                  whiteSpace: 'normal',
                  overflowWrap: 'anywhere',
                  py: 0.7,
                  px: 1,
                  fontSize: 10.5,
                  lineHeight: 1.3,
                },
              }}
            />
          ))}
        </Box>
      ) : (
        <Typography
          sx={{
            color: C.muted,
            fontSize: 11,
            lineHeight: 1.4,
          }}
        >
          {emptyText}
        </Typography>
      )}
    </Box>
  );
}

// --------------------------------------------------
// PARTNER PROFILE CARD
// --------------------------------------------------

export default function PartnerProfileCard({
  partner,
  onToggleOnline,
  availabilityUpdating,
}) {
  const zones = Array.isArray(partner?.assigned_zones)
    ? partner.assigned_zones
    : [];

  const skills = Array.isArray(partner?.skills)
    ? partner.skills
    : [];

  const isOnline = Boolean(partner?.is_online);

  const isVerified = partner?.kyc_status === 'VERIFIED';

  const partnerName = partner?.full_name || 'Service Partner';

  const [profileExpanded, setProfileExpanded] = useState(false);

  const initials = partnerName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <Paper
      elevation={0}
      sx={{
        width: '100%',
        minWidth: 0,
        boxSizing: 'border-box',

        p: {
          xs: 1.3,
          sm: 2.2,
          md: 2.7,
        },

        borderRadius: { xs: 3, sm: 3.5 },
        border: `1px solid ${C.border}`,
        bgcolor: '#FFFFFF',

        boxShadow: '0 8px 28px rgba(38,32,111,0.07)',

        overflow: 'hidden',
        position: 'relative',

        '&::before': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 4,
          background:
            'linear-gradient(90deg, #4338CA, #8B5CF6, #C4B5FD)',
        },
      }}
    >
      <Stack
        spacing={{ xs: 1.2, sm: 1.8 }}
        sx={{ minWidth: 0 }}
      >

        {/* PARTNER IDENTITY */}

{/* COMPACT PROFILE HEADER */}

<Stack
  direction="row"
  spacing={1.2}
  sx={{
    alignItems: 'center',
    minWidth: 0,
  }}
>
  <Avatar
    sx={{
      width: { xs: 44, sm: 52 },
      height: { xs: 44, sm: 52 },
      bgcolor: C.orangeSoft,
      color: C.orangeDark,
      fontSize: 18,
      fontWeight: 850,
      border: '2px solid #DDD6FE',
      flexShrink: 0,
    }}
  >
    {initials || 'P'}
  </Avatar>

  <Box sx={{ flex: 1, minWidth: 0 }}>
    <Typography
      sx={{
        color: C.charcoal,
        fontSize: { xs: 13, sm: 16 },
        fontWeight: 850,
        overflowWrap: 'anywhere',
      }}
    >
      {partnerName}
    </Typography>

    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 0.6,
        mt: 0.35,
      }}
    >
      <Chip
        icon={<VerifiedRoundedIcon />}
        label={isVerified ? 'KYC Verified' : 'KYC Pending'}
        size="small"
        sx={{
          height: 20,
          fontSize: 9.5,
          fontWeight: 800,
          bgcolor: isVerified ? C.greenSoft : '#FFF7ED',
          color: isVerified ? C.green : '#B45309',
          '& .MuiChip-icon': {
            color: isVerified ? C.green : '#B45309',
            fontSize: 13,
          },
        }}
      />

      <Chip
        label={isOnline ? 'Online' : 'Offline'}
        size="small"
        sx={{
          height: 20,
          fontSize: 9.5,
          fontWeight: 800,
          bgcolor: isOnline ? C.greenSoft : '#F5F5F4',
          color: isOnline ? C.green : C.muted,
        }}
      />
    </Box>
  </Box>

  <Tooltip title={profileExpanded ? 'Hide profile details' : 'View profile details'}>
    <IconButton
      onClick={() => setProfileExpanded((prev) => !prev)}
      aria-label={profileExpanded ? 'Collapse profile details' : 'Expand profile details'}
      aria-expanded={profileExpanded}
      sx={{
        width: 36,
        height: 36,
        flexShrink: 0,
        bgcolor: C.orangeSoft,
        color: C.orangeDark,
        '&:hover': {
          bgcolor: '#E9DFFF',
        },
      }}
    >
      <ExpandMoreRoundedIcon
        sx={{
          transform: profileExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
          transition: 'transform 0.25s ease',
        }}
      />
    </IconButton>
  </Tooltip>
</Stack>

      <Collapse
  in={profileExpanded}
  timeout="auto"
  unmountOnExit
>
  <Stack spacing={1.5} sx={{ pt: 1.2 }}>

    {/* ONLINE / OFFLINE CONTROL */}

        <Box
          sx={{
            p: { xs: 1, sm: 1.4 },
            borderRadius: 2.8,

            bgcolor: isOnline ? '#F0FAF3' : '#F5F3FF',

            border: `1px solid ${
              isOnline ? '#C7EAD5' : C.border
            }`,

            transition: 'background-color 0.2s ease',
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            sx={{
              alignItems: 'center',
              justifyContent: 'space-between',
              minWidth: 0,
            }}
          >
            <Stack
              direction="row"
              spacing={1.1}
              sx={{
                alignItems: 'center',
                minWidth: 0,
                flex: 1,
              }}
            >
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: 2.2,
                  display: 'grid',
                  placeItems: 'center',

                  bgcolor: isOnline ? '#D1FAE5' : '#EDE9F8',
                  color: isOnline ? C.green : C.muted,

                  flexShrink: 0,
                }}
              >
                {isOnline ? (
                  <WifiRoundedIcon />
                ) : (
                  <WifiOffRoundedIcon />
                )}
              </Box>

              <Box sx={{ minWidth: 0 }}>
                <Typography
                  sx={{
                    fontSize: { xs: 11.5, sm: 13 },
                    fontWeight: 850,
                    color: isOnline ? C.green : C.charcoal,
                    lineHeight: 1.4,
                  }}
                >
                  {isOnline ? 'You are online' : 'You are offline'}
                </Typography>

                <Typography
                  sx={{
                    fontSize: { xs: 9.5, sm: 10.5 },
                    color: C.muted,
                    lineHeight: 1.4,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {isOnline
                    ? 'Available to accept new jobs'
                    : 'New job requests are paused'}
                </Typography>
              </Box>
            </Stack>

            <Switch
              checked={isOnline}
              onChange={onToggleOnline}
              disabled={availabilityUpdating}
              color="success"
              slotProps={{
                input: {
                  'aria-label': 'Toggle online availability',
                },
              }}
              sx={{
                flexShrink: 0,
                '& .MuiSwitch-switchBase': {
                  padding: 1,
                },
                '& .MuiSwitch-thumb': {
                  boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                },
              }}
            />
          </Stack>

          {availabilityUpdating && (
            <Stack
              direction="row"
              spacing={0.8}
              sx={{
                alignItems: 'center',
                mt: 1,
              }}
            >
              <CircularProgress size={14} />

              <Typography
                sx={{
                  color: C.muted,
                  fontSize: 10,
                }}
              >
                Updating availability...
              </Typography>
            </Stack>
          )}
        </Box>
    <Divider sx={{ borderColor: C.border }} />

     {/* SERVICE INFORMATION */}

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: 'repeat(2, minmax(0, 1fr))',
            },
            gap: { xs: 0.8, sm: 1.1 },
            minWidth: 0,
          }}
        >
          <InfoSection
            icon={<LocationOnOutlinedIcon fontSize="small" />}
            title="Service Zones"
            values={zones}
            emptyText="No service zones assigned"
          />

          <InfoSection
            icon={<HandymanOutlinedIcon fontSize="small" />}
            title="Professional Skills"
            values={skills}
            emptyText="No skills listed"
          />
        </Box>
      </Stack>
</Collapse>
      </Stack>
    </Paper>
  );
}


import React, { useEffect, useMemo, useState } from 'react';

import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  FormControlLabel,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
  Avatar,
  Switch,
} from '@mui/material';

import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import HandymanOutlinedIcon from '@mui/icons-material/HandymanOutlined';
import WifiRoundedIcon from '@mui/icons-material/WifiRounded';
import WifiOffRoundedIcon from '@mui/icons-material/WifiOffRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import BuildCircleOutlinedIcon from '@mui/icons-material/BuildCircleOutlined';

const C = {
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

function InfoSection({ icon, title, values = [], emptyText }) {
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
// SERVICE PREFERENCES
// --------------------------------------------------

function ServicePreferencesSection({
  services = [],
  selectedServiceIds,
  onToggleService,
  onSave,
  onReset,
  saving = false,
  isVerified = false,
}) {
  const selectedSet = useMemo(
    () => new Set(selectedServiceIds.map(String)),
    [selectedServiceIds]
  );

  const totalServiceIds = useMemo(
    () =>
      services.reduce(
        (total, service) =>
          total + (Array.isArray(service.service_ids) ? service.service_ids.length : 0),
        0
      ),
    [services]
  );

  const selectedCount = useMemo(
    () =>
      services.filter((service) => {
        const ids = Array.isArray(service.service_ids)
          ? service.service_ids
          : [];

        return ids.length > 0 && ids.every((id) => selectedSet.has(String(id)));
      }).length,
    [services, selectedSet]
  );

  return (
    <Box
      sx={{
        border: `1px solid ${C.border}`,
        borderRadius: 2.8,
        p: { xs: 1.2, sm: 1.7 },
        bgcolor: '#FFFFFF',
        minWidth: 0,
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
        useFlexGap
        sx={{ mb: 1.2 }}
      >
        <Stack direction="row" spacing={0.9} alignItems="center">
          <Box
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2,
              display: 'grid',
              placeItems: 'center',
              bgcolor: C.orangeSoft,
              color: C.orange,
            }}
          >
            <BuildCircleOutlinedIcon fontSize="small" />
          </Box>

          <Box>
            <Typography
              sx={{
                fontSize: 12.5,
                fontWeight: 850,
                color: C.charcoal,
              }}
            >
              Service Preferences
            </Typography>
            <Typography
              sx={{
                fontSize: 10,
                color: C.muted,
              }}
            >
              Choose the services you want to receive jobs for.
            </Typography>
          </Box>
        </Stack>

        <Chip
          size="small"
          label={`${selectedCount} of ${services.length} selected`}
          sx={{
            bgcolor: C.purpleSoft,
            color: C.orangeDark,
            fontWeight: 800,
            fontSize: 10,
          }}
        />
      </Stack>

      {!isVerified && (
        <Alert
          severity="warning"
          sx={{
            mb: 1.2,
            borderRadius: 2,
            fontSize: 11,
            '& .MuiAlert-message': { fontSize: 11 },
          }}
        >
          Service preferences can be changed after your KYC verification.
        </Alert>
      )}

      {services.length === 0 ? (
        <Box
          sx={{
            p: 2,
            textAlign: 'center',
            borderRadius: 2,
            bgcolor: C.cream,
          }}
        >
          <Typography
            sx={{ fontSize: 11, color: C.muted, lineHeight: 1.5 }}
          >
            No services are currently available for your registered
            categories and assigned zones.
          </Typography>
        </Box>
      ) : (
        <>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr)',
                sm: 'repeat(2, minmax(0, 1fr))',
              },
              gap: 1,
            }}
          >
            {services.map((service) => {
              const ids = Array.isArray(service.service_ids)
                ? service.service_ids
                : [];

              const checked =
                ids.length > 0 &&
                ids.every((id) => selectedSet.has(String(id)));

              return (
                <Box
                  key={`${service.category_key}-${service.service_key}`}
                  sx={{
                    minWidth: 0,
                    border: `1px solid ${checked ? '#C4B5FD' : C.border}`,
                    borderRadius: 2,
                    bgcolor: checked ? '#FAF8FF' : '#FFFFFF',
                    transition: 'all 0.2s ease',
                    '&:hover': {
                      borderColor: '#A78BFA',
                    },
                  }}
                >
                  <FormControlLabel
                    disabled={!isVerified || saving || ids.length === 0}
                    control={
                      <Checkbox
                        checked={checked}
                        onChange={(event) =>
                          onToggleService(ids, event.target.checked)
                        }
                        size="small"
                        sx={{
                          color: C.purple,
                          '&.Mui-checked': {
                            color: C.orange,
                          },
                        }}
                      />
                    }
                    label={
                      <Box sx={{ minWidth: 0, py: 0.7 }}>
                        <Typography
                          sx={{
                            fontSize: 11.5,
                            fontWeight: 800,
                            color: C.charcoal,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {service.title}
                        </Typography>
                        <Typography
                          sx={{
                            fontSize: 9.5,
                            color: C.muted,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {service.category}
                        </Typography>
                      </Box>
                    }
                    sx={{
                      m: 0,
                      px: 0.8,
                      width: '100%',
                      alignItems: 'center',
                      '& .MuiFormControlLabel-label': {
                        flex: 1,
                        minWidth: 0,
                      },
                    }}
                  />
                </Box>
              );
            })}
          </Box>

          <Divider sx={{ my: 1.5, borderColor: C.border }} />

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            alignItems={{ xs: 'stretch', sm: 'center' }}
            justifyContent="space-between"
          >
            <Typography
              sx={{
                fontSize: 10,
                color: C.muted,
                lineHeight: 1.5,
              }}
            >
              {selectedCount} service types selected
              {totalServiceIds > services.length
                ? ` across ${totalServiceIds} service records`
                : ''}
            </Typography>

            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<RestartAltRoundedIcon />}
                onClick={onReset}
                disabled={!isVerified || saving}
                sx={{
                  borderColor: C.border,
                  color: C.muted,
                  fontSize: 10,
                  fontWeight: 750,
                  textTransform: 'none',
                  borderRadius: 2,
                }}
              >
                Reset
              </Button>

              <Button
                size="small"
                variant="contained"
                startIcon={
                  saving ? (
                    <CircularProgress size={13} color="inherit" />
                  ) : (
                    <SaveRoundedIcon />
                  )
                }
                onClick={onSave}
                disabled={!isVerified || saving}
                sx={{
                  bgcolor: C.orange,
                  color: '#FFFFFF',
                  fontSize: 10,
                  fontWeight: 800,
                  textTransform: 'none',
                  borderRadius: 2,
                  boxShadow: 'none',
                  '&:hover': {
                    bgcolor: C.orangeDark,
                    boxShadow: 'none',
                  },
                }}
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </Button>
            </Stack>
          </Stack>
        </>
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
  availabilityUpdating = false,

  servicePreferences = [],
  onSaveServicePreferences,
  servicePreferencesSaving = false,
}) {
  const zones = Array.isArray(partner?.assigned_zones)
    ? partner.assigned_zones
    : [];

  const skills = Array.isArray(partner?.skills)
    ? partner.skills
    : [];

  const services = Array.isArray(servicePreferences)
    ? servicePreferences
    : [];

  const isOnline = Boolean(partner?.is_online);
  const isVerified = partner?.kyc_status === 'VERIFIED';
  const partnerName = partner?.full_name || 'Service Partner';

  const [profileExpanded, setProfileExpanded] = useState(false);
  const [selectedServiceIds, setSelectedServiceIds] = useState([]);

 // Load only previously saved service preferences.
// Newly created services remain unselected.
useEffect(() => {
  const initialSelectedIds = services
    .filter((service) => service.is_enabled === true)
    .flatMap((service) =>
      Array.isArray(service.service_ids)
        ? service.service_ids
        : []
    )
    .map(String);

  setSelectedServiceIds([...new Set(initialSelectedIds)]);
}, [servicePreferences]);

  const initials = partnerName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  const handleToggleService = (serviceIds, checked) => {
    setSelectedServiceIds((previous) => {
      const updated = new Set(previous.map(String));

      serviceIds.forEach((id) => {
        if (checked) {
          updated.add(String(id));
        } else {
          updated.delete(String(id));
        }
      });

      return [...updated];
    });
  };

const handleResetServicePreferences = () => {
  const savedSelectedIds = services
    .filter((service) => service.is_enabled === true)
    .flatMap((service) =>
      Array.isArray(service.service_ids)
        ? service.service_ids
        : []
    )
    .map(String);

  setSelectedServiceIds([...new Set(savedSelectedIds)]);
};

  const handleSaveServicePreferences = () => {
    if (!isVerified || servicePreferencesSaving) return;

    onSaveServicePreferences?.(selectedServiceIds);
  };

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
      <Stack spacing={{ xs: 1.2, sm: 1.8 }} sx={{ minWidth: 0 }}>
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

          <Tooltip
            title={
              profileExpanded
                ? 'Hide profile details'
                : 'View profile details'
            }
          >
            <IconButton
              onClick={() => setProfileExpanded((prev) => !prev)}
              aria-label={
                profileExpanded
                  ? 'Collapse profile details'
                  : 'Expand profile details'
              }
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
                  transform: profileExpanded
                    ? 'rotate(180deg)'
                    : 'rotate(0deg)',
                  transition: 'transform 0.25s ease',
                }}
              />
            </IconButton>
          </Tooltip>
        </Stack>

        <Collapse in={profileExpanded} timeout="auto" unmountOnExit>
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

            <Divider sx={{ borderColor: C.border }} />

            {/* INDIVIDUAL SERVICE PREFERENCES */}



            <ServicePreferencesSection
              services={services}
              selectedServiceIds={selectedServiceIds}
              onToggleService={handleToggleService}
              onSave={handleSaveServicePreferences}
              onReset={handleResetServicePreferences}
              saving={servicePreferencesSaving}
              isVerified={isVerified}
            />
          </Stack>
        </Collapse>
      </Stack>
    </Paper>
  );
}

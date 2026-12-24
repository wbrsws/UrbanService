
import React, { useMemo, useState } from 'react';

import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  Paper,
  Stack,
  TextField,
  Typography,
  Tooltip,
  useMediaQuery,
  useTheme,
} from '@mui/material';

import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import PhoneRoundedIcon from '@mui/icons-material/PhoneRounded';
import EmailRoundedIcon from '@mui/icons-material/EmailRounded';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import HandymanOutlinedIcon from '@mui/icons-material/HandymanOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import WorkOutlineRoundedIcon from '@mui/icons-material/WorkOutlineRounded';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import WifiRoundedIcon from '@mui/icons-material/WifiRounded';
import WifiOffRoundedIcon from '@mui/icons-material/WifiOffRounded';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CircleOutlinedIcon from '@mui/icons-material/CircleOutlined';
import MiscellaneousServicesRoundedIcon from '@mui/icons-material/MiscellaneousServicesRounded';

// ------------------------------------------------------
// DESIGN CONSTANTS
// ------------------------------------------------------

const COLORS = {
  primary: '#5146CD',
  primaryLight: '#F0EFFF',
  background: '#F7F8FC',
  border: '#E8EAF1',
  text: '#20243A',
  secondary: '#72778B',
  success: '#16845B',
  successLight: '#EAF7F0',
  warning: '#B7791F',
  warningLight: '#FFF7E8',
  danger: '#C43D4B',
  dangerLight: '#FFF0F0',
};

const surfaceSx = {
  border: `1px solid ${COLORS.border}`,
  borderRadius: 3,
  bgcolor: '#FFFFFF',
  boxShadow: '0 2px 12px rgba(30, 35, 70, 0.035)',
};

const formatDate = (value) => {
  if (!value) return 'Not available';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Not available';

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getInitials = (name = '') => {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'P';
};

const getKycColor = (status) => {
  switch (String(status || '').toUpperCase()) {
    case 'VERIFIED':
      return {
        color: COLORS.success,
        background: COLORS.successLight,
      };

    case 'REJECTED':
      return {
        color: COLORS.danger,
        background: COLORS.dangerLight,
      };

    default:
      return {
        color: COLORS.warning,
        background: COLORS.warningLight,
      };
  }
};

// ------------------------------------------------------
// REUSABLE SECTION HEADER
// ------------------------------------------------------

function SectionHeading({ icon: Icon, title, subtitle, count }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={1.5}
      sx={{ mb: 2 }}
    >
      <Box
        sx={{
          width: 38,
          height: 38,
          borderRadius: 2,
          bgcolor: COLORS.primaryLight,
          color: COLORS.primary,
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
        }}
      >
        <Icon fontSize="small" />
      </Box>

      <Box flex={1} minWidth={0}>
        <Typography
          fontSize={14}
          fontWeight={750}
          color={COLORS.text}
        >
          {title}
        </Typography>

        {subtitle && (
          <Typography
            fontSize={11}
            color={COLORS.secondary}
            mt={0.2}
          >
            {subtitle}
          </Typography>
        )}
      </Box>

      {count !== undefined && (
        <Chip
          size="small"
          label={count}
          sx={{
            fontWeight: 700,
            bgcolor: COLORS.primaryLight,
            color: COLORS.primary,
          }}
        />
      )}
    </Stack>
  );
}

// ------------------------------------------------------
// REUSABLE INFORMATION ITEM
// ------------------------------------------------------

function ProfileInfo({ label, value, icon: Icon, href }) {
  const content = (
    <Stack
      direction="row"
      spacing={1.5}
      alignItems="center"
      sx={{
        minWidth: 0,
        p: 1.5,
        borderRadius: 2,
        bgcolor: '#F8F9FC',
        border: '1px solid #F0F1F6',
        height: '100%',
      }}
    >
      {Icon && (
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 2,
            bgcolor: '#FFFFFF',
            color: COLORS.primary,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          <Icon sx={{ fontSize: 19 }} />
        </Box>
      )}

      <Box minWidth={0} flex={1}>
        <Typography
          fontSize={10}
          fontWeight={600}
          color={COLORS.secondary}
          mb={0.4}
        >
          {label}
        </Typography>

        <Typography
          fontSize={12}
          fontWeight={650}
          color={COLORS.text}
          sx={{
            overflowWrap: 'anywhere',
            lineHeight: 1.5,
          }}
        >
          {value || 'Not available'}
        </Typography>
      </Box>
    </Stack>
  );

  if (!href || !value) return content;

  return (
    <Box
      component="a"
      href={href}
      sx={{
        textDecoration: 'none',
        color: 'inherit',
        display: 'block',
        height: '100%',
        '&:hover': {
          opacity: 0.8,
        },
      }}
    >
      {content}
    </Box>
  );
}

// ------------------------------------------------------
// STATISTIC CARD
// ------------------------------------------------------

function SummaryCard({ title, value, subtitle, icon: Icon, color, bg }) {
  return (
    <Card
      elevation={0}
      sx={{
        ...surfaceSx,
        height: '100%',
        transition: 'all .2s ease',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: '0 6px 20px rgba(30,35,70,.07)',
        },
      }}
    >
      <CardContent sx={{ p: '16px !important' }}>
        <Stack direction="row" justifyContent="space-between">
          <Box minWidth={0}>
            <Typography
              fontSize={11}
              fontWeight={650}
              color={COLORS.secondary}
            >
              {title}
            </Typography>

            <Typography
              fontSize={27}
              fontWeight={800}
              color={COLORS.text}
              lineHeight={1.4}
              mt={0.5}
            >
              {value}
            </Typography>

            <Typography
              fontSize={10}
              color={COLORS.secondary}
              mt={0.4}
            >
              {subtitle}
            </Typography>
          </Box>

          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: 2.5,
              bgcolor: bg,
              color,
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <Icon />
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

// ------------------------------------------------------
// PARTNER PROFILE DIALOG
// ------------------------------------------------------

function PartnerProfileDialog({
  partner,
  services = [],
  zones = [],
  onClose,
}) {
  const theme = useTheme();

  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));

  const partnerServices = useMemo(() => {
    if (!partner) return [];

    return services.filter(
      (service) =>
        Number(service.partner_id) === Number(partner.id)
    );
  }, [partner, services]);

  const partnerZones = useMemo(() => {
    if (!partner) return [];

    return (partner.zone_ids || [])
      .map((id) =>
        zones.find((zone) => Number(zone.id) === Number(id))
      )
      .filter(Boolean);
  }, [partner, zones]);

  if (!partner) return null;

  const kyc = getKycColor(partner.kyc_status);

  const wallet = Number(partner.wallet_balance || 0);

  return (
    <Dialog
      open={Boolean(partner)}
      onClose={onClose}
      fullWidth
      maxWidth="lg"
      fullScreen={fullScreen}
      scroll="paper"
      PaperProps={{
        sx: {
          borderRadius: { xs: 0, sm: 3 },
          overflow: 'hidden',
          maxHeight: { sm: '92vh' },
          bgcolor: COLORS.background,
        },
      }}
    >
      {/* Dialog Header */}

      <DialogTitle
        sx={{
          px: { xs: 2, sm: 3 },
          py: 1.8,
          bgcolor: '#FFFFFF',
          borderBottom: `1px solid ${COLORS.border}`,
          position: 'sticky',
          top: 0,
          zIndex: 2,
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
        >
          <Box>
            <Typography
              fontSize={16}
              fontWeight={800}
              color={COLORS.text}
            >
              Partner Profile
            </Typography>

            <Typography
              fontSize={11}
              color={COLORS.secondary}
            >
              Complete partner information and service details
            </Typography>
          </Box>

          <Tooltip title="Close profile">
            <IconButton
              onClick={onClose}
              sx={{
                bgcolor: '#F3F4F8',
                '&:hover': { bgcolor: '#E8E9F1' },
              }}
            >
              <CloseRoundedIcon />
            </IconButton>
          </Tooltip>
        </Stack>
      </DialogTitle>

      <DialogContent
        sx={{
          p: { xs: 1.5, sm: 2.5, md: 3 },
        }}
      >
        <Stack spacing={2.5}>

          {/* HERO PROFILE */}

          <Paper
            elevation={0}
            sx={{
              borderRadius: 3,
              overflow: 'hidden',
              border: `1px solid ${COLORS.border}`,
              bgcolor: '#FFFFFF',
            }}
          >
            <Box
              sx={{
                height: 5,
                background:
                  'linear-gradient(90deg, #5146CD, #9487F4, #C5B9FF)',
              }}
            />

            <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                spacing={2}
              >
                <Avatar
                  sx={{
                    width: 72,
                    height: 72,
                    fontSize: 24,
                    fontWeight: 800,
                    bgcolor: COLORS.primaryLight,
                    color: COLORS.primary,
                    border: '3px solid #FFFFFF',
                    boxShadow: '0 0 0 1px #E5E3FC',
                  }}
                >
                  {getInitials(partner.full_name)}
                </Avatar>

                <Box flex={1} minWidth={0}>
                  <Typography
                    fontSize={{ xs: 18, sm: 21 }}
                    fontWeight={800}
                    color={COLORS.text}
                  >
                    {partner.full_name || 'Partner'}
                  </Typography>

                  <Typography
                    fontSize={12}
                    color={COLORS.secondary}
                    mt={0.4}
                  >
                    Partner ID: #{partner.id}
                    {'  '}•{'  '}
                    User ID: {partner.user_id || '—'}
                  </Typography>

                  <Stack
                    direction="row"
                    flexWrap="wrap"
                    gap={0.8}
                    mt={1.3}
                  >
                    <Chip
                      size="small"
                      icon={<VerifiedOutlinedIcon />}
                      label={partner.kyc_status || 'PENDING'}
                      sx={{
                        bgcolor: kyc.background,
                        color: kyc.color,
                        fontWeight: 750,
                        fontSize: 10,
                        '& .MuiChip-icon': { color: 'inherit' },
                      }}
                    />

                    <Chip
                      size="small"
                      icon={
                        partner.is_online
                          ? <WifiRoundedIcon />
                          : <WifiOffRoundedIcon />
                      }
                      label={partner.is_online ? 'Online' : 'Offline'}
                      sx={{
                        bgcolor: partner.is_online
                          ? COLORS.successLight
                          : '#F0F1F4',
                        color: partner.is_online
                          ? COLORS.success
                          : COLORS.secondary,
                        fontWeight: 750,
                        fontSize: 10,
                        '& .MuiChip-icon': { color: 'inherit' },
                      }}
                    />
                  </Stack>
                </Box>

                <Box
                  sx={{
                    px: 2,
                    py: 1.3,
                    borderRadius: 2,
                    bgcolor: COLORS.primaryLight,
                    minWidth: 125,
                  }}
                >
                  <Typography
                    fontSize={10}
                    color={COLORS.secondary}
                    fontWeight={600}
                  >
                    Wallet Balance
                  </Typography>

                  <Typography
                    fontSize={18}
                    fontWeight={800}
                    color={COLORS.primary}
                  >
                    ₹{wallet.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </Typography>
                </Box>
              </Stack>
            </Box>
          </Paper>

          {/* CONTACT INFORMATION */}

          <Paper elevation={0} sx={{ ...surfaceSx, p: 2.5 }}>
            <SectionHeading
              icon={PersonOutlineRoundedIcon}
              title="Contact Information"
              subtitle="Registered partner contact details"
            />

            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ProfileInfo
                  label="REGISTERED MOBILE"
                  value={partner.phone}
                  icon={PhoneRoundedIcon}
                  href={
                    partner.phone
                      ? `tel:${partner.phone}`
                      : undefined
                  }
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <ProfileInfo
                  label="REGISTERED EMAIL"
                  value={partner.email}
                  icon={EmailRoundedIcon}
                  href={
                    partner.email
                      ? `mailto:${partner.email}`
                      : undefined
                  }
                />
              </Grid>
            </Grid>
          </Paper>

          {/* PROFESSIONAL INFORMATION */}

          <Paper elevation={0} sx={{ ...surfaceSx, p: 2.5 }}>
            <SectionHeading
              icon={WorkOutlineRoundedIcon}
              title="Professional Information"
              subtitle="Experience, skills and partner earnings configuration"
            />

            <Grid container spacing={1.5}>
              <Grid size={{ xs: 6, sm: 4 }}>
                <ProfileInfo
                  label="EXPERIENCE"
                  value={
                    partner.experience_years != null
                      ? `${partner.experience_years} years`
                      : 'Not specified'
                  }
                  icon={ScheduleRoundedIcon}
                />
              </Grid>

              <Grid size={{ xs: 6, sm: 4 }}>
                <ProfileInfo
                  label="COMMISSION RATE"
                  value={
                    partner.commission_rate != null
                      ? `${partner.commission_rate}%`
                      : 'Not specified'
                  }
                  icon={AccountBalanceWalletOutlinedIcon}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 4 }}>
                <ProfileInfo
                  label="WALLET BALANCE"
                  value={`₹${wallet.toFixed(2)}`}
                  icon={AccountBalanceWalletOutlinedIcon}
                />
              </Grid>
            </Grid>

            <Divider sx={{ my: 2.5 }} />

            <Typography
              fontSize={12}
              fontWeight={750}
              color={COLORS.text}
              mb={1.3}
            >
              Professional Skills
            </Typography>

            <Stack direction="row" flexWrap="wrap" gap={1}>
              {(partner.skills || []).length > 0 ? (
                partner.skills.map((skill) => (
                  <Chip
                    key={skill}
                    icon={<HandymanOutlinedIcon />}
                    label={skill}
                    sx={{
                      bgcolor: '#F2F1FF',
                      color: '#5146CD',
                      fontWeight: 650,
                      borderRadius: 1.5,
                      '& .MuiChip-icon': {
                        color: 'inherit',
                        fontSize: 16,
                      },
                    }}
                  />
                ))
              ) : (
                <Typography fontSize={12} color="text.secondary">
                  No professional skills recorded.
                </Typography>
              )}
            </Stack>
          </Paper>

          {/* SERVICE ZONES */}

          <Paper elevation={0} sx={{ ...surfaceSx, p: 2.5 }}>
            <SectionHeading
              icon={LocationOnOutlinedIcon}
              title="Assigned Service Zones"
              subtitle="Geographical areas where the partner can accept jobs"
              count={partnerZones.length}
            />

            {partnerZones.length > 0 ? (
              <Grid container spacing={1.2}>
                {partnerZones.map((zone) => (
                  <Grid
                    key={zone.id}
                    size={{ xs: 12, sm: 6, md: 4 }}
                  >
                    <Box
                      sx={{
                        p: 1.5,
                        border: `1px solid ${COLORS.border}`,
                        borderRadius: 2,
                        bgcolor: '#FAFAFD',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.2,
                      }}
                    >
                      <LocationOnOutlinedIcon
                        sx={{ color: COLORS.primary }}
                      />

                      <Box minWidth={0}>
                        <Typography
                          fontSize={12}
                          fontWeight={700}
                          color={COLORS.text}
                        >
                          {zone.zone_name}
                        </Typography>

                        <Typography
                          fontSize={10}
                          color={COLORS.secondary}
                        >
                          {zone.city || 'Assigned service area'}
                        </Typography>
                      </Box>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            ) : (
              <Alert severity="info" variant="outlined">
                No service zones assigned.
              </Alert>
            )}
          </Paper>

          {/* SERVICE PREFERENCES */}

          <Paper elevation={0} sx={{ ...surfaceSx, p: 2.5 }}>
            <SectionHeading
              icon={MiscellaneousServicesRoundedIcon}
              title="Service Preferences"
              subtitle="Services selected by the partner for receiving bookings"
              count={partnerServices.length}
            />

            {partnerServices.length > 0 ? (
              <Grid container spacing={1.5}>
                {partnerServices.map((service) => (
                  <Grid
                    key={`${service.partner_id}-${service.service_id}`}
                    size={{ xs: 12, sm: 6, md: 4 }}
                  >
                    <Box
                      sx={{
                        height: '100%',
                        p: 1.8,
                        borderRadius: 2,
                        border: '1px solid #E6E4FA',
                        bgcolor: '#FAFAFF',
                        transition: 'all .2s ease',
                        '&:hover': {
                          borderColor: COLORS.primary,
                          bgcolor: '#F5F3FF',
                        },
                      }}
                    >
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="flex-start"
                      >
                        <Box
                          sx={{
                            width: 32,
                            height: 32,
                            borderRadius: 1.5,
                            bgcolor: '#EAE8FF',
                            color: COLORS.primary,
                            display: 'grid',
                            placeItems: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <CheckCircleRoundedIcon fontSize="small" />
                        </Box>

                        <Box flex={1} minWidth={0}>
                          <Typography
                            fontSize={12}
                            fontWeight={750}
                            color={COLORS.text}
                            lineHeight={1.5}
                          >
                            {service.service_name}
                          </Typography>

                          <Typography
                            fontSize={10}
                            color={COLORS.secondary}
                            mt={0.7}
                          >
                            {service.category}
                          </Typography>

                          <Stack
                            direction="row"
                            alignItems="center"
                            spacing={0.5}
                            mt={1}
                          >
                            <LocationOnOutlinedIcon
                              sx={{
                                fontSize: 13,
                                color: COLORS.secondary,
                              }}
                            />

                            <Typography
                              fontSize={10}
                              color={COLORS.secondary}
                            >
                              {service.zone_name}
                            </Typography>
                          </Stack>
                        </Box>
                      </Stack>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            ) : (
              <Alert severity="info" variant="outlined">
                No enabled service preferences found.
              </Alert>
            )}
          </Paper>

          {/* KYC INFORMATION */}

          <Paper elevation={0} sx={{ ...surfaceSx, p: 2.5 }}>
            <SectionHeading
              icon={BadgeOutlinedIcon}
              title="KYC & Verification"
              subtitle="Partner identity verification information"
            />

            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <ProfileInfo
                  label="PAN NUMBER"
                  value={partner.pan_number}
                  icon={BadgeOutlinedIcon}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <ProfileInfo
                  label="AADHAAR REFERENCE"
                  value={
                    partner.aadhaar_last4
                      ? `XXXX-XXXX-${partner.aadhaar_last4}`
                      : 'Not available'
                  }
                  icon={VerifiedOutlinedIcon}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <ProfileInfo
                  label="KYC DOCUMENT TYPE"
                  value={partner.kyc_doc_type}
                  icon={BadgeOutlinedIcon}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <ProfileInfo
                  label="VERIFICATION DATE"
                  value={formatDate(partner.kyc_verified_at)}
                  icon={ScheduleRoundedIcon}
                />
              </Grid>
            </Grid>
          </Paper>

          {/* FOOTER */}

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ sm: 'center' }}
            justifyContent="space-between"
            gap={1}
            sx={{ pb: 1 }}
          >
            <Typography
              fontSize={10}
              color={COLORS.secondary}
            >
              Partner ID: #{partner.id}
            </Typography>

            <Button
              variant="outlined"
              color="inherit"
              onClick={onClose}
              startIcon={<CloseRoundedIcon />}
              sx={{
                borderRadius: 2,
                fontWeight: 650,
                textTransform: 'none',
              }}
            >
              Close Profile
            </Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------
// MAIN PARTNER PROFILES TAB
// ------------------------------------------------------

export default function PartnerProfilesTab({
  partners = [],
  zones = [],
  servicePreferences = [],
}) {
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [kycFilter, setKycFilter] = useState('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState('ALL');

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [selectedPartner, setSelectedPartner] = useState(null);

  // ----------------------------------------------------
  // STATISTICS
  // ----------------------------------------------------

  const stats = useMemo(() => ({
    total: partners.length,

    verified: partners.filter(
      (p) => p.kyc_status === 'VERIFIED'
    ).length,

    online: partners.filter(
      (p) => p.is_online
    ).length,

    pending: partners.filter(
      (p) => p.kyc_status !== 'VERIFIED'
    ).length,
  }), [partners]);

  // ----------------------------------------------------
  // FILTERING
  // ----------------------------------------------------

  const filteredPartners = useMemo(() => {
    const term = search.trim().toLowerCase();

    return partners.filter((partner) => {
      const searchable = [
        partner.id,
        partner.user_id,
        partner.full_name,
        partner.phone,
        partner.email,
        ...(partner.skills || []),
      ]
        .join(' ')
        .toLowerCase();

      const matchesSearch =
        !term || searchable.includes(term);

      const matchesZone =
        zoneFilter === 'ALL' ||
        (partner.zone_ids || []).some(
          (id) => Number(id) === Number(zoneFilter)
        );

      const matchesKyc =
        kycFilter === 'ALL' ||
        (partner.kyc_status || 'PENDING') === kycFilter;

      const matchesAvailability =
        availabilityFilter === 'ALL' ||
        (availabilityFilter === 'ONLINE'
          ? Boolean(partner.is_online)
          : !partner.is_online);

      return (
        matchesSearch &&
        matchesZone &&
        matchesKyc &&
        matchesAvailability
      );
    });
  }, [
    partners,
    search,
    zoneFilter,
    kycFilter,
    availabilityFilter,
  ]);

  // ----------------------------------------------------
  // PAGINATION
  // ----------------------------------------------------

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPartners.length / pageSize)
  );

  const paginatedPartners = useMemo(() => {
    return filteredPartners.slice(
      (page - 1) * pageSize,
      page * pageSize
    );
  }, [filteredPartners, page, pageSize]);

  const resetPage = () => setPage(1);

  const clearFilters = () => {
    setSearch('');
    setZoneFilter('ALL');
    setKycFilter('ALL');
    setAvailabilityFilter('ALL');
    setPage(1);
  };

  const hasFilters =
    search ||
    zoneFilter !== 'ALL' ||
    kycFilter !== 'ALL' ||
    availabilityFilter !== 'ALL';

  // ----------------------------------------------------
  // RENDER
  // ----------------------------------------------------

  return (
    <Box
      sx={{
        width: '100%',
        maxWidth: 1500,
        mx: 'auto',
        pb: 3,
      }}
    >

      {/* PAGE INTRODUCTION */}

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ sm: 'center' }}
        spacing={1.5}
        mb={2.5}
      >
        <Box>
          <Typography
            fontSize={{ xs: 19, sm: 22 }}
            fontWeight={850}
            color={COLORS.text}
          >
            Partner Directory
          </Typography>

          <Typography
            fontSize={12}
            color={COLORS.secondary}
            mt={0.5}
          >
            Manage partner profiles, contact details and service assignments.
          </Typography>
        </Box>

        <Chip
          icon={<GroupsOutlinedIcon />}
          label={`${partners.length} Registered Partners`}
          sx={{
            width: 'fit-content',
            bgcolor: COLORS.primaryLight,
            color: COLORS.primary,
            fontWeight: 700,
            borderRadius: 2,
          }}
        />
      </Stack>

      {/* SUMMARY CARDS */}

      <Grid container spacing={1.5} mb={2.5}>
        <Grid size={{ xs: 6, sm: 6, md: 3 }}>
          <SummaryCard
            title="Total Partners"
            value={stats.total}
            subtitle="Registered partners"
            icon={GroupsOutlinedIcon}
            color="#5146CD"
            bg="#F0EFFF"
          />
        </Grid>

        <Grid size={{ xs: 6, sm: 6, md: 3 }}>
          <SummaryCard
            title="KYC Verified"
            value={stats.verified}
            subtitle="Verified profiles"
            icon={VerifiedOutlinedIcon}
            color="#16845B"
            bg="#EAF7F0"
          />
        </Grid>

        <Grid size={{ xs: 6, sm: 6, md: 3 }}>
          <SummaryCard
            title="Currently Online"
            value={stats.online}
            subtitle="Available for jobs"
            icon={WifiRoundedIcon}
            color="#16845B"
            bg="#EAF7F0"
          />
        </Grid>

        <Grid size={{ xs: 6, sm: 6, md: 3 }}>
          <SummaryCard
            title="Pending Verification"
            value={stats.pending}
            subtitle="Require KYC attention"
            icon={BadgeOutlinedIcon}
            color="#B7791F"
            bg="#FFF7E8"
          />
        </Grid>
      </Grid>

      {/* SEARCH AND FILTER PANEL */}

      <Paper
        elevation={0}
        sx={{
          ...surfaceSx,
          p: { xs: 1.5, sm: 2 },
          mb: 2,
        }}
      >
        <Stack spacing={1.7}>

          <Stack
            direction="row"
            alignItems="center"
            spacing={1}
          >
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: 2,
                bgcolor: COLORS.primaryLight,
                color: COLORS.primary,
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <TuneRoundedIcon fontSize="small" />
            </Box>

            <Box flex={1}>
              <Typography
                fontSize={13}
                fontWeight={750}
                color={COLORS.text}
              >
                Find a Partner
              </Typography>

              <Typography
                fontSize={10}
                color={COLORS.secondary}
              >
                Search and refine partner records
              </Typography>
            </Box>

            {hasFilters && (
              <Button
                size="small"
                onClick={clearFilters}
                startIcon={<RefreshRoundedIcon />}
                sx={{
                  textTransform: 'none',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                Reset
              </Button>
            )}
          </Stack>

          <TextField
            fullWidth
            size="small"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              resetPage();
            }}
            placeholder="Search by partner name, mobile, email or Partner ID..."
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon
                    sx={{ color: COLORS.secondary }}
                  />
                </InputAdornment>
              ),

              endAdornment: search && (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    onClick={() => {
                      setSearch('');
                      resetPage();
                    }}
                  >
                    <CloseRoundedIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 2,
                bgcolor: '#FAFBFD',
                fontSize: 12,
                '&.Mui-focused fieldset': {
                  borderColor: COLORS.primary,
                },
              },
            }}
          />

          <Grid container spacing={1.2}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                fullWidth
                size="small"
                label="Service Zone"
                value={zoneFilter}
                onChange={(e) => {
                  setZoneFilter(e.target.value);
                  resetPage();
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 2,
                    fontSize: 12,
                  },
                  '& .MuiInputLabel-root': {
                    fontSize: 12,
                  },
                }}
              >
                <MenuItem value="ALL">All assigned zones</MenuItem>

                {zones.map((zone) => (
                  <MenuItem
                    key={zone.id}
                    value={String(zone.id)}
                  >
                    {zone.zone_name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                fullWidth
                size="small"
                label="KYC Status"
                value={kycFilter}
                onChange={(e) => {
                  setKycFilter(e.target.value);
                  resetPage();
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 2,
                    fontSize: 12,
                  },
                  '& .MuiInputLabel-root': {
                    fontSize: 12,
                  },
                }}
              >
                <MenuItem value="ALL">All KYC statuses</MenuItem>
                <MenuItem value="VERIFIED">Verified</MenuItem>
                <MenuItem value="PENDING">Pending</MenuItem>
                <MenuItem value="REJECTED">Rejected</MenuItem>
              </TextField>
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                fullWidth
                size="small"
                label="Availability"
                value={availabilityFilter}
                onChange={(e) => {
                  setAvailabilityFilter(e.target.value);
                  resetPage();
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 2,
                    fontSize: 12,
                  },
                  '& .MuiInputLabel-root': {
                    fontSize: 12,
                  },
                }}
              >
                <MenuItem value="ALL">All partners</MenuItem>
                <MenuItem value="ONLINE">Online</MenuItem>
                <MenuItem value="OFFLINE">Offline</MenuItem>
              </TextField>
            </Grid>
          </Grid>

          <Divider />

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            spacing={0.5}

          >
            <Typography
              fontSize={11}
              color={COLORS.secondary}
            >
              Showing{' '}
              <Box
                component="span"
                sx={{ color: COLORS.text, fontWeight: 750 }}
              >
                {filteredPartners.length}
              </Box>
              {' '}of {partners.length} partners
            </Typography>

            <Typography
              fontSize={10}
              color={COLORS.secondary}
            >
              {hasFilters ? 'Filtered results' : 'All registered partners'}
            </Typography>
          </Stack>
        </Stack>
      </Paper>

      {/* PARTNER DIRECTORY */}

      <Stack spacing={1.5}>
        {paginatedPartners.map((partner) => {
          const kyc = getKycColor(partner.kyc_status);

          const serviceCount = servicePreferences.filter(
            (service) =>
              Number(service.partner_id) === Number(partner.id)
          ).length;

          return (
            <Card
              key={partner.id}
              elevation={0}
              sx={{
                ...surfaceSx,
                overflow: 'hidden',
                transition: 'all .2s ease',
                '&:hover': {
                  borderColor: '#D7D2FA',
                  boxShadow: '0 6px 22px rgba(40,35,90,.07)',
                },
              }}
            >
              <CardContent
                sx={{
                  p: { xs: 1.5, sm: 2 },
                  '&:last-child': { pb: { xs: 1.5, sm: 2 } },
                }}
              >
                <Stack
                  direction={{ xs: 'column', md: 'row' }}
                  spacing={2}
                  alignItems={{ md: 'center' }}
                  sx={{ width: '100%' }}
                >

                  {/* IDENTITY */}

                  <Stack
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    flex={1}
                    minWidth={0}
                  >
                    <Avatar
                      sx={{
                        width: 48,
                        height: 48,
                        bgcolor: COLORS.primaryLight,
                        color: COLORS.primary,
                        fontWeight: 800,
                        fontSize: 16,
                      }}
                    >
                      {getInitials(partner.full_name)}
                    </Avatar>

                    <Box minWidth={0} flex={1}>
                      <Typography
                        fontSize={14}
                        fontWeight={800}
                        color={COLORS.text}
                        noWrap
                      >
                        {partner.full_name || 'Unnamed Partner'}
                      </Typography>

                      <Typography
                        fontSize={10}
                        color={COLORS.secondary}
                        mt={0.3}
                      >
                        Partner ID: #{partner.id}
                      </Typography>

                      <Stack
                        direction="row"
                        alignItems="center"
                        gap={0.7}
                        mt={0.8}
                        flexWrap="wrap"
                      >
                        <Chip
                          size="small"
                          label={partner.kyc_status || 'PENDING'}
                          sx={{
                            height: 21,
                            fontSize: 9,
                            fontWeight: 750,
                            bgcolor: kyc.background,
                            color: kyc.color,
                          }}
                        />

                        <Chip
                          size="small"
                          icon={
                            <CircleOutlinedIcon
                              sx={{ fontSize: '8px !important' }}
                            />
                          }
                          label={partner.is_online ? 'Online' : 'Offline'}
                          sx={{
                            height: 21,
                            fontSize: 9,
                            fontWeight: 700,
                            bgcolor: partner.is_online
                              ? COLORS.successLight
                              : '#F1F2F5',
                            color: partner.is_online
                              ? COLORS.success
                              : COLORS.secondary,
                            '& .MuiChip-icon': {
                              color: 'inherit',
                              ml: 0.7,
                            },
                          }}
                        />
                      </Stack>
                    </Box>
                  </Stack>

                  {/* CONTACT */}

                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: '1fr',
                        sm: '1fr 1fr',
                        md: '1fr',
                      },
                      gap: 0.8,
                      minWidth: { md: 230 },
                      maxWidth: { md: 290 },
                    }}
                  >
                    <Stack
                      direction="row"
                      spacing={0.8}
                      alignItems="center"
                    >
                      <PhoneRoundedIcon
                        sx={{ fontSize: 15, color: COLORS.secondary }}
                      />

                      <Typography
                        fontSize={11}
                        color={COLORS.text}
                        noWrap
                      >
                        {partner.phone || 'Mobile unavailable'}
                      </Typography>
                    </Stack>

                    <Stack
                      direction="row"
                      spacing={0.8}
                      alignItems="center"
                      minWidth={0}
                    >
                      <EmailRoundedIcon
                        sx={{ fontSize: 15, color: COLORS.secondary }}
                      />

                      <Typography
                        fontSize={11}
                        color={COLORS.secondary}
                        noWrap
                      >
                        {partner.email || 'Email unavailable'}
                      </Typography>
                    </Stack>
                  </Box>

                  {/* QUICK INFORMATION */}

                  <Stack
                    direction="row"
                    spacing={2}
                    alignItems="center"
                    sx={{
                      px: { md: 2 },
                      py: { md: 0.5 },
                      borderLeft: { md: `1px solid ${COLORS.border}` },
                      borderRight: { md: `1px solid ${COLORS.border}` },
                    }}
                  >
                    <Box>
                      <Typography
                        fontSize={10}
                        color={COLORS.secondary}
                      >
                        Skills
                      </Typography>

                      <Typography
                        fontSize={12}
                        fontWeight={750}
                        color={COLORS.text}
                      >
                        {(partner.skills || []).length}
                      </Typography>
                    </Box>

                    <Box>
                      <Typography
                        fontSize={10}
                        color={COLORS.secondary}
                      >
                        Services
                      </Typography>

                      <Typography
                        fontSize={12}
                        fontWeight={750}
                        color={COLORS.text}
                      >
                        {serviceCount}
                      </Typography>
                    </Box>

                    <Box>
                      <Typography
                        fontSize={10}
                        color={COLORS.secondary}
                      >
                        Zones
                      </Typography>

                      <Typography
                        fontSize={12}
                        fontWeight={750}
                        color={COLORS.text}
                      >
                        {(partner.zone_ids || []).length}
                      </Typography>
                    </Box>
                  </Stack>

                        {/* ACTION: EXTREME RIGHT */}

                        <Box
                        sx={{
                            flex: 1,
                            minWidth: 135,
                            display: 'flex',
                            justifyContent: 'flex-end',
                            alignItems: 'center',
                            alignSelf: { xs: 'stretch', md: 'center' },
                        }}
                        >
                        <Button
                            variant="contained"
                            size="medium"
                            startIcon={<VisibilityOutlinedIcon />}
                            onClick={() => setSelectedPartner(partner)}
                            sx={{
                            minWidth: 135,
                            borderRadius: 2,
                            px: 2,
                            py: 1,
                            textTransform: 'none',
                            fontSize: 11,
                            fontWeight: 750,
                            bgcolor: COLORS.primary,
                            boxShadow: 'none',
                            flexShrink: 0,
                            '&:hover': {
                                bgcolor: '#4035B4',
                                boxShadow: 'none',
                            },
                            }}
                        >
                            View Profile
                        </Button>
                        </Box>
                </Stack>
              </CardContent>
            </Card>
          );
        })}

        {/* EMPTY STATE */}

        {paginatedPartners.length === 0 && (
          <Paper
            elevation={0}
            sx={{
              ...surfaceSx,
              py: 7,
              px: 2,
              textAlign: 'center',
            }}
          >
            <Box
              sx={{
                width: 58,
                height: 58,
                borderRadius: '50%',
                bgcolor: COLORS.primaryLight,
                color: COLORS.primary,
                display: 'grid',
                placeItems: 'center',
                mx: 'auto',
                mb: 1.5,
              }}
            >
              <SearchRoundedIcon fontSize="large" />
            </Box>

            <Typography
              fontSize={15}
              fontWeight={750}
              color={COLORS.text}
            >
              No partners found
            </Typography>

            <Typography
              fontSize={11}
              color={COLORS.secondary}
              mt={0.7}
            >
              Try changing your search criteria or filters.
            </Typography>

            <Button
              onClick={clearFilters}
              sx={{
                mt: 1.5,
                textTransform: 'none',
                fontWeight: 700,
              }}
            >
              Clear all filters
            </Button>
          </Paper>
        )}
      </Stack>

      {/* PAGINATION */}

      {filteredPartners.length > 0 && (
        <Paper
          elevation={0}
          sx={{
            ...surfaceSx,
            mt: 2,
            p: 1.5,
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems="center"
            justifyContent="space-between"
            spacing={1.5}
          >
            <Stack
              direction="row"
              alignItems="center"
              spacing={1}
            >
              <Typography
                fontSize={11}
                color={COLORS.secondary}
              >
                Records per page
              </Typography>

              <TextField
                select
                size="small"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                sx={{
                  width: 75,
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 1.5,
                    fontSize: 11,
                  },
                }}
              >
                <MenuItem value={5}>5</MenuItem>
                <MenuItem value={10}>10</MenuItem>
                <MenuItem value={20}>20</MenuItem>
                <MenuItem value={50}>50</MenuItem>
              </TextField>
            </Stack>

            <Pagination
              count={totalPages}
              page={page}
              onChange={(_, value) => setPage(value)}
              color="primary"
              size="small"
              siblingCount={1}
              boundaryCount={1}
              sx={{
                '& .MuiPaginationItem-root': {
                  fontWeight: 650,
                  borderRadius: 1.5,
                },
                '& .Mui-selected': {
                  bgcolor: `${COLORS.primary} !important`,
                  color: '#FFFFFF',
                },
              }}
            />

            <Typography
              fontSize={10}
              color={COLORS.secondary}
            >
              Page {page} of {totalPages}
            </Typography>
          </Stack>
        </Paper>
      )}

      {/* PROFILE DIALOG */}

      <PartnerProfileDialog
        partner={selectedPartner}
        services={servicePreferences}
        zones={zones}
        onClose={() => setSelectedPartner(null)}
      />
    </Box>
  );
}

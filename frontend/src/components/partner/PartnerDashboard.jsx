
import React, { useCallback, useEffect, useState } from 'react';

import L from 'leaflet';

import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polyline,
  useMap,
} from 'react-leaflet';

import {
  Container,
  Typography,
  Box,
  Paper,
  Alert,
  CircularProgress,
  Divider,
  IconButton,
  Stack,
  Button,
  Chip,
  ButtonBase,
  Badge,
  Popover,
  List,
  ListItemButton,
  ListItemText,
} from '@mui/material';

import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import WorkOutlineRoundedIcon from '@mui/icons-material/WorkOutlineRounded';
import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';

import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded';
import PhoneRoundedIcon from '@mui/icons-material/PhoneRounded';
import NavigationRoundedIcon from '@mui/icons-material/NavigationRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';

import VerifiedIcon from '@mui/icons-material/Verified';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import NotificationsNoneRoundedIcon from '@mui/icons-material/NotificationsNoneRounded';

import axiosClient from '../../api/axiosClient';

import JobExecutionModal from './JobExecutionModal';
import EarningsSummary from './EarningsSummary';
import PartnerAvailabilityManager from './tabs/PartnerAvailabilityManager';
import PartnerProfileCard from './tabs/PartnerProfileCard';
import PartnerJobCard from './tabs/PartnerJobCard';

// --------------------------------------------------
// CONSTANTS
// --------------------------------------------------

const COLORS = {
  // Indigo + Purple theme
  orange: '#4338CA',
  orangeDark: '#3730A3',
  orangeSoft: '#F1EDFF',
  purple: '#8B5CF6',
  purpleSoft: '#F5F3FF',
  cream: '#FAF9FF',
  background: '#F5F3FF',
  charcoal: '#17172F',
  muted: '#69677D',
  border: '#E7E3F2',
  green: '#15803D',
  greenSoft: '#ECFDF3',
};

const formatMoney = (value) => {
  const amount = Number(value);

  return `₹${(
    Number.isFinite(amount) ? amount : 0
  ).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

function MapResizeHandler() {
  const map = useMap();

  useEffect(() => {
    let frameId;
    const timers = [];

    const refreshMap = () => {
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        map.invalidateSize({ animate: false, pan: false });
      });
    };

    [100, 300, 600, 1000].forEach((delay) => {
      timers.push(setTimeout(refreshMap, delay));
    });

    const observer = new ResizeObserver(refreshMap);
    observer.observe(map.getContainer());

    window.addEventListener('resize', refreshMap);
    window.addEventListener('orientationchange', refreshMap);

    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener('resize', refreshMap);
      window.removeEventListener('orientationchange', refreshMap);
    };
  }, [map]);

  return null;
}

// Requests a road-following route from OSRM and displays it on Leaflet.
// Coordinates are [latitude, longitude].
function DrivingRoute({ partnerPosition, customerPosition }) {
  const [route, setRoute] = useState([]);
  const map = useMap();

  useEffect(() => {
    const validPoint = (point) =>
      point &&
      Number.isFinite(Number(point.lat)) &&
      Number.isFinite(Number(point.lng)) &&
      Number(point.lat) >= -90 && Number(point.lat) <= 90 &&
      Number(point.lng) >= -180 && Number(point.lng) <= 180 &&
      !(Number(point.lat) === 0 && Number(point.lng) === 0);

    if (!validPoint(partnerPosition) || !validPoint(customerPosition)) {
      setRoute([]);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const coordinates = [
          `${partnerPosition.lng},${partnerPosition.lat}`,
          `${customerPosition.lng},${customerPosition.lat}`,
        ].join(';');

        const response = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(`Route service returned ${response.status}`);
        }

        const result = await response.json();
        const routeCoordinates = result.routes?.[0]?.geometry?.coordinates;

        if (!Array.isArray(routeCoordinates) || !routeCoordinates.length) {
          setRoute([]);
          return;
        }

        const latLngs = routeCoordinates.map(([lng, lat]) => [lat, lng]);
        setRoute(latLngs);
        map.fitBounds(latLngs, {
          padding: [28, 28],
          maxZoom: 16,
          animate: true,
        });
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.warn('Driving route could not be loaded:', error);
          setRoute([]);
        }
      }
    }, 900);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    partnerPosition?.lat,
    partnerPosition?.lng,
    customerPosition?.lat,
    customerPosition?.lng,
    map,
  ]);

  if (!route.length) return null;

  return (
    <Polyline
      positions={route}
      pathOptions={{
        color: '#2563EB',
        weight: 5,
        opacity: 0.9,
        lineCap: 'round',
        lineJoin: 'round',
      }}
    />
  );
}

function FitBothLocations({ partnerPosition, customerPosition }) {
  const map = useMap();

  useEffect(() => {
    if (!partnerPosition || !customerPosition) return;

    const bounds = L.latLngBounds(
      [partnerPosition.lat, partnerPosition.lng],
      [customerPosition.lat, customerPosition.lng]
    );

    map.fitBounds(bounds, {
      padding: [28, 28],
      maxZoom: 15,
      animate: true,
    });
  }, [
    map,
    partnerPosition?.lat,
    partnerPosition?.lng,
    customerPosition?.lat,
    customerPosition?.lng,
  ]);

  return null;
}

const openNavigation = (lat, lng) => {
  const url = new URL('https://www.google.com/maps/dir/');

  url.searchParams.set('api', '1');
  url.searchParams.set('destination', `${lat},${lng}`);
  url.searchParams.set('travelmode', 'driving');

  window.open(url.toString(), '_blank', 'noopener,noreferrer');
};

// --------------------------------------------------
// MOBILE BOTTOM NAVIGATION
// --------------------------------------------------

function PartnerMobileNavigation() {
  const [activeTab, setActiveTab] = useState('partner-home');

  const items = [
    {
      label: 'Home',
      icon: <HomeRoundedIcon />,
      target: 'partner-home',
    },
    {
      label: 'Jobs',
      icon: <WorkOutlineRoundedIcon />,
      target: 'partner-jobs',
    },
    {
      label: 'Ledger',
      icon: <AccountBalanceWalletRoundedIcon />,
      target: 'partner-earnings',
    },
    {
      label: 'Profile',
      icon: <PersonOutlineRoundedIcon />,
      target: 'partner-account',
    },
  ];

  const handleNavigation = (target) => {
    const element = document.getElementById(target);

    if (!element) return;

    setActiveTab(target);

    element.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  return (
    <Paper
      elevation={0}
      sx={{
        display: { xs: 'grid', md: 'none' },
        gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',

        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,

        zIndex: 1200,

        borderRadius: 0,
        borderTop: `1px solid ${COLORS.border}`,
        boxShadow: '0 -6px 24px rgba(38,32,111,0.20)',

        bgcolor: '#1d2731',
        backdropFilter: 'blur(14px)',

        px: 0.6,
        pt: 0.6,

        pb: 'calc(env(safe-area-inset-bottom, 0px) + 5px)',
      }}
    >
      {items.map((item) => {
        const selected = activeTab === item.target;

        return (
          <ButtonBase
            key={item.target}
            onClick={() => handleNavigation(item.target)}
            aria-label={`Go to ${item.label}`}
            aria-current={selected ? 'page' : undefined}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',

              gap: 0.2,
              py: 0.55,

              borderRadius: 2,

              color: selected ? '#6b6b6b' : '#464444',
              bgcolor: selected
                      ? 'rgba(205, 189, 241, 0.03)'
                      : 'transparent',

              transition: 'all 0.2s ease',

              '&:active': {
                bgcolor: 'rgba(139,92,246,0.25)',
              },
            }}
          >
            {item.icon}

            <Typography
              sx={{
                fontSize: 9,
                lineHeight: 1.2,
                fontWeight: selected ? 800 : 600,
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

// --------------------------------------------------
// MAIN PARTNER DASHBOARD
// --------------------------------------------------

export default function PartnerDashboard({ partnerId = 1 }) {
  const [data, setData] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [availabilityUpdating, setAvailabilityUpdating] = useState(false);
  const [updatingJobId, setUpdatingJobId] = useState(null);

  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationAnchorEl, setNotificationAnchorEl] = useState(null);

  const [activeOtpJob, setActiveOtpJob] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [partnerPosition, setPartnerPosition] = useState(null);

  const [servicePreferencesSaving, setServicePreferencesSaving] = useState(false);

  // --------------------------------------------------
  // DASHBOARD DATA
  // --------------------------------------------------

  const partner = data?.partner;

  const jobs = data?.jobs || [];
  const todayStats = data?.todayStats || {
    assigned: 0,
    pending: 0,
    completed: 0,
  };
  const ledger = data?.ledger || [];
  const payouts = data?.payouts || [];

  const hasEnRouteJob = jobs.some((job) => job.status === 'EN_ROUTE');

  // Current booking shown as primary/featured job
  const currentJob =
    selectedJob ||
    jobs.find((j) => j.status === 'IN_PROGRESS') ||
    jobs.find((j) => j.status === 'EN_ROUTE') ||
    jobs.find((j) => j.status === 'ASSIGNED') ||
    null;

  const featuredJob = currentJob;

  // Other active bookings: exclude currentJob.id, COMPLETED, and CANCELLED
  const otherActiveBookings = jobs.filter(
    (j) =>
      j.id !== currentJob?.id &&
      j.status !== 'COMPLETED' &&
      j.status !== 'CANCELLED'
  );

  const remainingJobs = otherActiveBookings;

  const handleCompleteJob = (job) => {
    setError('');
    setActiveOtpJob(job);
  };

  // --------------------------------------------------
  // FEATURED JOB LOCATION
  // --------------------------------------------------

  const hasFeaturedLocation =
    featuredJob?.customer_lat != null &&
    featuredJob?.customer_lng != null &&
    featuredJob.customer_lat !== '' &&
    featuredJob.customer_lng !== '' &&
    Number.isFinite(Number(featuredJob.customer_lat)) &&
    Number.isFinite(Number(featuredJob.customer_lng));

  const featuredLat = hasFeaturedLocation
    ? Number(featuredJob.customer_lat)
    : null;

  const featuredLng = hasFeaturedLocation
    ? Number(featuredJob.customer_lng)
    : null;

  const hasPartnerPosition =
    partnerPosition &&
    Number.isFinite(Number(partnerPosition.lat)) &&
    Number.isFinite(Number(partnerPosition.lng)) &&
    Number(partnerPosition.lat) >= -90 &&
    Number(partnerPosition.lat) <= 90 &&
    Number(partnerPosition.lng) >= -180 &&
    Number(partnerPosition.lng) <= 180 &&
    !(
      Number(partnerPosition.lat) === 0 &&
      Number(partnerPosition.lng) === 0
    );

  useEffect(() => {
    const rawLat = partner?.current_lat;
    const rawLng = partner?.current_lng;

    if (
      rawLat == null ||
      rawLng == null ||
      rawLat === '' ||
      rawLng === ''
    ) {
      setPartnerPosition(null);
      return;
    }

    const lat = Number(rawLat);
    const lng = Number(rawLng);

    const validCoordinates =
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180 &&
      !(lat === 0 && lng === 0);

    setPartnerPosition(validCoordinates ? { lat, lng } : null);
  }, [partner?.current_lat, partner?.current_lng]);

  // --------------------------------------------------
  // LOAD DASHBOARD
  // --------------------------------------------------

  const loadDashboard = useCallback(
    async (showRefreshing = false) => {
      if (showRefreshing) {
        setRefreshing(true);
      }

      setError('');

      try {
        const response = await axiosClient.get('/partners/me/dashboard', {
          params: { partnerId },
        });

        setData(response.data);
      } catch (err) {
        setError(
          err.response?.data?.error || 'Failed to load partner dashboard.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [partnerId]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // --------------------------------------------------
  // PARTNER NOTIFICATIONS
  // --------------------------------------------------

  const loadNotifications = useCallback(async () => {
    try {
      const response = await axiosClient.get('/partners/notifications', {
        params: { limit: 50 },
      });

      setNotifications(response.data?.notifications || []);
      setUnreadCount(Number(response.data?.unread_count || 0));
    } catch (err) {
      console.warn(
        'Partner notifications could not be loaded:',
        err.response?.data?.message || err.message
      );
    }
  }, []);

  useEffect(() => {
    loadNotifications();

    // Polling ensures notifications are recovered even if the partner
    // was offline when the booking was assigned.
    const intervalId = window.setInterval(loadNotifications, 30000);

    return () => window.clearInterval(intervalId);
  }, [loadNotifications]);

  const handleOpenNotifications = (event) => {
    setNotificationAnchorEl(event.currentTarget);
    loadNotifications();
  };

  const handleCloseNotifications = () => {
    setNotificationAnchorEl(null);
  };

  const handleNotificationClick = async (notification) => {
    try {
      await axiosClient.patch(
        `/partners/notifications/${notification.id}/read`
      );

      setNotifications((current) =>
        current.filter((item) => item.id !== notification.id)
      );
      setUnreadCount((current) => Math.max(0, current - 1));
      handleCloseNotifications();

      // Refresh the dashboard so a newly assigned booking appears immediately.
      await loadDashboard(true);
      setBanner(`New booking notification: ${notification.title}`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Unable to open this notification.'
      );
    }
  };

  // --------------------------------------------------
  // LIVE LOCATION TRACKING
  // --------------------------------------------------

  useEffect(() => {
    if (
      !hasEnRouteJob ||
      typeof navigator === 'undefined' ||
      !navigator.geolocation
    ) {
      return undefined;
    }

    const sendPosition = (position) => {
      const nextPosition = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };

      setPartnerPosition(nextPosition);

      axiosClient
        .patch('/partners/me/location', {
          partnerId,
          lat: nextPosition.lat,
          lng: nextPosition.lng,
        })
        .catch(() => {
          // Keep the locally visible GPS position even if persistence fails.
        });
    };

    const watchId = navigator.geolocation.watchPosition(
      sendPosition,
      (geoError) => {
        console.warn('Partner location update unavailable:', geoError.message);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [hasEnRouteJob, partnerId]);

  // --------------------------------------------------
  // ONLINE / OFFLINE
  // --------------------------------------------------

  const handleToggleOnline = async (event) => {
    const nextOnline = event.target.checked;

    setAvailabilityUpdating(true);
    setError('');

    try {
      await axiosClient.patch('/partners/me/availability', {
        partnerId,
        is_online: nextOnline,
      });

      await loadDashboard();
    } catch (err) {
      setError(
        err.response?.data?.error || 'Unable to update availability.'
      );
    } finally {
      setAvailabilityUpdating(false);
    }
  };

//Service preference
  const handleSaveServicePreferences = async (serviceIds) => {
  setServicePreferencesSaving(true);
  setError('');
  setBanner('');

  try {
    const response = await axiosClient.put(
      '/partners/me/service-preferences',
      { serviceIds }
    );

    setBanner(
      response.data?.message || 'Service preferences saved successfully.'
    );

    await loadDashboard(true);
  } catch (err) {
    setError(
      err.response?.data?.error ||
      'Unable to save service preferences.'
    );
  } finally {
    setServicePreferencesSaving(false);
  }
};
  // --------------------------------------------------
  // JOB STATUS UPDATE
  // --------------------------------------------------

  const handleAdvanceStatus = async (jobId, nextStatus) => {
    if (updatingJobId === jobId) return;

    setUpdatingJobId(jobId);
    setError('');

    try {
      await axiosClient.patch(`/partners/jobs/${jobId}/status`, {
        partnerId,
        status: nextStatus,
      });

      await loadDashboard();
    } catch (err) {
      setError(
        err.response?.data?.error || 'Could not update job status.'
      );
    } finally {
      setUpdatingJobId(null);
    }
  };

  // --------------------------------------------------
  // LOADING SCREEN
  // --------------------------------------------------

  if (loading) {
    return (
      <Box
        sx={{
          minHeight: '65vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 2,
        }}
      >
        <CircularProgress color="primary" />

        <Typography color="text.secondary">
          Loading your dashboard...
        </Typography>
      </Box>
    );
  }

  // --------------------------------------------------
  // NO PARTNER DATA
  // --------------------------------------------------

  if (!partner) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Alert severity="error">
          {error || 'Partner data unavailable.'}
        </Alert>

        <Button
          sx={{ mt: 2 }}
          variant="contained"
          onClick={() => loadDashboard(true)}
          disabled={refreshing}
        >
          {refreshing ? 'Retrying...' : 'Retry'}
        </Button>
      </Container>
    );
  }

  // --------------------------------------------------
  // MAIN DASHBOARD
  // --------------------------------------------------

  return (
    <Box
      id="partner-home"
      sx={{
        minHeight: '100%',
        bgcolor: COLORS.background,

        pb: {
          xs: 'calc(env(safe-area-inset-bottom, 0px) + 100px)',
          md: 6,
        },

        overflowX: 'clip',
      }}
    >
      <Box
        sx={{
          maxWidth: 1450,
          mx: 'auto',

          px: {
            xs: 1.2,
            sm: 3,
            md: 4,
          },

          pt: {
            xs: 1.5,
            md: 3,
          },
        }}
      >

        {/* =========================================
            HEADER
        ========================================= */}

<Box
  sx={{
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 1.5,
    mb: 2,
    width: '100%',
    minWidth: 0,
  }}
>
  <Box sx={{ minWidth: 0, flex: 1 }}>
    <Typography
      sx={{
        fontSize: 11,
        fontWeight: 700,
        color: COLORS.orange,
        letterSpacing: 0.8,
      }}
    >
      URBANSERVICE PARTNER
    </Typography>

    <Typography
      sx={{
        fontSize: { xs: 19, sm: 28 },
        fontWeight: 750,
        color: COLORS.charcoal,
        mt: 0.4,
        overflowWrap: 'anywhere',
      }}
    >
      Hello {partner.full_name?.split(' ')[0] || 'Partner'}!
    </Typography>

    <Typography
      sx={{
        fontSize: 11,
        color: COLORS.muted,
      }}
    >
      Your service workspace
    </Typography>
  </Box>

  <Stack direction="row" spacing={0.7} alignItems="center" sx={{ flexShrink: 0 }}>
    <IconButton
      onClick={handleOpenNotifications}
      aria-label={`Notifications, ${unreadCount} unread`}
      sx={{
        bgcolor: '#FFFFFF',
        border: `1px solid ${COLORS.border}`,
        width: 38,
        height: 38,
        '&:hover': { bgcolor: COLORS.orangeSoft },
      }}
    >
      <Badge badgeContent={unreadCount} color="error" max={99}>
        <NotificationsNoneRoundedIcon />
      </Badge>
    </IconButton>

    <IconButton
      onClick={() => loadDashboard(true)}
      disabled={refreshing}
      aria-label="Refresh dashboard"
      sx={{
        bgcolor: '#FFFFFF',
        border: `1px solid ${COLORS.border}`,
        width: 38,
        height: 38,
        '&:hover': { bgcolor: COLORS.orangeSoft },
      }}
    >
      {refreshing
        ? <CircularProgress size={19} />
        : <RefreshRoundedIcon />}
    </IconButton>
  </Stack>

  <Popover
    open={Boolean(notificationAnchorEl)}
    anchorEl={notificationAnchorEl}
    onClose={handleCloseNotifications}
    anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
    transformOrigin={{ vertical: 'top', horizontal: 'right' }}
    PaperProps={{
      sx: {
        width: { xs: 'calc(100vw - 24px)', sm: 380 },
        maxWidth: 380,
        maxHeight: 440,
        mt: 1,
        borderRadius: 3,
        border: `1px solid ${COLORS.border}`,
        boxShadow: '0 12px 36px rgba(23, 23, 47, 0.16)',
      },
    }}
  >
    <Box sx={{ p: 2, borderBottom: `1px solid ${COLORS.border}` }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography fontWeight={800} color={COLORS.charcoal}>
          Notifications
        </Typography>
        <Chip
          size="small"
          label={`${unreadCount} unread`}
          sx={{
            bgcolor: COLORS.orangeSoft,
            color: COLORS.orangeDark,
            fontWeight: 700,
          }}
        />
      </Stack>
    </Box>

    {notifications.length === 0 ? (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <NotificationsNoneRoundedIcon
          sx={{ fontSize: 32, color: COLORS.muted, mb: 0.5 }}
        />
        <Typography fontWeight={700} fontSize={13}>
          You're all caught up
        </Typography>
        <Typography color="text.secondary" fontSize={11} mt={0.4}>
          New booking assignments will appear here.
        </Typography>
      </Box>
    ) : (
      <List disablePadding sx={{ overflowY: 'auto', maxHeight: 350 }}>
        {notifications.map((notification) => (
          <ListItemButton
            key={notification.id}
            onClick={() => handleNotificationClick(notification)}
            sx={{
              alignItems: 'flex-start',
              px: 2,
              py: 1.5,
              borderBottom: `1px solid ${COLORS.border}`,
              '&:hover': { bgcolor: COLORS.orangeSoft },
            }}
          >
            <Box
              sx={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                bgcolor: COLORS.purple,
                mt: 0.8,
                mr: 1.3,
                flexShrink: 0,
              }}
            />
            <ListItemText
              primary={notification.title}
              secondary={
                <>
                  <Typography
                    component="span"
                    display="block"
                    fontSize={12}
                    color="text.secondary"
                  >
                    {notification.message}
                  </Typography>
                  <Typography
                    component="span"
                    display="block"
                    fontSize={10}
                    color="text.disabled"
                    mt={0.5}
                  >
                    {notification.created_at
                      ? new Date(notification.created_at).toLocaleString('en-IN')
                      : ''}
                  </Typography>
                </>
              }
              primaryTypographyProps={{
                fontSize: 12,
                fontWeight: 750,
                color: COLORS.charcoal,
              }}
              secondaryTypographyProps={{ component: 'div' }}
            />
          </ListItemButton>
        ))}
      </List>
    )}
  </Popover>
</Box>

        {/* =========================================
            ALERTS
        ========================================= */}

        {error && (
          <Alert
            severity="error"
            sx={{ mb: 2, borderRadius: 3 }}
            onClose={() => setError('')}
          >
            {error}
          </Alert>
        )}

        {banner && (
          <Alert
            severity="success"
            sx={{ mb: 2, borderRadius: 3 }}
            onClose={() => setBanner('')}
          >
            {banner}
          </Alert>
        )}

        {/* =========================================
            PROFILE AND AVAILABILITY
        ========================================= */}

        <Box
          id="partner-account"
          sx={{ scrollMarginTop: '90px' }}
        >
          <PartnerProfileCard
            partner={partner}
            onToggleOnline={handleToggleOnline}
            availabilityUpdating={availabilityUpdating}
            servicePreferences={data?.servicePreferences || []}
            onSaveServicePreferences={handleSaveServicePreferences}
            servicePreferencesSaving={servicePreferencesSaving}
          />
        </Box>

 {/* =========================================
            CURRENT BOOKING
        ========================================= */}

        <Box
          id="partner-jobs"
          sx={{
            mt: { xs: 1.25, sm: 2 },
            mb: { xs: 1.5, sm: 2.5 },
            scrollMarginTop: '90px',
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            spacing={1}
            sx={{ mb: { xs: 0.9, sm: 1.5 } }}
          >
            {/*<BoltRoundedIcon   sx={{ color: COLORS.orange }}  />*/}

            <Typography
              sx={{
                fontWeight: 750,
                fontSize: { xs: 14, sm: 15 },
                color: COLORS.charcoal,
              }}
            >
              Current Booking
            </Typography>

            <Box sx={{ flex: 1 }} />

            {featuredJob && (
              <Chip
                label={String(featuredJob.status || 'UNKNOWN')
                  .replaceAll('_', ' ')}
                size="small"
                sx={{
                  bgcolor: COLORS.orangeSoft,
                  color: COLORS.orangeDark,
                  fontWeight: 700,
                }}
              />
            )}
          </Stack>

          {featuredJob ? (
            <Paper
              elevation={0}
              sx={{
                borderRadius: { xs: 2.5, sm: 3.5 },
                overflow: 'hidden',
                border: `1px solid ${COLORS.border}`,
                bgcolor: '#FFFFFF',
                boxShadow:
                  '0 8px 28px rgba(15, 23, 42, 0.06)',
              }}
            >

              {/* MAP */}

              {hasFeaturedLocation ? (
                <Paper
                elevation={2}
                  sx={{
                    height: {
                      xs: 150,
                      sm: 250,
                      md: 300,
                    },
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  <MapContainer
                    key={featuredJob.id}
                    center={[
                      featuredLat,
                      featuredLng,
                    ]}
                    zoom={15}
                    scrollWheelZoom={false}
                    style={{
                      width: '100%',
                      height: '100%',
                    }}
                  >
                     <MapResizeHandler />
                    <TileLayer
                      attribution="&copy; OpenStreetMap contributors"
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />

                    {hasPartnerPosition && (
                      <FitBothLocations
                        partnerPosition={partnerPosition}
                        customerPosition={{
                          lat: featuredLat,
                          lng: featuredLng,
                        }}
                      />
                    )}

                    {hasPartnerPosition && (
                      <DrivingRoute
                        partnerPosition={partnerPosition}
                        customerPosition={{
                          lat: featuredLat,
                          lng: featuredLng,
                        }}
                      />
                    )}

                    {hasPartnerPosition && (
                      <CircleMarker
                        center={[
                          Number(partnerPosition.lat),
                          Number(partnerPosition.lng),
                        ]}
                        radius={10}
                        pathOptions={{
                          color: '#FFFFFF',
                          weight: 3,
                          fillColor: '#2563EB',
                          fillOpacity: 1,
                        }}
                      />
                    )}

                    <CircleMarker
                      center={[featuredLat, featuredLng]}
                      radius={10}
                      pathOptions={{
                        color: '#FFFFFF',
                        weight: 3,
                        fillColor: COLORS.orange,
                        fillOpacity: 1,
                      }}
                    />
                  </MapContainer>

                  <Stack
                    direction="row"
                    spacing={0.75}
                    sx={{
                      position: 'absolute',
                      top: 10,
                      left: 10,
                      zIndex: 500,
                      flexWrap: 'wrap',
                    }}
                  >
                    {hasPartnerPosition && (
                      <Chip
                        size="small"
                        label="Partner"
                        sx={{
                          bgcolor: '#FFFFFF',
                          color: '#1D4ED8',
                          fontWeight: 700,
                          boxShadow: '0 2px 8px rgba(15,23,42,0.12)',
                        }}
                      />
                    )}
                    <Chip
                      size="small"
                      label="Customer"
                      sx={{
                        bgcolor: '#FFFFFF',
                        color: COLORS.orangeDark,
                        fontWeight: 700,
                        boxShadow: '0 2px 8px rgba(15,23,42,0.12)',
                      }}
                    />
                  </Stack>
                </Paper>
              ) : (
                <Paper
                  elevation={2}
                  sx={{
                    height: 120,
                    bgcolor: COLORS.orangeSoft,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 1,
                    color: COLORS.orangeDark,
                  }}
                >
                  <LocationOnRoundedIcon />

                  <Typography fontWeight={700} fontSize={13}>
                    Customer location unavailable
                  </Typography>
                </Paper>
              )}

{/* =========================================
    COMPACT BOOKING DETAILS
========================================= */}

<Box sx={{ p: { xs: 1, sm: 2.3 } }}>

  {/* BOOKING REFERENCE */}
  <Typography
    sx={{
      fontSize: 9,
      fontWeight: 800,
      color: COLORS.orange,
      letterSpacing: 0.6,
    }}
  >
    {featuredJob.booking_code}
  </Typography>

  <Typography
    sx={{
      fontSize: { xs: 13, sm: 19 },
      fontWeight: 800,
      color: COLORS.charcoal,
      mt: 0.25,
      lineHeight: 1.3,
    }}
  >
    {featuredJob.service_title}
    {Number(featuredJob.quantity) > 1
      ? ` × ${featuredJob.quantity}`
      : ''}
  </Typography>

  <Divider sx={{ my: { xs: 0.8, sm: 1.3 }, borderColor: COLORS.border }} />

  {/* CUSTOMER + CONTACT */}
  <Stack
    direction="row"
    alignItems="center"
    spacing={0.8}
    sx={{ minWidth: 0 }}
  >
    <PersonOutlineRoundedIcon
      sx={{ fontSize: 18, color: COLORS.orange }}
    />

    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography
        sx={{
          fontSize: 11.5,
          fontWeight: 750,
          lineHeight: 1.3,
        }}
      >
        {featuredJob.customer_name || 'Customer'}
      </Typography>
      <Typography sx={{ fontSize: 9.5, color: 'text.secondary' }}>
        Customer
      </Typography>
    </Box>

    {featuredJob.customer_phone && (
      <IconButton
        component="a"
        href={`tel:${featuredJob.customer_phone}`}
        aria-label="Call customer"
        size="small"
        sx={{
          width: 29,
          height: 29,
          bgcolor: COLORS.orangeSoft,
          color: COLORS.orange,
        }}
      >
        <PhoneRoundedIcon sx={{ fontSize: 16 }} />
      </IconButton>
    )}
  </Stack>

  {/* SERVICE ADDRESS */}
  <Stack
    direction="row"
    alignItems="flex-start"
    spacing={0.8}
    sx={{
      mt: 0.8,
      px: 0.9,
      py: 0.75,
      borderRadius: 1.5,
      bgcolor: '#F8FAFC',
    }}
  >
    <LocationOnRoundedIcon
      sx={{ fontSize: 17, color: COLORS.orange, mt: 0.1 }}
    />

    <Box sx={{ minWidth: 0, flex: 1 }}>
      <Typography
        sx={{
          fontSize: 9,
          fontWeight: 750,
          color: COLORS.charcoal,
        }}
      >
        SERVICE ADDRESS
      </Typography>

      <Typography
        sx={{
          fontSize: 10.5,
          color: 'text.secondary',
          lineHeight: 1.35,
          overflowWrap: 'anywhere',
        }}
      >
        {featuredJob.address_line || 'Address unavailable'}
        {featuredJob.zone_name
          ? ` · ${featuredJob.zone_name}`
          : ''}
      </Typography>
    </Box>
  </Stack>

  {/* SCHEDULE + PAYMENT */}
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 0.7,
      mt: 0.8,
    }}
  >
    {/* SCHEDULE */}
    <Box
      sx={{
        p: 0.85,
        borderRadius: 1.5,
        bgcolor: '#F8FAFC',
        minWidth: 0,
      }}
    >
      <Stack direction="row" alignItems="center" spacing={0.5}>
        <CalendarMonthRoundedIcon
          sx={{ fontSize: 14, color: COLORS.orange }}
        />
        <Typography
          sx={{ fontSize: 9, color: 'text.secondary', fontWeight: 650 }}
        >
          SCHEDULE
        </Typography>
      </Stack>

      <Typography
        sx={{
          fontSize: 10.5,
          fontWeight: 750,
          mt: 0.4,
          lineHeight: 1.3,
        }}
      >
        {featuredJob.scheduled_date || 'Not specified'}
      </Typography>

      <Typography
        sx={{
          fontSize: 9.5,
          color: 'text.secondary',
          mt: 0.2,
          lineHeight: 1.3,
        }}
      >
        {featuredJob.scheduled_slot || ''}
      </Typography>
    </Box>

    {/* PAYMENT */}
    <Box
      sx={{
        p: 0.85,
        borderRadius: 1.5,
        bgcolor: '#F8FAFC',
        minWidth: 0,
      }}
    >
      <Stack direction="row" alignItems="center" spacing={0.5}>
        <AccessTimeRoundedIcon
          sx={{ fontSize: 14, color: COLORS.orange }}
        />
        <Typography
          sx={{ fontSize: 9, color: 'text.secondary', fontWeight: 650 }}
        >
          BOOKING AMOUNT
        </Typography>
      </Stack>

      <Typography
        sx={{
          fontSize: 13,
          fontWeight: 850,
          color: COLORS.orangeDark,
          mt: 0.35,
          lineHeight: 1.3,
        }}
      >
        {formatMoney(featuredJob.gross_amount)}
      </Typography>

      <Typography
        sx={{
          fontSize: 9.5,
          color: 'text.secondary',
          mt: 0.2,
        }}
      >
        {featuredJob.payment_method || 'N/A'}
      </Typography>
    </Box>
  </Box>

  {/* JOB ACTIONS */}
  {/* JOB ACTIONS */}
<Stack
  spacing={{ xs: 0.8, sm: 1 }}
  sx={{ mt: { xs: 1, sm: 2 } }}
>
  {/* FIRST ROW: NAVIGATION + EN ROUTE */}
  <Stack
    direction="row"
    spacing={0.7}
    sx={{
      width: '100%',
      '& > *': {
        flex: '1 1 0',
        minWidth: 0,
      },
    }}
  >
    {hasFeaturedLocation && (
      <Button
        fullWidth
        variant="outlined"
        startIcon={<NavigationRoundedIcon />}
        onClick={() => openNavigation(featuredLat, featuredLng)}
        sx={{
          minWidth: 0,
          minHeight: { xs: 36, sm: 42 },
          px: { xs: 0.7, sm: 2 },
          fontSize: { xs: 10, sm: 13 },
          borderRadius: 2,
          whiteSpace: 'nowrap',
        }}
      >
        Navigate to Customer
      </Button>
    )}

    {featuredJob.status === 'ASSIGNED' && (
      <Button
        fullWidth
        disabled={updatingJobId === featuredJob.id}
        onClick={() =>
          handleAdvanceStatus(featuredJob.id, 'EN_ROUTE')
        }
        sx={{
          minWidth: 0,
          minHeight: { xs: 36, sm: 42 },
          px: { xs: 0.7, sm: 2 },
          fontSize: { xs: 10, sm: 13 },
          borderRadius: 2,
          bgcolor: COLORS.orangeSoft,
          color: COLORS.orangeDark,
          fontWeight: 700,
          whiteSpace: 'nowrap',
          '&:hover': {
            bgcolor: '#FED7AA',
          },
        }}
      >
        {updatingJobId === featuredJob.id
          ? <CircularProgress size={17} />
          : 'Mark En Route'}
      </Button>
    )}
  </Stack>

  {/* SECOND ROW: START JOB */}
  {(featuredJob.status === 'ASSIGNED' ||
    featuredJob.status === 'EN_ROUTE') && (
    <Button
      fullWidth
      disabled={updatingJobId === featuredJob.id}
      onClick={() =>
        handleAdvanceStatus(featuredJob.id, 'IN_PROGRESS')
      }
      sx={{
        minHeight: { xs: 36, sm: 42 },
        px: 2,
        fontSize: { xs: 11, sm: 13 },
        borderRadius: 2,
        bgcolor: COLORS.orange,
        color: '#FFFFFF',
        fontWeight: 700,
        '&:hover': {
          bgcolor: COLORS.orangeDark,
        },
      }}
    >
      {updatingJobId === featuredJob.id
        ? <CircularProgress size={17} color="inherit" />
        : 'Start Job'}
    </Button>
  )}

  {/* SECOND ROW: COMPLETE JOB */}
  {featuredJob.status === 'IN_PROGRESS' && (
    <Button
      fullWidth
      onClick={() => setActiveOtpJob(featuredJob)}
      sx={{
        minHeight: { xs: 36, sm: 42 },
        px: 2,
        fontSize: { xs: 11, sm: 13 },
        borderRadius: 2,
        bgcolor: COLORS.orange,
        color: '#FFFFFF',
        fontWeight: 700,
        '&:hover': {
          bgcolor: COLORS.orangeDark,
        },
      }}
    >
      Complete with OTP
    </Button>
  )}
</Stack>
              </Box>
            </Paper>
          ) : (
            <Paper
              elevation={0}
              sx={{
                p: { xs: 2, sm: 3 },
                textAlign: 'center',
                borderRadius: 2,
                border: '1px dashed #F1C9A8',
              }}
            >
              <WorkOutlineRoundedIcon
                sx={{
                  fontSize: { xs: 28, sm: 35 },
                  color: COLORS.orange,
                }}
              />

              <Typography fontWeight={800} mt={1}>
                No active booking
              </Typography>

              {/*<Typography
                fontSize={12}
                color="text.secondary"
              >
                New customer assignments will appear here.
              </Typography>*/}
            </Paper>
          )}
        </Box>


{/* =========================================
    ACTIVITY SUMMARY
========================================= */}

<Box
  id="partner-today-stats"
  sx={{ mb: 3, minWidth: 0, scrollMarginTop: '90px' }}
>

  <Typography
    sx={{
      fontWeight: 750,
      fontSize: { xs: 15, sm: 19 },
      color: COLORS.charcoal,
      mb: 1.5,
    }}
  >
    Today's Dashboard
  </Typography>

  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      gap: { xs: 0.8, sm: 1.5 },
      width: '100%',
    }}
  >
    {[
      {
        label: 'Assigned',
        fullLabel: 'Assigned Jobs',
        value: todayStats.assigned ?? 0,
        icon: <WorkOutlineRoundedIcon />,
      },
      {
        label: 'Pending',
        fullLabel: 'Pending Jobs',
        value: todayStats.pending ?? 0,
        icon: <AccessTimeRoundedIcon />,
      },
      {
        label: 'Completed',
        fullLabel: 'Completed Jobs',
        value: todayStats.completed ?? 0,
        icon: <VerifiedIcon />,
      },
    ].map((item) => (
      <Paper
        key={item.label}
        elevation={0}
        sx={{
          minWidth: 0,
          boxSizing: 'border-box',
          p: {
            xs: 0.9,
            sm: 1.8,
          },
          borderRadius: { xs: 2.5, sm: 3 },
          border: `1px solid ${COLORS.border}`,
          bgcolor: '#FFFFFF',
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            color: COLORS.orange,
            display: 'flex',
            alignItems: 'center',
            mb: { xs: 0.7, sm: 1.2 },
            '& svg': {
              fontSize: { xs: 19, sm: 23 },
            },
          }}
        >
          {item.icon}
        </Box>

        <Typography
          sx={{
            fontSize: { xs: 19, sm: 28 },
            lineHeight: 1.2,
            fontWeight: 750,
            color: COLORS.charcoal,
            mb: 0.4,
          }}
        >
          {item.value}
        </Typography>

        <Typography
          sx={{
            fontSize: { xs: 10, sm: 12 },
            fontWeight: 650,
            color: COLORS.muted,
            lineHeight: 1.3,
            overflowWrap: 'anywhere',
          }}
        >
          <Box
            component="span"
            sx={{ display: { xs: 'none', sm: 'inline' } }}
          >
            {item.fullLabel}
          </Box>

          <Box
            component="span"
            sx={{ display: { xs: 'inline', sm: 'none' } }}
          >
            {item.label}
          </Box>
        </Typography>
      </Paper>
    ))}
  </Box>
</Box>


        {/* =========================================
            WORKING SCHEDULE
        ========================================= */}

        <Box
            id="partner-availability"
            sx={{ mb: 3, scrollMarginTop: '90px' }}
          >
            <PartnerAvailabilityManager
              partnerId={partnerId}
            />
          </Box>

        {/* =========================================
            OTHER BOOKINGS
        ========================================= */}

        {remainingJobs.length > 0 && (
          <Box
              id="partner-other-bookings"
              sx={{ mb: 3, scrollMarginTop: '90px' }}
            >
            <Typography
              sx={{
                fontSize: 15,
                fontWeight: 750,
                color: COLORS.charcoal,
                mb: 1.1,
              }}
            >
              Other Bookings
            </Typography>

            <Stack spacing={1.1}>
{otherActiveBookings.map((otherJob) => (
  <PartnerJobCard
    key={otherJob.id}
    job={otherJob}
    jobs={jobs}
    updatingJobId={updatingJobId}
    onAdvanceStatus={handleAdvanceStatus}
    onComplete={handleCompleteJob}
    onSelectJob={(clickedJob) => setSelectedJob(clickedJob)}
  />
))}
            </Stack>
          </Box>
        )}

        {/* =========================================
            EARNINGS AND WALLET
        ========================================= */}

        <Box
          id="partner-earnings"
          sx={{
            mb: 3,
            scrollMarginTop: '90px',
          }}
        >
          <Typography
            sx={{
              fontSize: 15,
              fontWeight: 750,
              color: COLORS.charcoal,
              mb: 1.5,
            }}
          >
            Partner's Wallet
          </Typography>

          <EarningsSummary
            partner={partner}
            ledger={ledger}
            payouts={payouts}
            onRefresh={loadDashboard}
          />
        </Box>

        {/* =========================================
            OTP COMPLETION MODAL
        ========================================= */}

        <JobExecutionModal
          job={activeOtpJob}
          partnerId={partner.id}
          open={Boolean(activeOtpJob)}
          onClose={() => setActiveOtpJob(null)}
          onCompleted={(settlement) => {
            setBanner(
              `Booking ${settlement.booking_code} completed! Earned ${formatMoney(
                settlement.partner_earning
              )} (Platform fee: ${formatMoney(
                settlement.platform_fee
              )}).`
            );

            setActiveOtpJob(null);

            loadDashboard();
          }}
        />

      </Box>

      {/* MOBILE BOTTOM NAVIGATION */}

      <PartnerMobileNavigation />

    </Box>
  );
}

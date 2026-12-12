
import React, { useCallback, useEffect, useState } from 'react';

import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';

import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polyline,
  Popup,
  useMap,
} from 'react-leaflet';

import axiosClient from '../../api/axiosClient';

import 'leaflet/dist/leaflet.css';

const ACTIVE_STATUSES = [
  'ASSIGNED',
  'EN_ROUTE',
  'IN_PROGRESS',
];

function MapBounds({ customer, partner }) {
  const map = useMap();

  useEffect(() => {
    const points = [customer, partner].filter(Boolean);

    if (points.length === 2) {
      map.fitBounds(points, { padding: [50, 50] });
    } else if (points.length === 1) {
      map.setView(points[0], 15);
    }
  }, [customer, partner, map]);

  return null;
}

export default function BookingTrackingMap({ booking, open }) {
  const [tracking, setTracking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTracking = useCallback(async (showLoader = false) => {
    if (!booking?.id) return;

    if (showLoader) setLoading(true);

    try {
      const { data } = await axiosClient.get(
        `/admin/bookings/${booking.id}/tracking`
      );

      setTracking(data.tracking);
      setError('');
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Unable to retrieve partner location.'
      );
    } finally {
      setLoading(false);
    }
  }, [booking?.id]);

  useEffect(() => {
    if (!open || !booking?.id) return;

    loadTracking(true);

    const timer = window.setInterval(() => {
      loadTracking(false);
    }, 15000);

    return () => window.clearInterval(timer);
  }, [open, booking?.id, loadTracking]);

  if (loading && !tracking) {
    return (
      <Box py={8} display="flex" justifyContent="center">
        <CircularProgress />
      </Box>
    );
  }

  if (error && !tracking) {
    return <Alert severity="error">{error}</Alert>;
  }

  if (!tracking) return null;

  const customer =
    tracking.customer_lat != null &&
    tracking.customer_lng != null
      ? [
          Number(tracking.customer_lat),
          Number(tracking.customer_lng),
        ]
      : null;

  const partner =
    tracking.partner_lat != null &&
    tracking.partner_lng != null
      ? [
          Number(tracking.partner_lat),
          Number(tracking.partner_lng),
        ]
      : null;

  const active = ACTIVE_STATUSES.includes(tracking.status);

  const mapCenter =
    customer || partner || [22.5726, 88.3939];

  const lastUpdated = tracking.partner_location_updated_at
    ? new Date(tracking.partner_location_updated_at).toLocaleString(
        'en-IN'
      )
    : 'Not available';

  return (
    <Stack spacing={2}>

      {/* BOOKING INFORMATION */}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          spacing={1}
        >
          <Box>
            <Typography fontWeight={700}>
              {tracking.booking_code}
            </Typography>

            <Typography variant="body2" color="text.secondary">
              {tracking.partner_name || 'No partner assigned'}
            </Typography>
          </Box>

          <Chip
            label={tracking.status?.replaceAll('_', ' ')}
            color={active ? 'success' : 'default'}
          />
        </Stack>
      </Paper>

      {/* LOCATION DETAILS */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>

        <Paper variant="outlined" sx={{ p: 2, flex: 1 }}>
          <Typography color="success.main" fontWeight={700}>
            Customer Location
          </Typography>

          <Typography variant="body2">
            {tracking.customer_address || 'Address unavailable'}
          </Typography>

          <Typography variant="caption" color="text.secondary">
            {customer
              ? `${customer[0].toFixed(6)}, ${customer[1].toFixed(6)}`
              : 'GPS coordinates unavailable'}
          </Typography>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2, flex: 1 }}>
          <Typography color="primary.main" fontWeight={700}>
            Partner Location
          </Typography>

          <Typography variant="body2">
            {tracking.partner_name || 'Partner unavailable'}
          </Typography>

          <Typography variant="caption" color="text.secondary">
            {partner
              ? `${partner[0].toFixed(6)}, ${partner[1].toFixed(6)}`
              : 'GPS coordinates unavailable'}
          </Typography>
        </Paper>

      </Stack>

      {/* TRACKING STATUS */}
      <Stack direction="row" flexWrap="wrap" gap={1}>
        <Chip
          size="small"
          label={
            tracking.is_location_fresh
              ? 'GPS Updated Recently'
              : 'GPS Data Stale'
          }
          color={tracking.is_location_fresh ? 'success' : 'warning'}
        />

        <Chip
          size="small"
          variant="outlined"
          label={`Last update: ${lastUpdated}`}
        />

        {tracking.distance_km != null && (
          <Chip
            size="small"
            variant="outlined"
            label={`Straight-line distance: ${tracking.distance_km} km`}
          />
        )}
      </Stack>

      {error && <Alert severity="warning">{error}</Alert>}

      {/* MAP */}
      <Box
        sx={{
          height: { xs: 350, sm: 480 },
          borderRadius: 2,
          overflow: 'hidden',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        <MapContainer
          key={`${tracking.booking_id}-${customer?.join(',')}-${partner?.join(',')}`}
          center={mapCenter}
          zoom={14}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapBounds
            customer={customer}
            partner={partner}
          />

          {customer && (
            <CircleMarker
              center={customer}
              radius={10}
              pathOptions={{
                color: '#15803d',
                fillColor: '#22c55e',
                fillOpacity: 0.9,
              }}
            >
              <Popup>
                <strong>Customer Location</strong>
                <br />
                {tracking.customer_address}
              </Popup>
            </CircleMarker>
          )}

          {partner && (
            <CircleMarker
              center={partner}
              radius={10}
              pathOptions={{
                color: '#1d4ed8',
                fillColor: '#3b82f6',
                fillOpacity: 0.9,
              }}
            >
              <Popup>
                <strong>Partner Location</strong>
                <br />
                {tracking.partner_name}
              </Popup>
            </CircleMarker>
          )}

          {customer && partner && (
            <Polyline
              positions={[partner, customer]}
              pathOptions={{
                color: '#2563eb',
                weight: 4,
                dashArray: '8 8',
              }}
            />
          )}

        </MapContainer>
      </Box>

      {!active && (
        <Alert severity="info">
          Live tracking is unavailable because this booking is no longer active.
        </Alert>
      )}

      {active && !partner && (
        <Alert severity="warning">
          Waiting for the partner's GPS coordinates.
        </Alert>
      )}

      <Typography variant="caption" color="text.secondary">
        Location refresh interval: 15 seconds while this dialog is open.
        The displayed line is a straight-line connection, not a road route.
      </Typography>

    </Stack>
  );
}

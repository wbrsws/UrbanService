import React, { useCallback, useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import {
  Container,
  Typography,
  Box,
  Paper,
  Stack,
  Chip,
  Button,
  Alert,
  CircularProgress,
  Divider,
  Rating,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import PersonIcon from '@mui/icons-material/Person';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import StarOutlineIcon from '@mui/icons-material/StarOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import axiosClient from '../../api/axiosClient';
import RatingModal from '../../components/customer/RatingModal';
import InvoiceModal from '../../components/InvoiceModal';

// Fix Leaflet default marker assets in Vite builds
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

function RecenterOnPartner({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (lat && lng) {
      map.panTo([lat, lng], { animate: true });
    }
  }, [lat, lng, map]);
  return null;
}

function getBookingConfiguration(value) {
  if (!value) return null;
  if (typeof value === 'object') return value;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return null;
}

function getItemLabel(item, fallback) {
  if (typeof item === 'string' || typeof item === 'number') return String(item);
  return item?.option_name || item?.addon_name || item?.name || item?.title || fallback;
}

function BookingConfigurationDetails({ configuration }) {
  if (!configuration) return null;

  const selectedOptions = Array.isArray(configuration.selectedOptions)
    ? configuration.selectedOptions
    : [];
  const selectedAddons = Array.isArray(configuration.selectedAddons)
    ? configuration.selectedAddons
    : [];
  const pricing = configuration.pricing && typeof configuration.pricing === 'object'
    ? configuration.pricing
    : null;
  const hasDetails = selectedOptions.length || selectedAddons.length || pricing;

  if (!hasDetails) return null;

  const money = (value) => {
    const amount = Number(value);
    return Number.isFinite(amount) ? `₹${amount.toFixed(2)}` : '—';
  };

  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{
        mt: 1.25,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: '10px !important',
        '&:before': { display: 'none' },
        overflow: 'hidden',
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon />}
        sx={{
          minHeight: 42,
          px: { xs: 1.25, sm: 2 },
          '& .MuiAccordionSummary-content': { my: 0.8 },
        }}
      >
        <Typography sx={{ fontSize: { xs: 11, sm: 13 }, fontWeight: 750 }}>
          Booking configuration
          <Typography component="span" sx={{ ml: 0.8, color: 'text.secondary', fontSize: { xs: 9, sm: 11 }, fontWeight: 400 }}>
            {selectedOptions.length + selectedAddons.length} selected item(s)
          </Typography>
        </Typography>
      </AccordionSummary>
      <AccordionDetails sx={{ px: { xs: 1.25, sm: 2 }, pt: 0, pb: 1.5 }}>
        {selectedOptions.length > 0 && (
          <Box sx={{ mb: selectedAddons.length || pricing ? 1.25 : 0 }}>
            <Typography sx={{ mb: 0.5, fontSize: { xs: 10, sm: 12 }, fontWeight: 700, color: 'text.secondary' }}>
              Selected options / packages
            </Typography>
            <Stack spacing={0.45}>
  {selectedOptions.map((item, index) => (
    <Stack
      key={item?.optionId || item?.option_id || item?.id || index}
      direction="row"
      justifyContent="space-between"
      spacing={1}
    >
      <Typography
        sx={{
          fontSize: { xs: 10, sm: 12 },
          overflowWrap: 'anywhere',
        }}
      >
        {item?.optionName ||
          item?.option_name ||
          item?.name ||
          getItemLabel(item, `Option ${index + 1}`)}
      </Typography>

      {(item?.priceValue ?? item?.price_value ?? item?.price) != null && (
        <Typography
          sx={{
            fontSize: { xs: 10, sm: 12 },
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          {money(item.priceValue ?? item.price_value ?? item.price)}
        </Typography>
      )}
    </Stack>
  ))}
</Stack>
          </Box>
        )}

        {selectedAddons.length > 0 && (
          <Box sx={{ mb: pricing ? 1.25 : 0 }}>
            <Typography sx={{ mb: 0.5, fontSize: { xs: 10, sm: 12 }, fontWeight: 700, color: 'text.secondary' }}>
              Add-ons
            </Typography>
            <Stack spacing={0.45}>
              {selectedAddons.map((item, index) => (
                <Stack key={item?.addon_id || item?.id || index} direction="row" justifyContent="space-between" spacing={1}>
                  <Typography sx={{ fontSize: { xs: 10, sm: 12 }, overflowWrap: 'anywhere' }}>
                    {getItemLabel(item, `Add-on ${index + 1}`)}
                  </Typography>
                  {item?.price != null && (
                    <Typography sx={{ fontSize: { xs: 10, sm: 12 }, fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {money(item.price)}
                    </Typography>
                  )}
                </Stack>
              ))}
            </Stack>
          </Box>
        )}

        {pricing && (
          <Box sx={{ pt: 1, borderTop: '1px dashed', borderColor: 'divider' }}>
            <Typography sx={{ mb: 0.6, fontSize: { xs: 10, sm: 12 }, fontWeight: 700, color: 'text.secondary' }}>
              Price breakdown
            </Typography>
            <Stack spacing={0.4}>
              {[
                ['Base price', pricing.base_price],
                ['Options', pricing.options_total],
                ['Add-ons', pricing.addons_total],
              ].filter(([, value]) => value != null).map(([label, value]) => (
                <Stack key={label} direction="row" justifyContent="space-between">
                  <Typography sx={{ fontSize: { xs: 10, sm: 12 }, color: 'text.secondary' }}>{label}</Typography>
                  <Typography sx={{ fontSize: { xs: 10, sm: 12 } }}>{money(value)}</Typography>
                </Stack>
              ))}
              {pricing.gross_amount != null && (
                <Stack direction="row" justifyContent="space-between" sx={{ pt: 0.5, mt: 0.3, borderTop: '1px solid', borderColor: 'divider' }}>
                  <Typography sx={{ fontSize: { xs: 10, sm: 12 }, fontWeight: 750 }}>Booking total</Typography>
                  <Typography sx={{ fontSize: { xs: 10, sm: 12 }, fontWeight: 800, color: 'primary.main' }}>{money(pricing.gross_amount)}</Typography>
                </Stack>
              )}
            </Stack>
          </Box>
        )}
      </AccordionDetails>
    </Accordion>
  );
}

const STATUS_COLOR = {
  PENDING_ASSIGNMENT: 'warning',
  ASSIGNED: 'info',
  EN_ROUTE: 'info',
  IN_PROGRESS: 'primary',
  COMPLETED: 'success',
  CANCELLED: 'error',
};

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');
  const [ratingBooking, setRatingBooking] = useState(null);
  const [invoiceBookingId, setInvoiceBookingId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await axiosClient.get('/bookings/my');
      setBookings(Array.isArray(data.bookings) ? data.bookings : []);
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const hasEnRoute = bookings.some((b) => b.status === 'EN_ROUTE');

  useEffect(() => {
    if (!hasEnRoute) return;
    const timer = setInterval(() => {
      axiosClient
        .get('/bookings/my')
        .then(({ data }) => {
          if (Array.isArray(data.bookings)) setBookings(data.bookings);
        })
        .catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [hasEnRoute]);

  const handleCancelBooking = async (bookingId) => {
    setCancellingId(bookingId);
    setError('');
    try {
      await axiosClient.patch(`/bookings/${bookingId}/cancel`);
      setReviewNotice('Booking cancelled successfully.');
      fetchBookings();
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <Container
      maxWidth="md"
      sx={{
        px: { xs: 1.25, sm: 2 },
        pt: { xs: 1.5, sm: 3 },
        pb: { xs: 3, sm: 4 },
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{
          justifyContent: 'space-between',
          alignItems: 'center',
          mb: { xs: 1.5, sm: 3 },
        }}
      >
        <Box>
          <Typography sx={{ fontSize: { xs: 21, sm: 30 }, lineHeight: 1.2, fontWeight: 850 }}>
            My Bookings
          </Typography>
          <Typography sx={{ mt: 0.35, fontSize: { xs: 10.5, sm: 13 }, lineHeight: 1.45, color: "text.secondary" }}>
            Track your service status, assigned technician, completion OTP, and invoices.
          </Typography>
        </Box>
        <Button
          size="small"
          variant="outlined"
          startIcon={<RefreshIcon />}
          onClick={fetchBookings}
          disabled={loading}
          sx={{ flexShrink: 0, minHeight: { xs: 32, sm: 38 }, px: { xs: 1, sm: 1.8 }, fontSize: { xs: 10, sm: 12 } }}
        >
          Refresh
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: { xs: 1.2, sm: 3 }, py: { xs: 0.25, sm: 1 }, fontSize: { xs: 10, sm: 13 } }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {reviewNotice && (
        <Alert severity="success" sx={{ mb: { xs: 1.2, sm: 3 }, py: { xs: 0.25, sm: 1 }, fontSize: { xs: 10, sm: 13 } }} onClose={() => setReviewNotice('')}>
          {reviewNotice}
        </Alert>
      )}

      {loading ? (
        <Box
  sx={{
    display: 'flex',
    justifyContent: 'center',
    py: 6,
  }}
>
  <CircularProgress />
</Box>
      ) : bookings.length === 0 ? (
        <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 4 }, textAlign: "center", borderRadius: 2 }}>
          <Typography variant="h6" gutterBottom>
            No bookings yet
          </Typography>
          <Typography sx={{ fontSize: { xs: 9.5, sm: 13 }, color: "text.secondary", lineHeight: 1.4 }}>
            Select a service in your active zone to place your first booking.
          </Typography>
        </Paper>
      ) : (
        <Stack spacing={{ xs: 1.25, sm: 2.5 }}>
          {bookings.map((booking) => {
            const qty = Number(booking.quantity) || 1;
            const bookingConfiguration = getBookingConfiguration(booking.booking_configuration);
            const isActiveJob = !['COMPLETED', 'CANCELLED'].includes(booking.status);
            const canCancel = ['PENDING_ASSIGNMENT', 'ASSIGNED'].includes(booking.status);
            const isCompleted = booking.status === 'COMPLETED';
            const partnerLat = Number(booking.partner_lat);
            const partnerLng = Number(booking.partner_lng);
            const customerLat = Number(booking.customer_lat);
            const customerLng = Number(booking.customer_lng);
            const hasCoordinates =
              Boolean(booking.partner_lat) &&
              Boolean(booking.partner_lng) &&
              Boolean(booking.customer_lat) &&
              Boolean(booking.customer_lng);

            return (
              <Paper key={booking.id} variant="outlined" sx={{ p: { xs: 1.25, sm: 3 }, borderRadius: { xs: 2, sm: 2.5 }, borderColor: "#E7E3F2" }}>
                <Stack
                  direction="row"
                  spacing={0.8}
                  sx={{
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                  }}
                >
                  <Box>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        mb: 0.5,
                      }}
                    >
                      <Typography sx={{ fontSize: { xs: 13, sm: 20 }, lineHeight: 1.3, fontWeight: 800, minWidth: 0 }}>
                        {booking.service_title}
                        {qty > 1 ? ` × ${qty}` : ''}
                      </Typography>
                      <Chip label={booking.booking_code} size="small" variant="outlined" sx={{ height: { xs: 20, sm: 24 }, fontSize: { xs: 8, sm: 10 }, maxWidth: "100%" }} />
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      {booking.service_category} • {booking.zone_name}
                      {qty > 1 ? ` • ${qty} units` : ''}
                    </Typography>
                    <Typography sx={{ fontSize: { xs: 9.5, sm: 13 }, color: "text.secondary", mt: 0.35, lineHeight: 1.4 }}>
                      Scheduled: <strong>{booking.scheduled_date}</strong> ({booking.scheduled_slot})
                    </Typography>
                    <Typography sx={{ display: "block", mt: 0.25, fontSize: { xs: 9, sm: 12 }, color: "text.secondary", lineHeight: 1.4, overflowWrap: "anywhere" }}>
                      Address: {booking.address_line}
                    </Typography>
                  </Box>

                  <Stack
                    spacing={{ xs: 0.5, sm: 1 }}
                    sx={{
                      alignItems: 'flex-end',
                      flexShrink: 0,
                    }}
                  >
                    <Chip
                      label={booking.status.replace('_', ' ')}
                      color={STATUS_COLOR[booking.status] || 'default'}
                      size="small"
                      sx={{ height: { xs: 21, sm: 24 }, fontSize: { xs: 9, sm: 11 } }}
                    />
                    <Typography sx={{ fontSize: { xs: 12, sm: 16 }, fontWeight: 850, color: "primary.main", whiteSpace: "nowrap" }}>
                      ₹{Number(booking.gross_amount).toFixed(2)} ({booking.payment_method})
                    </Typography>
                  </Stack>
                </Stack>

                <BookingConfigurationDetails configuration={bookingConfiguration} />

                <Divider sx={{ my: { xs: 1, sm: 2 } }} />

                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={{ xs: 1, sm: 2 }}
                  sx={{
                    justifyContent: 'space-between',
                    alignItems: { xs: 'stretch', sm: 'center' },
                  }}
                >
                  <Stack
                    direction="row"
                    spacing={0.7}
                    sx={{
                      alignItems: 'center',
                      minWidth: 0,
                    }}
                  >
                    <PersonIcon color="action" fontSize="small" />
                    <Typography sx={{ fontSize: { xs: 10, sm: 13 }, lineHeight: 1.4, overflowWrap: "anywhere" }}>
                      {booking.partner_name ? (
                        <>
                          Partner: <strong>{booking.partner_name}</strong> ({booking.partner_phone})
                          {Number(booking.partner_rating) > 0 && (
                            <> • ★ {Number(booking.partner_rating).toFixed(1)}</>
                          )}
                        </>
                      ) : (
                        'Assigning a verified partner in your zone...'
                      )}
                    </Typography>
                  </Stack>

                  <Stack
                    direction="row"
                    spacing={{ xs: 0.7, sm: 1.5 }}
                    useFlexGap
                    sx={{
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    {isActiveJob && (
                      <Paper
                        elevation={0}
                        sx={{
                          px: { xs: 1, sm: 2 },
                          py: { xs: 0.55, sm: 0.75 },
                          bgcolor: '#eff6ff',
                          border: '1px dashed #1565c0',
                          borderRadius: 1.5,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 0.7,
                        }}
                      >
                        <LockOpenIcon color="primary" fontSize="small" />
                        <Typography sx={{ fontSize: { xs: 10, sm: 13 }, color: "primary.dark" }}>
                          Completion OTP: <strong>{booking.completion_otp}</strong>
                        </Typography>
                      </Paper>
                    )}

                    {canCancel && (
                      <Button
                        size="small"
                        sx={{ minHeight: 32, fontSize: { xs: 9.5, sm: 12 }, px: { xs: 1, sm: 1.5 } }}
                        color="error"
                        variant="outlined"
                        startIcon={<CancelOutlinedIcon />}
                        disabled={cancellingId === booking.id}
                        onClick={() => handleCancelBooking(booking.id)}
                      >
                        {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                      </Button>
                    )}

                    {isCompleted && (
                      <Button
                        size="small"
                        sx={{ minHeight: 32, fontSize: { xs: 9.5, sm: 12 }, px: { xs: 1, sm: 1.5 } }}
                        variant="outlined"
                        startIcon={<ReceiptLongIcon />}
                        onClick={() => setInvoiceBookingId(booking.id)}
                      >
                        View Invoice
                      </Button>
                    )}

                    {isCompleted &&
                      (booking.review_id ? (
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ alignItems: 'center' }}
                        >
                          <Rating value={Number(booking.review_rating)} readOnly size="small" />
                          <Typography variant="caption" color="text.secondary">
                            Rated
                          </Typography>
                        </Stack>
                      ) : (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<StarOutlineIcon />}
                          onClick={() => setRatingBooking(booking)}
                        >
                          Rate Service
                        </Button>
                      ))}
                  </Stack>
                </Stack>

                {booking.status === 'EN_ROUTE' && (
                  <Box mt={{ xs: 1.25, sm: 2.5 }}>
                    {hasCoordinates ? (
                      <Box
                        sx={{
                          height: { xs: 185, sm: 240 },
                          width: '100%',
                          borderRadius: { xs: 1.5, sm: 2 },
                          overflow: "hidden",
                          border: '1px solid #cbd5e1',
                        }}
                      >
                        <MapContainer
                          center={[partnerLat, partnerLng]}
                          zoom={14}
                          style={{ height: '100%', width: '100%' }}
                        >
                          <TileLayer
                            attribution="&copy; OpenStreetMap contributors"
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          />
                          <RecenterOnPartner lat={partnerLat} lng={partnerLng} />
                          <Marker position={[partnerLat, partnerLng]}>
                            <Popup>Partner: {booking.partner_name}</Popup>
                          </Marker>
                          <Marker position={[customerLat, customerLng]}>
                            <Popup>Your Location</Popup>
                          </Marker>
                          <Polyline
                            positions={[
                              [partnerLat, partnerLng],
                              [customerLat, customerLng],
                            ]}
                            color="#1565c0"
                          />
                        </MapContainer>
                      </Box>
                    ) : (
                      <Alert severity="info" sx={{ fontSize: { xs: 10, sm: 13 }, py: { xs: 0.25, sm: 1 } }}>
                        {booking.partner_name} is on the way. Waiting for partner GPS signal...
                      </Alert>
                    )}
                  </Box>
                )}
              </Paper>
            );
          })}
        </Stack>
      )}

      <InvoiceModal
        open={Boolean(invoiceBookingId)}
        bookingId={invoiceBookingId}
        onClose={() => setInvoiceBookingId(null)}
      />

      <RatingModal
        booking={ratingBooking}
        open={Boolean(ratingBooking)}
        onClose={() => setRatingBooking(null)}
        onReviewSubmitted={() => {
          setReviewNotice('Thank you! Your rating has been recorded.');
          fetchBookings();
        }}
      />
    </Container>
  );
}
import React, { useCallback, useEffect, useState } from 'react';
import {
  Dialog,
  Box,
  Typography,
  Stack,
  TextField,
  Button,
  Divider,
  RadioGroup,
  FormControlLabel,
  Radio,
  FormControl,
  FormLabel,
  Alert,
  MenuItem,
  IconButton,
  Paper,
  Chip,
  CircularProgress,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import axiosClient from '../../api/axiosClient';
import { useLocation } from '../../context/LocationContext';

const FALLBACK_SLOTS = [
  '09:00 AM - 11:00 AM',
  '11:30 AM - 01:30 PM',
  '02:00 PM - 04:00 PM',
  '04:30 PM - 06:30 PM',
];

const WORK_END_MINUTES = 21 * 60; // 9:00 PM IST

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(true), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function getIstDateString(offsetDays = 0) {
  const base = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(base);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function getIstMinutesNow() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return Number(map.hour) * 60 + Number(map.minute);
}

function parseTimeToMinutes(timeStr) {
  const match = String(timeStr || '')
    .trim()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;

  let hours = Number.parseInt(match[1], 10);
  const minutes = Number.parseInt(match[2], 10);
  const period = match[3] ? match[3].toUpperCase() : null;

  if (period === 'AM') {
    if (hours === 12) hours = 0;
  } else if (period === 'PM') {
    if (hours !== 12) hours += 12;
  }

  return hours * 60 + minutes;
}

function parseSlotStartMinutes(slotStr) {
  const startPart = String(slotStr || '').split(' - ')[0];
  return parseTimeToMinutes(startPart);
}

function parseSlotEndMinutes(slotStr) {
  const parts = String(slotStr || '').split(' - ');
  if (parts.length < 2) return null;
  return parseTimeToMinutes(parts[1]);
}

function isSlotPastForDate(slotStr, scheduledDate) {
  const todayIst = getIstDateString(0);
  const normalizedDate = String(scheduledDate || '').trim();

  if (normalizedDate < todayIst) return true;
  if (normalizedDate > todayIst) return false;

  const startMins = parseSlotStartMinutes(slotStr);
  if (startMins === null) return false;

  return startMins <= getIstMinutesNow();
}

function doesSlotExceedCutoff(slotStr, durationMins, quantity) {
  const startMins = parseSlotStartMinutes(slotStr);
  if (startMins === null) return false;

  const endMins = parseSlotEndMinutes(slotStr);
  const effectiveStart = Math.max(startMins, endMins ?? startMins);
  const totalWorkMins = Math.max(1, Number(durationMins) || 60) * Math.max(1, Number(quantity) || 1);

  return effectiveStart + totalWorkMins > WORK_END_MINUTES;
}

export default function CheckoutDrawer({
  service,
  open,
  onClose,
  onBookingCreated,
  onRequireLogin,
}) {
  const { coords, zone } = useLocation();

  const [quantity, setQuantity] = useState(1);
  const [addressLine, setAddressLine] = useState('');
  const [scheduledDate, setScheduledDate] = useState(() => getIstDateString(0));
  const [slotAvailability, setSlotAvailability] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [scheduledSlot, setScheduledSlot] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('COD');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const isLoggedIn = Boolean(localStorage.getItem('token'));

  const normalizeSlotsList = useCallback(
    (rawSlots, dateStr) => {
      return rawSlots.map((item) => {
        const isPast = Boolean(item.is_past) || isSlotPastForDate(item.slot, dateStr);
        const exceedsCutoff =
          Boolean(item.exceeds_cutoff) ||
          doesSlotExceedCutoff(item.slot, service?.duration_mins, quantity);
        const rawCount = Number(item.available_partners || 0);
        const count = isPast || exceedsCutoff ? 0 : rawCount;

        return {
          slot: item.slot,
          available_partners: count,
          is_available: !isPast && !exceedsCutoff && count > 0,
          is_past: isPast,
          exceeds_cutoff: exceedsCutoff,
        };
      });
    },
    [service?.duration_mins, quantity]
  );

  const fetchAvailability = useCallback(async () => {
    if (!open || !service?.id || !scheduledDate) return;

    const hasCoords =
      typeof coords?.lat === 'number' &&
      typeof coords?.lng === 'number' &&
      !Number.isNaN(coords.lat) &&
      !Number.isNaN(coords.lng);

    if (!zone?.id && !hasCoords) {
      setSlotAvailability([]);
      setScheduledSlot('');
      return;
    }

    setLoadingSlots(true);
    try {
      const params = {
        service_id: service.id,
        date: scheduledDate,
        quantity,
      };
      if (zone?.id) params.zone_id = zone.id;
      if (hasCoords) {
        params.lat = coords.lat;
        params.lng = coords.lng;
      }

      const { data } = await axiosClient.get('/bookings/availability', { params });
      const rawSlots = Array.isArray(data?.slots) ? data.slots : [];
      const normalized = normalizeSlotsList(rawSlots, scheduledDate);
      setSlotAvailability(normalized);

      setScheduledSlot((prevSlot) => {
        const currentStillAvailable = normalized.some(
          (s) => s.slot === prevSlot && s.is_available
        );
        if (currentStillAvailable) return prevSlot;
        const firstAvailable = normalized.find((s) => s.is_available);
        return firstAvailable ? firstAvailable.slot : '';
      });
    } catch (err) {
      const fallback = normalizeSlotsList(
        FALLBACK_SLOTS.map((slot) => ({
          slot,
          available_partners: 0,
          is_available: false,
        })),
        scheduledDate
      );
      setSlotAvailability(fallback);
      setScheduledSlot('');
      setError(
        err.response?.data?.error || 'Could not check slot availability for the selected date.'
      );
    } finally {
      setLoadingSlots(false);
    }
  }, [
    open,
    service?.id,
    scheduledDate,
    quantity,
    zone?.id,
    coords?.lat,
    coords?.lng,
    normalizeSlotsList,
  ]);

  useEffect(() => {
    const incomingQuantity = Number(service?.bookingOptions?.quantity);
    setQuantity(
      Number.isFinite(incomingQuantity) && incomingQuantity >= 1
        ? Math.min(10, Math.floor(incomingQuantity))
        : 1
    );
    setError('');
    setConfirmedBooking(null);
  }, [service?.id, service?.bookingOptions?.quantity]);

  useEffect(() => {
    if (open && !confirmedBooking) {
      fetchAvailability();
    }
  }, [open, confirmedBooking, fetchAvailability]);

  if (!service) return null;

  const selectedPricing = service.bookingOptions?.pricing || {};
  const unitPrice = Number(
    selectedPricing.unitPrice ?? service.bookingOptions?.unitPrice ?? service.base_price ?? 0
  );
  const fixedAddons = Number(selectedPricing.addonFixed || 0);
  const totalPayable = unitPrice * quantity + fixedAddons;
  const totalDurationMins =
    Number(selectedPricing.estimatedDuration || service.duration_mins || 0) * quantity;
  const selectedPackageOptions = Array.isArray(service.bookingOptions?.selectedOptions)
    ? service.bookingOptions.selectedOptions
    : [];
  const selectedAddonDetails = Array.isArray(service.bookingOptions?.selectedAddons)
    ? service.bookingOptions.selectedAddons
    : [];
  const hasSelectedConfiguration =
    selectedPackageOptions.length > 0 || selectedAddonDetails.length > 0;

  const displayedSlots = normalizeSlotsList(
    slotAvailability.length > 0
      ? slotAvailability
      : FALLBACK_SLOTS.map((slot) => ({
          slot,
          available_partners: 0,
          is_available: false,
        })),
    scheduledDate
  );

  const hasAnyAvailableSlot = displayedSlots.some((s) => s.is_available);

  const handleClose = () => {
    setQuantity(1);
    setError('');
    setConfirmedBooking(null);
    onClose();
  };

  const launchRazorpayCheckout = async ({ bookingData, payload }) => {
    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded || !window.Razorpay) {
      setError('Unable to load Razorpay checkout SDK. Please check your connection and try again.');
      setSubmitting(false);
      return;
    }

    // Expects backend POST /bookings returns { booking, razorpayOrder: { id, amount, currency, keyId } }
    const order = bookingData.razorpayOrder || bookingData.order;
    const keyId =
      order?.keyId || order?.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID || '';

    if (!order?.id || !keyId) {
      setError('Online payment order could not be initialized. Please try again.');
      setSubmitting(false);
      return;
    }

    const options = {
      key: keyId,
      amount: order.amount, // in paise
      currency: order.currency || 'INR',
      name: 'UrbanService',
      description: `${service.title} × ${payload.quantity}`,
      order_id: order.id,
      notes: {
        booking_id: String(bookingData.booking?.id || ''),
        booking_code: String(bookingData.booking?.booking_code || ''),
      },
      handler: async (response) => {
        try {
          const { data: verifyData } = await axiosClient.post('/payments/razorpay/verify', {
            booking_id: bookingData.booking?.id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });

          const finalBooking = verifyData.booking || bookingData.booking;
          setConfirmedBooking(finalBooking);
          onBookingCreated?.(finalBooking);
        } catch (verifyErr) {
          setError(
            verifyErr.response?.data?.error ||
              'Payment verification failed. Please contact support if amount was debited.'
          );
          fetchAvailability();
        } finally {
          setSubmitting(false);
        }
      },
      modal: {
        ondismiss: () => {
          setError('Payment was cancelled before completion.');
          setSubmitting(false);
          fetchAvailability();
        },
      },
      theme: {
        color: '#4338CA',
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (paymentErr) => {
      setError(
        paymentErr?.error?.description || 'Online payment failed. Please try another method.'
      );
      setSubmitting(false);
      fetchAvailability();
    });
    rzp.open();
  };

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    setError('');

    if (!isLoggedIn) {
      setError('Please log in to place a booking.');
      return;
    }

    if (!zone?.id) {
      setError('Please select a valid serviceable location before booking.');
      return;
    }

    if (
      !scheduledSlot ||
      !hasAnyAvailableSlot ||
      isSlotPastForDate(scheduledSlot, scheduledDate) ||
      doesSlotExceedCutoff(scheduledSlot, service.duration_mins, quantity)
    ) {
      setError(
        'Selected time slot is unavailable, has passed, or extends past 9:00 PM IST. Please pick another slot.'
      );
      fetchAvailability();
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
            service_id: service.id,
            zone_id: zone.id,
            lat: coords.lat,
            lng: coords.lng,
            quantity,
            address_line: addressLine.trim(),
            scheduled_date: scheduledDate,
            scheduled_slot: scheduledSlot,
            payment_method: paymentMethod,

            // Selected package, options and add-ons
            booking_configuration: {
              ...(service.bookingOptions || {}),
              quantity,
            },
          };

      const { data } = await axiosClient.post('/bookings', payload);

      if (paymentMethod === 'ONLINE') {
        await launchRazorpayCheckout({ bookingData: data, payload });
        return;
      }

      setConfirmedBooking(data.booking);
      onBookingCreated?.(data.booking);
      setSubmitting(false);
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        'Could not place booking. Please ensure you are logged in and try again.';
      setError(msg);
      if (err.response?.status === 409) {
        fetchAvailability();
      }
      setSubmitting(false);
    }
  };

  const todayIstStr = getIstDateString(0);

  return (
     <Dialog
  open={open}
  onClose={handleClose}
  fullWidth
  maxWidth="sm"
  scroll="paper"
  slotProps={{
    backdrop: {
      sx: {
        backgroundColor: 'rgba(8, 12, 28, 0.72)',
        backdropFilter: 'blur(7px)',
        WebkitBackdropFilter: 'blur(7px)',
      },
    },
    paper: {
      sx: {
        width: { xs: 'calc(100% - 16px)', sm: '100%' },
        maxWidth: { xs: 440, sm: 460 },
        maxHeight: 'calc(100dvh - 20px)',
        m: { xs: 1, sm: 2 },
        borderRadius: { xs: '14px', sm: '16px' },
        bgcolor: '#FFFFFF',
        overflow: 'hidden',
        boxShadow: '0 24px 80px rgba(0,0,0,0.30)',
      },
    },
  }}
>
      <Box
  sx={{
    width: '100%',
    boxSizing: 'border-box',
    p: { xs: 1.75, sm: 2.5, md: 3 },
    pt: { xs: 1.5, sm: 2.5 },
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    pb: { xs: 3, sm: 3 },
    scrollbarWidth: 'thin',
    '&::-webkit-scrollbar': {
      width: '5px',
    },
    '&::-webkit-scrollbar-thumb': {
      backgroundColor: '#CBD5E1',
      borderRadius: 5,
    },
  }}
>
        <Box
          sx={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            gap: 1.5,
            minHeight: 58,
            pr: 7,
            mx: { xs: -1.75, sm: -2.5, md: -3 },
            mt: { xs: -1.5, sm: -2.5 },
            mb: { xs: 1.5, sm: 2.5 },
            px: { xs: 2, sm: 2.5, md: 3 },
            py: { xs: 1.8, sm: 2.2 },
            color: '#FFFFFF',
            bgcolor: "#1d2731",
            boxShadow: '0 4px 14px rgba(67, 56, 202, 0.18)',
          }}
        >
          <Box sx={{ minWidth: 0, flex: 1, pr: 1 }}>
            <Typography
              sx={{
                fontSize: { xs: 16, sm: 20 },
                fontWeight: 800,
                color: '#FFFFFF',
                lineHeight: 1.25,
              }}
            >
              {confirmedBooking ? 'Booking Confirmed' : 'Complete Your Booking'}
            </Typography>
            <Typography sx={{ mt: 0.35, fontSize: { xs: 10, sm: 11 }, color: 'rgba(255,255,255,0.82)' }}>
              {confirmedBooking ? 'Your service request is confirmed' : 'Review your details and schedule your service'}
            </Typography>
          </Box>
          <IconButton
            onClick={handleClose}
            size="small"
            aria-label="Close checkout"
            sx={{
              position: 'absolute',
              right: { xs: 8, sm: 12 },
              top: '50%',
              transform: 'translateY(-50%)',
              flexShrink: 0,
              color: '#FFFFFF',
              width: 38,
              height: 38,
              bgcolor: 'rgba(255,255,255,0.14)',
              border: '1px solid rgba(255,255,255,0.28)',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.24)' },
            }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        <Divider sx={{ mb: { xs: 1.5, sm: 2.5 }, borderColor: '#E7E3F2' }} />

        {confirmedBooking ? (
          <Stack spacing={{ xs: 1.5, sm: 2.5 }}>
            <Alert icon={<CheckCircleOutlineIcon />} severity="success">
              Your service request <strong>{confirmedBooking.booking_code}</strong> has been placed!
            </Alert>

            <Paper
              variant="outlined"
              sx={{ p: { xs: 1.75, sm: 2.5 }, textAlign: 'center', bgcolor: '#F5F3FF', borderRadius: 2.5, borderColor: '#E7E3F2' }}
            >
              <Typography variant="overline" color="text.secondary" display="block">
                Service Completion OTP
              </Typography>
              <Typography
                sx={{ fontSize: { xs: 36, sm: 48 }, fontWeight: 850, letterSpacing: { xs: 5, sm: 7 }, color: '#4338CA', my: { xs: 0.6, sm: 1 } }}
              >
                {confirmedBooking.completion_otp}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Share this 4-digit code with your service partner only after the work is finished.
              </Typography>
            </Paper>

            <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2, borderColor: '#E7E3F2' }}>
              <Stack spacing={{ xs: 0.75, sm: 1 }}>
                <Typography variant="body2">
                  <strong>Service:</strong> {service.title}
                  {(confirmedBooking.quantity || quantity) > 1
                    ? ` × ${confirmedBooking.quantity || quantity}`
                    : ''}
                </Typography>
                <Typography variant="body2">
                  <strong>Total Amount:</strong> ₹
                  {Number(confirmedBooking.gross_amount || totalPayable).toFixed(2)}
                </Typography>
                <Typography variant="body2">
                  <strong>Payment:</strong> {confirmedBooking.payment_method || paymentMethod}
                </Typography>
                <Typography variant="body2">
                  <strong>Zone:</strong> {zone?.zone_name}
                </Typography>
                <Typography variant="body2">
                  <strong>Schedule:</strong> {confirmedBooking.scheduled_date} (
                  {confirmedBooking.scheduled_slot})
                </Typography>
                <Typography variant="body2">
                  <strong>Status:</strong> {confirmedBooking.status}
                </Typography>
                {confirmedBooking.partner_name && (
                  <Typography variant="body2">
                    <strong>Assigned Partner:</strong> {confirmedBooking.partner_name} (
                    {confirmedBooking.partner_phone})
                  </Typography>
                )}
              </Stack>
            </Paper>

            <Button
              variant="contained"
              fullWidth
              onClick={handleClose}
              sx={{ minHeight: { xs: 42, sm: 46 }, borderRadius: 2, bgcolor: '#4338CA', fontWeight: 750, textTransform: 'none', '&:hover': { bgcolor: '#3730A3' } }}
            >
              Done
            </Button>
          </Stack>
        ) : (
          <Box component="form" onSubmit={handleConfirmBooking}>
            <Stack
              spacing={{ xs: 1.25, sm: 2 }}
              sx={{
                '& .MuiTextField-root .MuiInputBase-root': {
                  fontSize: { xs: 12, sm: 14 },
                  borderRadius: 2,
                },
                '& .MuiInputLabel-root': {
                  fontSize: { xs: 11, sm: 13 },
                },
              }}
            >
              <Paper
                variant="outlined"
                sx={{
                  p: { xs: 1.25, sm: 2 },
                  borderRadius: 2.5,
                  bgcolor: '#F8FAFC',
                  borderColor: '#E7E3F2',
                }}
              >
                <Typography sx={{ fontSize: { xs: 14, sm: 16 }, fontWeight: 800, color: '#17172F', lineHeight: 1.3 }}>
                  {service.title}
                </Typography>
                <Typography sx={{ fontSize: { xs: 10.5, sm: 12 }, color: '#64748B', mt: 0.35, mb: { xs: 0.9, sm: 1.2 } }}>
                  {service.category} • {service.duration_mins} mins / unit
                </Typography>
                <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Chip
                    icon={<LocationOnIcon />}
                    label={zone ? `${zone.zone_name}, ${zone.city}` : 'No active zone'}
                    size="small"
                    color="secondary"
                    sx={{ maxWidth: '72%', height: { xs: 23, sm: 28 }, fontSize: { xs: 9, sm: 11 }, '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' } }}
                  />
                  <Typography sx={{ fontSize: { xs: 16, sm: 20 }, fontWeight: 850, color: '#4338CA', whiteSpace: 'nowrap' }}>
                    ₹{unitPrice.toFixed(2)}
                  </Typography>
                </Stack>
              </Paper>

              {/* Selected package and add-ons */}
              {hasSelectedConfiguration && (
                <Paper
                  variant="outlined"
                  sx={{
                    p: { xs: 1.3, sm: 1.8 },
                    borderRadius: 2,
                    borderColor: '#E7E3F2',
                    bgcolor: '#FCFBFF',
                  }}
                >
                  <Typography
                    sx={{ fontSize: { xs: 12, sm: 14 }, fontWeight: 800, color: '#17172F', mb: 1.1 }}
                  >
                    Your Selected Options
                  </Typography>

                  {selectedPackageOptions.length > 0 && (
                    <Box sx={{ mb: selectedAddonDetails.length ? 1.2 : 0 }}>
                      <Typography sx={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.45, mb: 0.55 }}>
                        Package & variants
                      </Typography>
                      <Stack spacing={0.65}>
                        {selectedPackageOptions.map((option, index) => (
                          <Box
                            key={option.optionId ?? index}
                            sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.2 }}
                          >
                            <Box sx={{ minWidth: 0 }}>
                              <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: '#252344' }}>
                                {option.optionName || 'Selected option'}
                              </Typography>
                              {option.groupName && (
                                <Typography sx={{ fontSize: 9.5, color: '#64748B' }}>
                                  {option.groupName}
                                </Typography>
                              )}
                            </Box>
                            <Typography sx={{ flexShrink: 0, fontSize: 11, fontWeight: 700, color: '#4338CA', whiteSpace: 'nowrap' }}>
                              ₹{Number(option.priceValue || 0).toFixed(2)}
                            </Typography>
                          </Box>
                        ))}
                      </Stack>
                    </Box>
                  )}

                  {selectedAddonDetails.length > 0 && (
                    <Box>
                      <Divider sx={{ mb: 1 }} />
                      <Typography sx={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: 0.45, mb: 0.55 }}>
                        Add-on services
                      </Typography>
                      <Stack spacing={0.65}>
                        {selectedAddonDetails.map((addon, index) => (
                          <Box
                            key={addon.addonId ?? index}
                            sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.2 }}
                          >
                            <Box sx={{ minWidth: 0 }}>
                              <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: '#252344' }}>
                                {addon.addonName || 'Additional service'}
                              </Typography>
                              {addon.description && (
                                <Typography sx={{ fontSize: 9.5, color: '#64748B' }}>
                                  {addon.description}
                                </Typography>
                              )}
                              <Typography sx={{ fontSize: 9.5, color: '#64748B' }}>
                                {addon.pricingType === 'PER_UNIT' ? 'Charged per unit' : 'One-time charge'}
                              </Typography>
                            </Box>
                            <Typography sx={{ flexShrink: 0, fontSize: 11, fontWeight: 700, color: '#4338CA', whiteSpace: 'nowrap' }}>
                              +₹{Number(addon.price || 0).toFixed(2)}{addon.pricingType === 'PER_UNIT' ? ' / unit' : ''}
                            </Typography>
                          </Box>
                        ))}
                      </Stack>
                    </Box>
                  )}
                </Paper>
              )}

              {/* Quantity Selector */}
              <Paper
                variant="outlined"
                sx={{
                  p: { xs: 1.1, sm: 1.75 },
                  borderRadius: 2,
                  borderColor: '#E7E3F2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  columnGap: 1.5,
                  rowGap: 1.1,
                }}
              >
                <Box sx={{ flex: '1 1 125px', minWidth: 0 }}>
                  <Typography sx={{ fontSize: { xs: 12, sm: 14 }, fontWeight: 750, color: '#17172F' }}>
                    Quantity / Units
                  </Typography>
                  <Typography sx={{ fontSize: { xs: 9.5, sm: 11 }, color: '#64748B' }}>
                    ₹{unitPrice.toFixed(2)} × {quantity}
                    {totalDurationMins ? ` • Est. ${totalDurationMins} mins` : ''}
                  </Typography>
                </Box>

                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: 'center', ml: 'auto', flexShrink: 0 }}
                >
                  <IconButton
                    size="small"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    sx={{ width: { xs: 31, sm: 36 }, height: { xs: 31, sm: 36 }, border: '1px solid', borderColor: '#E7E3F2', borderRadius: 1.5 }}
                  >
                    <RemoveIcon fontSize="small" />
                  </IconButton>

                  <Typography
                    variant="body1"
                    fontWeight={700}
                    sx={{ minWidth: 26, textAlign: 'center' }}
                  >
                    {quantity}
                  </Typography>

                  <IconButton
                    size="small"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                    disabled={quantity >= 10}
                    sx={{
                      width: { xs: 31, sm: 36 },
                      height: { xs: 31, sm: 36 },
                      bgcolor: '#4338CA',
                      color: '#ffffff',
                      borderRadius: 1.5,
                      '&:hover': { bgcolor: '#3730A3' },
                      '&.Mui-disabled': { bgcolor: 'action.disabledBackground' },
                    }}
                  >
                    <AddIcon fontSize="small" />
                  </IconButton>
                </Stack>
              </Paper>

              {error && <Alert severity="error">{error}</Alert>}

              <TextField
                size="small"
                label="Flat / House No., Building & Street Address"
                multiline
                rows={2}
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                required
                fullWidth
              />

              <TextField
                size="small"
                label="Service Date"
                type="date"
                value={scheduledDate}
                onChange={(e) => {
                  setError('');
                  setScheduledDate(e.target.value);
                }}
                slotProps={{
                  inputLabel: { shrink: true },
                  htmlInput: { min: todayIstStr },
                }}
                required
                fullWidth
              />

              <TextField
                size="small"
                select
                label="Available Time Slot"
                value={scheduledSlot}
                onChange={(e) => setScheduledSlot(e.target.value)}
                disabled={loadingSlots || !hasAnyAvailableSlot}
                required
                fullWidth
                slotProps={{
                  formHelperText: {
                    sx: { mx: 0.2, mt: 0.45, fontSize: { xs: 9, sm: 11 }, lineHeight: 1.35 },
                  },
                  select: {
                    renderValue: (selected) => selected || 'No slot available',
                  },
                  input: {
                    endAdornment: loadingSlots ? (
                      <CircularProgress size={18} sx={{ mr: 3 }} />
                    ) : null,
                  },
                }}
                helperText={
                  loadingSlots
                    ? 'Checking available service partners...'
                    : !hasAnyAvailableSlot
                    ? 'No upcoming slots fit before 9:00 PM IST on this date. Try another date or lower quantity.'
                    : 'Past slots, slots past 9:00 PM IST, and booked slots are disabled.'
                }
              >
                {displayedSlots.map((item) => (
                  <MenuItem key={item.slot} value={item.slot} disabled={!item.is_available}>
                    <Stack
                      direction="row"
                      sx={{ width: '100%', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                      <span>{item.slot}</span>
                      <Typography
                        variant="caption"
                        color={item.is_available ? 'success.main' : 'text.disabled'}
                        fontWeight={600}
                      >
                        {item.is_past
                          ? 'Time Passed'
                          : item.exceeds_cutoff
                          ? 'Past 9 PM Cutoff'
                          : item.is_available
                          ? `${item.available_partners} available`
                          : 'Unavailable'}
                      </Typography>
                    </Stack>
                  </MenuItem>
                ))}
              </TextField>

              <FormControl
                sx={{
                  p: { xs: 1.1, sm: 1.5 },
                  border: '1px solid #E7E3F2',
                  borderRadius: 2,
                }}
              >
                <FormLabel sx={{ fontSize: { xs: 11, sm: 13 }, fontWeight: 750, color: '#17172F', mb: 0.4 }}>Payment Method</FormLabel>
                <RadioGroup
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <FormControlLabel
                    value="COD"
                    control={<Radio size="small" />}
                    label="Pay After Service (Cash / UPI to Partner)"
                    sx={{ my: -0.35, '& .MuiFormControlLabel-label': { fontSize: { xs: 10.5, sm: 12 } } }}
                  />
                  {/*<FormControlLabel
                    value="ONLINE"
                    control={<Radio size="small" />}
                    label="Pay Online Now"
                    sx={{ my: -0.35, '& .MuiFormControlLabel-label': { fontSize: { xs: 10.5, sm: 12 } } }}
                  />*/}
                </RadioGroup>
              </FormControl>

              <Divider />

              <Paper
                variant="outlined"
                sx={{
                  p: { xs: 1.5, sm: 2 },
                  borderRadius: 2.5,
                  borderColor: '#DDD9F8',
                  bgcolor: '#F7F6FF',
                }}
              >
                <Stack
                  direction="row"
                  sx={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: { xs: 13, sm: 15 }, fontWeight: 800, color: '#17172F' }}>
                      Total Payable
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: 'block', lineHeight: 1.4 }}
                    >
                      {quantity} {quantity === 1 ? 'unit' : 'units'}
                      {fixedAddons > 0 ? ' • Includes one-time add-ons' : ''}
                    </Typography>
                  </Box>
                  <Typography
                    sx={{
                      flexShrink: 0,
                      fontSize: { xs: 19, sm: 22 },
                      fontWeight: 900,
                      color: '#4338CA',
                      whiteSpace: 'nowrap',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    ₹{totalPayable.toFixed(2)}
                  </Typography>
                </Stack>
              </Paper>

              {isLoggedIn ? (
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  disabled={submitting || loadingSlots || !scheduledSlot || !hasAnyAvailableSlot}
                  fullWidth
                  sx={{ minHeight: { xs: 43, sm: 48 }, borderRadius: 2, bgcolor: '#4338CA', fontWeight: 800, textTransform: 'none', boxShadow: 'none', '&:hover': { bgcolor: '#3730A3', boxShadow: 'none' } }}
                >
                  {submitting
                    ? paymentMethod === 'ONLINE'
                      ? 'Opening Razorpay...'
                      : 'Confirming Booking...'
                    : paymentMethod === 'ONLINE'
                    ? `Pay & Book • ₹${totalPayable.toFixed(2)}`
                    : `Confirm Booking • ₹${totalPayable.toFixed(2)}`}
                </Button>
              ) : (
                <Stack spacing={{ xs: 1, sm: 1.5 }}>
                  <Alert severity="info" sx={{ fontSize: { xs: 11, sm: 13 }, py: 0.3 }}>
                    Please log in or create a customer account to complete your booking.
                  </Alert>
                  <Button
                    type="button"
                    variant="contained"
                    size="large"
                    fullWidth
                    sx={{
                      minHeight: { xs: 42, sm: 46 },
                      borderRadius: 2,
                      bgcolor: '#4338CA',
                      fontWeight: 750,
                      fontSize: { xs: 11, sm: 13 },
                      textTransform: 'none',
                      '&:hover': { bgcolor: '#3730A3' },
                    }}
                    onClick={() => {
                      handleClose();
                      onRequireLogin?.();
                    }}
                  >
                    Login / Register to Continue
                  </Button>
                </Stack>
              )}
            </Stack>
          </Box>
        )}
      </Box>
    </Dialog>
  );
}
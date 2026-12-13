
import React, { useCallback, useEffect, useState } from 'react';

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  FormControl,
  FormLabel,
  Radio,
  RadioGroup,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';

import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import EngineeringRoundedIcon from '@mui/icons-material/EngineeringRounded';

import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import VisibilityIcon from '@mui/icons-material/Visibility';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import CloseIcon from '@mui/icons-material/Close';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';

import axiosClient from '../../../api/axiosClient';
import BookingTrackingMap from '../BookingTrackingMap';

const STATUS_OPTIONS = [
  'ALL',
  'PENDING_ASSIGNMENT',
  'ASSIGNED',
  'EN_ROUTE',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
];

const getStatusColor = (status) => {
  switch (status) {
    case 'COMPLETED':
      return 'success';
    case 'EN_ROUTE':
    case 'IN_PROGRESS':
      return 'info';
    case 'ASSIGNED':
      return 'primary';
    case 'CANCELLED':
      return 'error';
    case 'PENDING_ASSIGNMENT':
      return 'warning';
    default:
      return 'default';
  }
};

const formatDate = (date) => {
  if (!date) return '-';

  return new Date(`${date}T00:00:00`).toLocaleDateString('en-IN');
};

const formatAmount = (amount) => {
  return Number(amount || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  });
};

export default function BookingsTrackingTab() {

  // The central administrator is stored with role ADMIN.
  // ZONAL_ADMIN and all other roles must not see the cancellation action.
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
      return null;
    }
  })();

  const normalizedRole = String(user?.role || '')
    .trim()
    .toUpperCase()
    .replace(/[\\s-]+/g, '_');

  const isCentralAdmin = normalizedRole === 'ADMIN';

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search and filters
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Server pagination
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalBookings, setTotalBookings] = useState(0);

  // Dialogs
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const [trackingBooking, setTrackingBooking] = useState(null);
  const [trackingOpen, setTrackingOpen] = useState(false);

  // Partner reassignment
  const [reassignBooking, setReassignBooking] = useState(null);
  const [reassignOpen, setReassignOpen] = useState(false);
  const [availablePartners, setAvailablePartners] = useState([]);
  const [replacementPartnerId, setReplacementPartnerId] = useState('');
  const [reassignReason, setReassignReason] = useState('');
  const [reassignLoading, setReassignLoading] = useState(false);
  const [savingReassignment, setSavingReassignment] = useState(false);
  const [reassignError, setReassignError] = useState('');

  // Admin booking cancellation
const [cancelBooking, setCancelBooking] = useState(null);
const [cancelOpen, setCancelOpen] = useState(false);
const [cancelReason, setCancelReason] = useState('');
const [cancelError, setCancelError] = useState('');
const [savingCancellation, setSavingCancellation] = useState(false);


  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const { data } = await axiosClient.get('/admin/bookings', {
        params: {
          q: search.trim(),
          status: status === 'ALL' ? '' : status,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          page: page + 1,
          limit: rowsPerPage,
        },
      });

      setBookings(data.bookings || []);
      setTotalBookings(data.pagination?.total || 0);
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Unable to load bookings.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, status, dateFrom, dateTo, page, rowsPerPage]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleSearch = () => {
    setPage(0);
    // The effect reloads when page changes.
    if (page === 0) {
      loadBookings();
    }
  };

  const handleReset = () => {
    setSearch('');
    setStatus('ALL');
    setDateFrom('');
    setDateTo('');
    setPage(0);
  };

  const openDetails = async (booking) => {
    setError('');

    try {
      const { data } = await axiosClient.get(
        `/admin/bookings/${booking.id}`
      );

      setSelectedBooking(data.booking);
      setDetailsOpen(true);
    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Unable to load booking details.'
      );
    }
  };

  const openTracking = (booking) => {
    setTrackingBooking(booking);
    setTrackingOpen(true);
  };

  const closeTracking = () => {
    setTrackingOpen(false);
    setTrackingBooking(null);
  };

  const openReassign = async (booking) => {
    setReassignBooking(booking);
    setReplacementPartnerId('');
    setReassignReason('');
    setReassignError('');
    setAvailablePartners([]);
    setReassignOpen(true);
    setReassignLoading(true);

    try {
      const { data } = await axiosClient.get(
        `/admin/bookings/${booking.id}/available-partners`
      );
      setAvailablePartners(data.partners || []);
      if (!(data.partners || []).length) {
        setReassignError('No eligible and available replacement partner was found for this booking.');
      }
    } catch (err) {
      setReassignError(
        err.response?.data?.error ||
        'Unable to load eligible replacement partners.'
      );
    } finally {
      setReassignLoading(false);
    }
  };

  const closeReassign = () => {
    if (savingReassignment) return;
    setReassignOpen(false);
    setReassignBooking(null);
    setAvailablePartners([]);
    setReplacementPartnerId('');
    setReassignReason('');
    setReassignError('');
  };

  const submitReassignment = async () => {
    if (!reassignBooking || !replacementPartnerId || !reassignReason.trim()) {
      setReassignError('Select a replacement partner and enter the reason for reassignment.');
      return;
    }

    setSavingReassignment(true);
    setReassignError('');

    try {
      await axiosClient.post(
        `/admin/bookings/${reassignBooking.id}/reassign`,
        {
          partner_id: Number(replacementPartnerId),
          reason: reassignReason.trim(),
        }
      );

      setReassignOpen(false);
      setReassignBooking(null);
      setAvailablePartners([]);
      setReplacementPartnerId('');
      setReassignReason('');
      setReassignError('');
      await loadBookings();
    } catch (err) {
      setReassignError(
        err.response?.data?.error ||
        'Unable to reassign this booking. Please refresh and try again.'
      );
    } finally {
      setSavingReassignment(false);
    }
  };


const CANCELLABLE_STATUSES = [
  'PENDING_ASSIGNMENT',
  'ASSIGNED',
  'EN_ROUTE',
  'IN_PROGRESS',
];

const openCancelDialog = (booking) => {
  setCancelBooking(booking);
  setCancelReason('');
  setCancelError('');
  setCancelOpen(true);
};

const closeCancelDialog = () => {
  if (savingCancellation) return;

  setCancelOpen(false);
  setCancelBooking(null);
  setCancelReason('');
  setCancelError('');
};

const submitCancellation = async () => {
  if (!cancelBooking || cancelReason.trim().length < 5) {
    setCancelError('Please provide a valid cancellation reason.');
    return;
  }

  setSavingCancellation(true);
  setCancelError('');

  try {
    await axiosClient.post(
      `/admin/bookings/${cancelBooking.id}/cancel`,
      {
        reason: cancelReason.trim(),
      }
    );

    setCancelOpen(false);
    setCancelBooking(null);
    setCancelReason('');
    setCancelError('');

    // Refresh current booking list.
    await loadBookings();

    // Refresh the details if the same booking is open.
    if (
      selectedBooking &&
      Number(selectedBooking.id) === Number(cancelBooking.id)
    ) {
      setSelectedBooking((previous) => ({
        ...previous,
        status: 'CANCELLED',
      }));
    }
  } catch (err) {
    setCancelError(
      err.response?.data?.error ||
      'Unable to cancel booking. Please refresh and try again.'
    );
  } finally {
    setSavingCancellation(false);
  }
};


  return (
    <Stack spacing={3}>

      {/* HEADER */}
      <Box>
        <Typography variant="h6" fontWeight={700}>
          Booking Management & Tracking
        </Typography>

        <Typography variant="body2" color="text.secondary">
          Monitor customer bookings, partner assignments and
          live service progress.
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {/* SEARCH AND FILTERS */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2.25 },
          borderRadius: 2.5,
          bgcolor: 'background.paper',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
        }}
      >
        <Stack spacing={2}>
          {/* Main keyword search */}
          <TextField
            fullWidth
            size="small"
            placeholder="Search by booking ID, customer name, partner or mobile number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSearch();
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <SearchIcon sx={{ mr: 1.25, color: 'text.secondary' }} />
                ),
              },
            }}
            sx={{
              '& .MuiOutlinedInput-root': {
                minHeight: 46,
                borderRadius: 2,
                bgcolor: 'action.hover',
              },
            }}
          />

          {/* Structured filters */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, minmax(0, 1fr))',
                lg: 'minmax(180px, 1.15fr) minmax(150px, 1fr) minmax(150px, 1fr) auto auto',
              },
              gap: 1.5,
              alignItems: 'end',
            }}
          >
            {/* Booking status */}
            <Box sx={{ minWidth: 0 }}>
              <Typography
                component="label"
                variant="caption"
                fontWeight={600}
                color="text.secondary"
                sx={{ display: 'block', mb: 0.6, lineHeight: 1.2 }}
              >
                Booking status
              </Typography>
              <TextField
                select
                size="small"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(0);
                }}
                fullWidth
                sx={{
                  '& .MuiOutlinedInput-root': {
                    height: 40,
                    borderRadius: 2,
                    bgcolor: 'background.paper',
                  },
                }}
              >
                {STATUS_OPTIONS.map((item) => (
                  <MenuItem key={item} value={item}>
                    {item === 'ALL' ? 'All statuses' : item.replaceAll('_', ' ')}
                  </MenuItem>
                ))}
              </TextField>
            </Box>

            {/* From date */}
            <Box sx={{ minWidth: 0 }}>
              <Typography
                component="label"
                variant="caption"
                fontWeight={600}
                color="text.secondary"
                sx={{ display: 'block', mb: 0.6, lineHeight: 1.2 }}
              >
                From date
              </Typography>
              <TextField
                size="small"
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(0);
                }}
                fullWidth
                sx={{
                  '& .MuiOutlinedInput-root': {
                    height: 40,
                    borderRadius: 2,
                    bgcolor: 'background.paper',
                  },
                  '& input': { minWidth: 0 },
                }}
              />
            </Box>

            {/* To date */}
            <Box sx={{ minWidth: 0 }}>
              <Typography
                component="label"
                variant="caption"
                fontWeight={600}
                color="text.secondary"
                sx={{ display: 'block', mb: 0.6, lineHeight: 1.2 }}
              >
                To date
              </Typography>
              <TextField
                size="small"
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(0);
                }}
                fullWidth
                sx={{
                  '& .MuiOutlinedInput-root': {
                    height: 40,
                    borderRadius: 2,
                    bgcolor: 'background.paper',
                  },
                  '& input': { minWidth: 0 },
                }}
              />
            </Box>

            <Button
              variant="contained"
              startIcon={<SearchIcon />}
              onClick={handleSearch}
              sx={{
                height: 40,
                minWidth: 104,
                px: 2,
                borderRadius: 2,
                whiteSpace: 'nowrap',
                boxShadow: 'none',
              }}
            >
              Search
            </Button>

            <Button
              variant="outlined"
              color="inherit"
              onClick={handleReset}
              sx={{
                height: 40,
                minWidth: 76,
                px: 2,
                borderRadius: 2,
                whiteSpace: 'nowrap',
              }}
            >
              Reset
            </Button>
          </Box>
        </Stack>
      </Paper>

      {/* BOOKING TABLE */}
      <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>

        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          p={2}
        >
          <Typography fontWeight={700}>
            Bookings ({totalBookings})
          </Typography>

          <IconButton
            onClick={loadBookings}
            disabled={loading}
            title="Refresh bookings"
          >
            <RefreshIcon />
          </IconButton>
        </Stack>

        {loading ? (
          <Box py={6} display="flex" justifyContent="center">
            <CircularProgress />
          </Box>
        ) : (
          <>
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small" sx={{ minWidth: 1050 }}>

                <TableHead>
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    <TableCell>Booking ID</TableCell>
                    <TableCell>Customer</TableCell>
                    <TableCell>Service</TableCell>
                    <TableCell>Partner</TableCell>
                    <TableCell>Date / Slot</TableCell>
                    <TableCell align="right">Amount</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="center">Actions</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {bookings.map((booking) => (
                    <TableRow key={booking.id} hover>

                      <TableCell>
                        <Typography fontWeight={700} variant="body2">
                          {booking.booking_code}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>
                          {booking.customer_name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {booking.customer_phone}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Typography variant="body2">
                          {booking.service_title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {booking.service_category}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Typography variant="body2">
                          {booking.partner_name || 'Not assigned'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {booking.partner_phone || '-'}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Typography variant="body2">
                          {formatDate(booking.scheduled_date)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {booking.scheduled_slot}
                        </Typography>
                      </TableCell>

                      <TableCell align="right">
                        {formatAmount(booking.gross_amount)}
                      </TableCell>

                      <TableCell>
                        <Chip
                          size="small"
                          label={booking.status?.replaceAll('_', ' ')}
                          color={getStatusColor(booking.status)}
                        />
                      </TableCell>

                      <TableCell>
                        <Stack direction="row" spacing={0.5}>
                          <IconButton
                            size="small"
                            color="primary"
                            title="View booking"
                            onClick={() => openDetails(booking)}
                          >
                            <VisibilityIcon fontSize="small" />
                          </IconButton>

                          <IconButton
                            size="small"
                            color="success"
                            title="Track partner"
                            disabled={
                              !['ASSIGNED', 'EN_ROUTE', 'IN_PROGRESS']
                                .includes(booking.status)
                            }
                            onClick={() => openTracking(booking)}
                          >
                            <MyLocationIcon fontSize="small" />
                          </IconButton>

                          <IconButton
                            size="small"
                            color="warning"
                            title="Reassign partner"
                            disabled={!['ASSIGNED', 'EN_ROUTE'].includes(booking.status)}
                            onClick={() => openReassign(booking)}
                          >
                            <SwapHorizIcon fontSize="small" />
                          </IconButton>
                         {isCentralAdmin && (
  <IconButton
    size="small"
    color="error"
    title="Cancel booking"
    onClick={() => openCancelDialog(booking)}
  >
    <CancelOutlinedIcon fontSize="small" />
  </IconButton>
)}
                        </Stack>
                      </TableCell>

                    </TableRow>
                  ))}

                  {bookings.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} align="center">
                        <Typography color="text.secondary" py={4}>
                          No bookings found.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}

                </TableBody>
              </Table>
            </TableContainer>

            <TablePagination
              component="div"
              count={totalBookings}
              page={page}
              onPageChange={(_, nextPage) => setPage(nextPage)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setPage(0);
              }}
              rowsPerPageOptions={[5, 10, 25, 50]}
            />
          </>
        )}
      </Paper>

      {/* BOOKING DETAILS DIALOG */}
      <Dialog
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>
          Booking Details
          <IconButton
            onClick={() => setDetailsOpen(false)}
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers>
          {selectedBooking && (
            <Stack spacing={2}>
              <Typography fontWeight={700}>
                {selectedBooking.booking_code}
              </Typography>

              <Chip
                label={selectedBooking.status?.replaceAll('_', ' ')}
                color={getStatusColor(selectedBooking.status)}
                sx={{ alignSelf: 'flex-start' }}
              />

              <Typography>
                **Customer:** {selectedBooking.customer_name || '-'}
              </Typography>

              <Typography>
                **Partner:** {selectedBooking.partner_name || 'Not assigned'}
              </Typography>

              <Typography>
                **Service:** {selectedBooking.service_title || '-'}
              </Typography>

              <Typography>
                **Address:** {selectedBooking.address_line || '-'}
              </Typography>

              <Typography>
                **Payment:** {selectedBooking.payment_status || '-'}
              </Typography>

              <Typography>
                **Amount:** {formatAmount(selectedBooking.gross_amount)}
              </Typography>

              <Typography>
                **Date:** {formatDate(selectedBooking.scheduled_date)}
              </Typography>

              <Typography>
                **Time slot:** {selectedBooking.scheduled_slot || '-'}
              </Typography>
            </Stack>
          )}
        </DialogContent>
      </Dialog>

      {/* PARTNER REASSIGNMENT DIALOG */}
      <Dialog
        open={reassignOpen}
        onClose={closeReassign}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          Reassign Booking
          <IconButton
            onClick={closeReassign}
            disabled={savingReassignment}
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers>
          {reassignBooking && (
            <Stack spacing={2}>
              <Alert severity="warning">
                This will transfer the booking from the current partner to the selected replacement partner.
              </Alert>

              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                <Typography fontWeight={700}>
                  {reassignBooking.booking_code}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {reassignBooking.service_title} · {formatDate(reassignBooking.scheduled_date)} · {reassignBooking.scheduled_slot}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  Current partner: <strong>{reassignBooking.partner_name || 'Not assigned'}</strong>
                </Typography>
              </Paper>

              {reassignError && (
                <Alert severity="error" onClose={() => setReassignError('')}>
                  {reassignError}
                </Alert>
              )}

              {reassignLoading ? (
                <Box py={3} display="flex" justifyContent="center">
                  <CircularProgress />
                </Box>
              ) : availablePartners.length > 0 ? (
                <FormControl component="fieldset">
                  <FormLabel sx={{ mb: 1, fontWeight: 700 }}>
                    Select an available replacement partner
                  </FormLabel>
                  <RadioGroup
                    value={replacementPartnerId}
                    onChange={(event) => setReplacementPartnerId(event.target.value)}
                  >
                    {availablePartners.map((partner) => (
                      <Paper
                        key={partner.partner_id}
                        variant="outlined"
                        sx={{
                          mb: 1,
                          px: 1.5,
                          py: 1,
                          borderRadius: 2,
                          borderColor:
                            String(replacementPartnerId) === String(partner.partner_id)
                              ? 'primary.main'
                              : 'divider',
                          bgcolor:
                            String(replacementPartnerId) === String(partner.partner_id)
                              ? 'action.selected'
                              : 'background.paper',
                        }}
                      >
                        <FormControlLabel
                          value={String(partner.partner_id)}
                          control={<Radio />}
                          sx={{ m: 0, width: '100%' }}
                          label={
                            <Box sx={{ minWidth: 0 }}>
                              <Typography fontWeight={700}>
                                {partner.partner_name}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {partner.partner_phone || 'Phone unavailable'}
                                {partner.distance_km !== null && partner.distance_km !== undefined
                                  ? ` · ${Number(partner.distance_km).toFixed(1)} km away`
                                  : ''}
                                {partner.rating !== null && partner.rating !== undefined
                                  ? ` · Rating ${Number(partner.rating).toFixed(1)}`
                                  : ''}
                              </Typography>
                              <Stack direction="row" spacing={0.75} sx={{ mt: 0.5 }}>
                                <Chip size="small" color="success" label="Available" />
                                {partner.is_online && (
                                  <Chip size="small" variant="outlined" label="Online" />
                                )}
                              </Stack>
                            </Box>
                          }
                        />
                      </Paper>
                    ))}
                  </RadioGroup>
                </FormControl>
              ) : (
                !reassignError && (
                  <Alert severity="info">
                    No replacement partners are currently available for this booking.
                  </Alert>
                )
              )}

              <Divider />
              <TextField
                label="Reason for reassignment"
                placeholder="Example: Original partner unable to attend the scheduled job"
                value={reassignReason}
                onChange={(event) => setReassignReason(event.target.value)}
                multiline
                minRows={2}
                fullWidth
                required
              />
              <Typography variant="caption" color="text.secondary">
                The reason and both partner assignments will be recorded for the admin audit trail.
              </Typography>
            </Stack>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 2 }}>
          <Button onClick={closeReassign} color="inherit" disabled={savingReassignment}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="warning"
            startIcon={<SwapHorizIcon />}
            onClick={submitReassignment}
            disabled={
              reassignLoading ||
              savingReassignment ||
              !availablePartners.length ||
              !replacementPartnerId ||
              !reassignReason.trim()
            }
          >
            {savingReassignment ? 'Reassigning...' : 'Confirm Reassignment'}
          </Button>
        </DialogActions>
      </Dialog>


{/* ADMIN BOOKING CANCELLATION DIALOG */}

<Dialog
  open={cancelOpen}
  onClose={closeCancelDialog}
  fullWidth
  maxWidth="sm"
  PaperProps={{
    sx: {
      borderRadius: 3,
      overflow: 'hidden',
      boxShadow: '0 20px 60px rgba(15, 23, 42, 0.18)',
    },
  }}
>
  {/* HEADER */}
  <Box
    sx={{
      px: 3,
      py: 2.5,
      background: 'linear-gradient(135deg, #fff5f5 0%, #ffffff 100%)',
      borderBottom: '1px solid',
      borderColor: 'divider',
    }}
  >
    <Stack direction="row" alignItems="center" spacing={1.5}>
      <Box
        sx={{
          width: 44,
          height: 44,
          borderRadius: 2,
          bgcolor: '#fee2e2',
          color: '#dc2626',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CancelOutlinedIcon sx={{ fontSize: 25 }} />
      </Box>

      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="h6" fontWeight={800} color="#991b1b">
          Cancel Booking
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Administrative booking cancellation
        </Typography>
      </Box>

      <IconButton
        onClick={closeCancelDialog}
        disabled={savingCancellation}
        size="small"
        sx={{
          bgcolor: 'rgba(15, 23, 42, 0.05)',
          '&:hover': { bgcolor: 'rgba(15, 23, 42, 0.1)' },
        }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </Stack>
  </Box>

  <DialogContent sx={{ p: { xs: 2, sm: 3 } }}>
    {cancelBooking && (
      <Stack spacing={2.5}>

        {/* WARNING */}
        <Box
          sx={{
            display: 'flex',
            gap: 1.5,
            p: 2,
            borderRadius: 2,
            bgcolor: '#fff7ed',
            border: '1px solid #fed7aa',
          }}
        >
          <Box sx={{ color: '#ea580c', pt: 0.2 }}>
            <WarningAmberRoundedIcon />
          </Box>
          <Box>
            <Typography fontWeight={700} color="#9a3412">
              Cancellation confirmation required
            </Typography>
            <Typography variant="body2" color="#9a3412" sx={{ mt: 0.4 }}>
              This action will cancel the booking and stop further service
              processing. Please verify the booking details before proceeding.
            </Typography>
          </Box>
        </Box>

        {/* BOOKING DETAILS */}
        <Box>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{ mb: 1.2 }}
          >
            <Typography variant="subtitle2" fontWeight={800}>
              BOOKING INFORMATION
            </Typography>

            <Chip
              size="small"
              label={cancelBooking.status?.replaceAll('_', ' ')}
              color="default"
              sx={{
                fontWeight: 700,
                textTransform: 'capitalize',
                bgcolor: '#f1f5f9',
              }}
            />
          </Stack>

          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 2.5,
              borderColor: 'divider',
              bgcolor: '#fafbfc',
            }}
          >
            <Typography
              variant="h6"
              fontWeight={800}
              color="primary.main"
              sx={{ mb: 0.4 }}
            >
              {cancelBooking.booking_code}
            </Typography>

            <Typography variant="body2" fontWeight={600}>
              {cancelBooking.service_title}
            </Typography>

            <Divider sx={{ my: 1.5 }} />

            <Stack spacing={1.3}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <PersonOutlineRoundedIcon
                  fontSize="small"
                  color="action"
                />
                <Box sx={{ flex: 1 }}>
                  <Typography variant="caption" color="text.secondary">
                    CUSTOMER
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {cancelBooking.customer_name || 'Not available'}
                  </Typography>
                </Box>
              </Stack>

              <Stack direction="row" spacing={1.5} alignItems="center">
                <EngineeringRoundedIcon
                  fontSize="small"
                  color="action"
                />
                <Box sx={{ flex: 1 }}>
                  <Typography variant="caption" color="text.secondary">
                    SERVICE PARTNER
                  </Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {cancelBooking.partner_name || 'Not assigned'}
                  </Typography>
                </Box>
              </Stack>
            </Stack>
          </Paper>
        </Box>

        {/* COD INFORMATION */}
        <Box
          sx={{
            display: 'flex',
            gap: 1.5,
            p: 2,
            borderRadius: 2,
            bgcolor: '#eff6ff',
            border: '1px solid #bfdbfe',
          }}
        >
          <InfoOutlinedIcon sx={{ color: '#2563eb', mt: 0.2 }} />
          <Box>
            <Typography fontWeight={700} color="#1e40af">
              Payment: Cash on Delivery
            </Typography>
            <Typography variant="body2" color="#1e40af" sx={{ mt: 0.4 }}>
              Cash is collected only after service completion. Therefore,
              cancellation before completion will not generate a refund
              or cash adjustment.
            </Typography>
          </Box>
        </Box>

        {/* CANCELLATION REASON */}
        <Box>
          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
            CANCELLATION REASON
            <Box component="span" sx={{ color: 'error.main' }}> *</Box>
          </Typography>

          <TextField
            placeholder="Enter the reason for administrative cancellation..."
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
            multiline
            minRows={3}
            maxRows={5}
            fullWidth
            required
            slotProps={{
              htmlInput: {
                maxLength: 1000,
              },
            }}
            helperText={
              <Box
                component="span"
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  width: '100%',
                }}
              >
                <span>Please provide at least 5 characters.</span>
                <span>{cancelReason.length}/1000</span>
              </Box>
            }
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 2,
                bgcolor: '#fff',
                alignItems: 'flex-start',
              },
            }}
          />
        </Box>

        {/* ERROR */}
        {cancelError && (
          <Alert severity="error" sx={{ borderRadius: 2 }}>
            {cancelError}
          </Alert>
        )}

      </Stack>
    )}
  </DialogContent>

  {/* FOOTER ACTIONS */}
  <DialogActions
    sx={{
      px: { xs: 2, sm: 3 },
      py: 2,
      borderTop: '1px solid',
      borderColor: 'divider',
      bgcolor: '#fafafa',
      gap: 1,
    }}
  >
    <Button
      onClick={closeCancelDialog}
      color="inherit"
      variant="outlined"
      disabled={savingCancellation}
      sx={{
        borderRadius: 2,
        px: 2.5,
        fontWeight: 700,
        textTransform: 'none',
      }}
    >
      Go Back
    </Button>

    <Button
      variant="contained"
      color="error"
      startIcon={
        savingCancellation
          ? <CircularProgress size={16} color="inherit" />
          : <CancelOutlinedIcon />
      }
      onClick={submitCancellation}
      disabled={
        savingCancellation ||
        cancelReason.trim().length < 5
      }
      sx={{
        borderRadius: 2,
        px: 2.5,
        py: 1,
        fontWeight: 800,
        textTransform: 'none',
        boxShadow: 'none',
        '&:hover': {
          bgcolor: '#b91c1c',
          boxShadow: 'none',
        },
      }}
    >
      {savingCancellation ? 'Processing...' : 'Confirm Cancellation'}
    </Button>
  </DialogActions>
</Dialog>


      {/* PARTNER TRACKING DIALOG */}
      <Dialog
        open={trackingOpen}
        onClose={closeTracking}
        fullWidth
        maxWidth="lg"
      >
        <DialogTitle>
          Partner Live Tracking
          <IconButton
            onClick={closeTracking}
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers>
          {trackingBooking && (
            <BookingTrackingMap
              booking={trackingBooking}
              open={trackingOpen}
            />
          )}
        </DialogContent>
      </Dialog>

    </Stack>
  );
}

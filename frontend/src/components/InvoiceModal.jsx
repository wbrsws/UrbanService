
import React, { useEffect, useState } from 'react';

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';

import PrintIcon from '@mui/icons-material/Print';
import axiosClient from '../api/axiosClient';

const fmtInr = (val) => `₹${Number(val || 0).toFixed(2)}`;

export default function InvoiceModal({ open, bookingId, onClose }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [selectedSeries, setSelectedSeries] = useState('CUST');

  // =========================================================
  // FETCH INVOICE DETAILS
  // =========================================================

  useEffect(() => {
    if (!open || !bookingId) return;

    const controller = new AbortController();

    setLoading(true);
    setError('');
    setData(null);
    setSelectedSeries('CUST');

    axiosClient
      .get(`/bookings/${bookingId}/invoices`, {
        signal: controller.signal,
      })
      .then(({ data: resData }) => {
        setData(resData);

        const role = resData?.booking?.viewer_role;
        const canViewComm = role === 'ADMIN';

        const allowed = (resData?.invoices || []).filter(
          (invoice) =>
            invoice.series_code === 'CUST' ||
            (canViewComm && invoice.series_code === 'COMM')
        );

        if (
          allowed.length > 0 &&
          !allowed.some((invoice) => invoice.series_code === 'CUST')
        ) {
          setSelectedSeries(allowed[0].series_code);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;

        setError(
          err.response?.data?.error ||
            err.message ||
            'Failed to load invoice details.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [open, bookingId]);

  // =========================================================
  // INVOICE DATA
  // =========================================================

  const booking = data?.booking;

  const viewerRole = booking?.viewer_role;
  const canViewCommission = viewerRole === 'ADMIN';

  const invoices = (data?.invoices || []).filter(
    (invoice) =>
      invoice.series_code === 'CUST' ||
      (canViewCommission && invoice.series_code === 'COMM')
  );

  const activeInvoice =
    invoices.find(
      (invoice) => invoice.series_code === selectedSeries
    ) ||
    invoices[0] ||
    null;

  const isCommissionDoc = activeInvoice?.series_code === 'COMM';

  const hasGstBreakdown =
    Number(activeInvoice?.cgst_amount || 0) > 0 ||
    Number(activeInvoice?.sgst_amount || 0) > 0;

  const docHeading = isCommissionDoc
    ? 'PLATFORM COMMISSION TAX INVOICE'
    : hasGstBreakdown
      ? 'TAX INVOICE — SECTION 9(5) SUPPLY'
      : 'SERVICE RECEIPT / BILL OF SUPPLY';

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
    >
      {/* =====================================================
          DIALOG HEADER
      ===================================================== */}

      <DialogTitle>
        <Stack
          direction="row"
          spacing={1}
          sx={{
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              variant="h6"
              sx={{ fontWeight: 700 }}
            >
              {docHeading}
            </Typography>

            {activeInvoice && (
              <Typography
                variant="caption"
                color="text.secondary"
              >
                Invoice No:{' '}
                <strong>{activeInvoice.invoice_number}</strong>
                {' • '}
                FY {activeInvoice.financial_year}
              </Typography>
            )}
          </Box>

          {invoices.length > 1 && (
            <Stack
              direction="row"
              spacing={1}
              sx={{ flexWrap: 'wrap' }}
            >
              {invoices.map((invoice) => (
                <Chip
                  key={invoice.id}
                  label={
                    invoice.series_code === 'CUST'
                      ? `Customer (${invoice.invoice_number})`
                      : `Commission (${invoice.invoice_number})`
                  }
                  color={
                    invoice.series_code === activeInvoice?.series_code
                      ? 'primary'
                      : 'default'
                  }
                  variant={
                    invoice.series_code === activeInvoice?.series_code
                      ? 'filled'
                      : 'outlined'
                  }
                  size="small"
                  clickable
                  onClick={() =>
                    setSelectedSeries(invoice.series_code)
                  }
                />
              ))}
            </Stack>
          )}
        </Stack>
      </DialogTitle>

      {/* =====================================================
          DIALOG CONTENT
      ===================================================== */}

      <DialogContent dividers>
        {loading && (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'center',
              py: 5,
            }}
          >
            <CircularProgress />
          </Box>
        )}

        {error && (
          <Alert severity="error">
            {error}
          </Alert>
        )}

        {!loading && !error && booking && !activeInvoice && (
          <Alert severity="info">
            Serial invoice is generated automatically once booking{' '}
            <strong>{booking.booking_code}</strong> is marked{' '}
            <strong>COMPLETED</strong>.
          </Alert>
        )}

        {!loading && !error && booking && activeInvoice && (
          <Box sx={{ minWidth: 0 }}>

            {/* =================================================
                INVOICE SERIES SELECTION
            ================================================= */}

            {invoices.length > 1 && (
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                sx={{ mb: 2 }}
              >
                {invoices.map((invoice) => {
                  const isSelected =
                    invoice.id === activeInvoice.id;

                  return (
                    <Paper
                      key={invoice.id}
                      variant="outlined"
                      onClick={() =>
                        setSelectedSeries(invoice.series_code)
                      }
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        p: 1.5,
                        cursor: 'pointer',
                        borderColor: isSelected
                          ? 'primary.main'
                          : 'divider',
                        bgcolor: isSelected
                          ? 'action.selected'
                          : 'background.paper',
                        transition: 'all 0.2s ease',
                        '&:hover': {
                          borderColor: 'primary.main',
                        },
                      }}
                    >
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: 'block' }}
                      >
                        {invoice.series_code === 'CUST'
                          ? 'Customer Receipt / Tax Invoice'
                          : 'Platform Commission Invoice'}
                      </Typography>

                      <Typography
                        variant="subtitle2"
                        sx={{ fontWeight: 700 }}
                      >
                        {invoice.invoice_number} —{' '}
                        {fmtInr(invoice.total_amount)}
                      </Typography>
                    </Paper>
                  );
                })}
              </Stack>
            )}

            {/* =================================================
                ISSUER AND RECIPIENT DETAILS
            ================================================= */}

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              sx={{
                justifyContent: 'space-between',
                mb: 2,
              }}
            >
              {/* Issued By */}

              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 700 }}
                >
                  Issued By
                </Typography>

                <Typography variant="body2">
                  {isCommissionDoc ||
                  activeInvoice.issuer_type === 'PLATFORM'
                    ? 'UrbanService Platform'
                    : `${booking.partner_name || 'Service Partner'} (Unregistered Supplier via UrbanService)`}
                </Typography>

                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block' }}
                >
                  Place of Supply: {activeInvoice.place_of_supply_state}
                  {' • '}
                  SAC: {activeInvoice.sac_code}
                </Typography>
              </Box>

              {/* Billed To */}

              <Box
                sx={{
                  minWidth: 0,
                  flex: 1,
                  textAlign: {
                    xs: 'left',
                    sm: 'right',
                  },
                }}
              >
                <Typography
                  variant="subtitle2"
                  sx={{ fontWeight: 700 }}
                >
                  Billed To
                </Typography>

                <Typography variant="body2">
                  {isCommissionDoc
                    ? `${booking.partner_name || 'Service Partner'} (Service Partner)`
                    : activeInvoice.recipient_name}
                </Typography>

                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block' }}
                >
                  Booking: {booking.booking_code}
                  {' • '}
                  Zone: {booking.zone_name}
                </Typography>

                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block' }}
                >
                  Payment: {booking.payment_method || 'COD'}
                  {' ('}
                  {booking.payment_status || 'PAID'}
                  {')'}
                </Typography>
              </Box>
            </Stack>

            <Divider sx={{ my: 2 }} />

            {/* =================================================
                INVOICE TABLE
            ================================================= */}

            <Box sx={{ width: '100%', overflowX: 'auto' }}>
              <Table
                size="small"
                sx={{ minWidth: 650 }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>Description</TableCell>
                    <TableCell align="right">Qty</TableCell>
                    <TableCell align="right">
                      Taxable Value
                    </TableCell>
                    <TableCell align="right">CGST</TableCell>
                    <TableCell align="right">SGST</TableCell>
                    <TableCell align="right">Total</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  <TableRow>
                    <TableCell>
                      {isCommissionDoc
                        ? `Platform Commission (${booking.commission_rate}%) — ${booking.service_title}`
                        : `${booking.service_title} (${booking.service_category})`}
                    </TableCell>

                    <TableCell align="right">
                      {isCommissionDoc ? 1 : booking.quantity}
                    </TableCell>

                    <TableCell align="right">
                      {fmtInr(activeInvoice.taxable_amount)}
                    </TableCell>

                    <TableCell align="right">
                      {fmtInr(activeInvoice.cgst_amount)}
                      {' '}
                      ({Number(activeInvoice.cgst_rate || 0)}%)
                    </TableCell>

                    <TableCell align="right">
                      {fmtInr(activeInvoice.sgst_amount)}
                      {' '}
                      ({Number(activeInvoice.sgst_rate || 0)}%)
                    </TableCell>

                    <TableCell align="right">
                      <strong>
                        {fmtInr(activeInvoice.total_amount)}
                      </strong>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </Box>

            {/* =================================================
                INVOICE NOTES
            ================================================= */}

            {isCommissionDoc && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{
                  display: 'block',
                  mt: 2,
                  lineHeight: 1.6,
                }}
              >
                Note: Platform commission (
                {Number(booking.commission_rate || 10)}%) with{' '}
                {Number(activeInvoice.cgst_rate || 0) +
                  Number(activeInvoice.sgst_rate || 0)}
                % GST settled from partner earnings / wallet.
              </Typography>
            )}

            {!isCommissionDoc && !hasGstBreakdown && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{
                  display: 'block',
                  mt: 2,
                  lineHeight: 1.6,
                }}
              >
                Note: Service supplied by unregistered service partner;
                no GST charged on service value.
              </Typography>
            )}
          </Box>
        )}
      </DialogContent>

      {/* =====================================================
          DIALOG ACTIONS
      ===================================================== */}

      <DialogActions
        sx={{
          px: { xs: 2, sm: 3 },
          py: 1.5,
          gap: 1,
          flexWrap: 'wrap',
        }}
      >
        {activeInvoice && (
          <Button
            variant="outlined"
            startIcon={<PrintIcon />}
            onClick={() => window.print()}
          >
            Print / Save PDF
          </Button>
        )}

        <Button
          onClick={onClose}
          variant="contained"
        >
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

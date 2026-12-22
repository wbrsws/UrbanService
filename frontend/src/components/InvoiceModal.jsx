
import React, { useEffect, useRef, useState } from 'react';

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
  const invoicePrintRef = useRef(null);

  const handlePrint = () => {
    const source = invoicePrintRef.current;
    if (!source) return;

    // Print only the invoice, not the page behind the dialog or its buttons.
    const printWindow = window.open('', '_blank', 'width=1000,height=800');
    if (!printWindow) {
      setError('The print window was blocked. Please allow pop-ups for this site and try again.');
      return;
    }

    const clonedInvoice = source.cloneNode(true);
    clonedInvoice.classList.add('invoice-print-root');

    printWindow.document.open();
    printWindow.document.write(`<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>${activeInvoice?.invoice_number || 'UrbaneX Invoice'}</title>
        </head>
        <body><main id="print-root"></main></body>
      </html>`);
    printWindow.document.close();

    // Preserve MUI/Emotion and application styles in the print document.
    document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
      printWindow.document.head.appendChild(node.cloneNode(true));
    });

    const printStyle = printWindow.document.createElement('style');
    printStyle.textContent = `
      @page { size: A4 portrait; margin: 14mm; }
      html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
      body { color: #172033 !important; font-family: Arial, Helvetica, sans-serif !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      #print-root { width: 100%; margin: 0 auto; }
      .invoice-print-root { width: 100% !important; max-width: none !important; margin: 0 !important; padding: 0 !important; background: #fff !important; color: #172033 !important; box-shadow: none !important; }
      .invoice-print-root * { box-sizing: border-box; }
      .invoice-print-root .MuiDialogTitle-root { padding: 0 0 14px !important; border-bottom: 1px solid #d9dee7; }
      .invoice-print-root .MuiDialogContent-root { overflow: visible !important; padding: 16px 0 0 !important; border: 0 !important; }
      .invoice-print-root .MuiTable-root { width: 100% !important; min-width: 0 !important; table-layout: auto; border-collapse: collapse; }
      .invoice-print-root .MuiTableCell-root { padding: 9px 7px !important; color: #172033 !important; font-size: 10pt !important; border-bottom: 1px solid #d9dee7 !important; }
      .invoice-print-root .MuiTableCell-head { font-weight: 700 !important; background: #f2f5f9 !important; }
      .invoice-print-root .MuiTypography-root { color: #172033 !important; }
      .invoice-print-root .MuiChip-root { border: 1px solid #cbd5e1; }
      .invoice-print-root .MuiPaper-root { box-shadow: none !important; }
      .invoice-print-root tr, .invoice-print-root .MuiStack-root { break-inside: avoid; page-break-inside: avoid; }
      @media print { html, body { width: 100%; } }
    `;
    printWindow.document.head.appendChild(printStyle);
    printWindow.document.getElementById('print-root').appendChild(clonedInvoice);

    let hasPrinted = false;
    const printOnce = () => {
      if (hasPrinted) return;
      hasPrinted = true;
      printWindow.focus();
      printWindow.print();
    };

    printWindow.onload = printOnce;
    // Fallback for browsers that do not fire load after document.write().
    printWindow.setTimeout(printOnce, 700);
  };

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
      <Box ref={invoicePrintRef} className="invoice-print-root">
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
<<<<<<< HEAD
                    ? 'UrbaneX Platform'
=======
                    ? 'UrbaneX, GSTIN-19AFNPC7139J1Z3'
>>>>>>> 648663b (Update UrbanService application and admin dashboard)
                    : `${booking.partner_name || 'Service Partner'} (Unregistered Supplier via UrbaneX)`}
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
      </Box>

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
            onClick={handlePrint}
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

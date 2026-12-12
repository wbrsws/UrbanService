import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Stack,
  TextField,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  CircularProgress,
  Divider,
  Chip,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import axiosClient from '../../../api/axiosClient';

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function downloadCsvFile(filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatAadhaarLast4(last4) {
  const digits = String(last4 || '').replace(/\D/g, '').slice(-4);
  return digits.length === 4 ? `XXXX-${digits}` : '—';
}

function formatInvoiceDate(val) {
  if (!val) return '';
  const str = String(val);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  return parsed.toISOString().slice(0, 10);
}

function getInvoiceNumbersDisplay(row) {
  const parts = [];
  if (row.cust_invoice_number) parts.push(row.cust_invoice_number);
  if (row.comm_invoice_number) parts.push(row.comm_invoice_number);
  if (parts.length > 0) return parts.join(' / ');
  if (Array.isArray(row.invoice_numbers) && row.invoice_numbers.length > 0) {
    return row.invoice_numbers.join(' / ');
  }
  return row.invoice_number || '—';
}

function getInvoiceDateDisplay(row) {
  return (
    formatInvoiceDate(row.invoice_date) ||
    formatInvoiceDate(row.issued_at) ||
    formatInvoiceDate(row.completed_date) ||
    formatInvoiceDate(row.scheduled_date) ||
    '—'
  );
}

function getDefaultMonthRange() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return {
    from: `${y}-${m}-01`,
    to: `${y}-${m}-${d}`,
  };
}

export default function TaxManagementTab() {
  const initialRange = getDefaultMonthRange();
  const [fromDate, setFromDate] = useState(initialRange.from);
  const [toDate, setToDate] = useState(initialRange.to);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchTaxReport = useCallback(async () => {
    if (!fromDate || !toDate) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await axiosClient.get('/admin/tax-report', {
        params: { from: fromDate, to: toDate },
      });
      setReport(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load tax report data.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    fetchTaxReport();
  }, [fetchTaxReport]);

  const handleExportGstCsv = () => {
    const gstRows = report?.gstRows || [];
    downloadCsvFile(
      `gst-return-data_${fromDate}_to_${toDate}.csv`,
      [
        'Invoice Number(s)',
        'Invoice Date',
        'Booking Code',
        'Scheduled Date',
        'Completed Date',
        'Zone',
        'City',
        'Category',
        'Service',
        'Quantity',
        'Payment Method',
        'Payment Status',
        'Gross Amount (INR)',
        'Platform Fee / Commission (INR)',
        'Partner Earning (INR)',
      ],
      gstRows.map((r) => [
        getInvoiceNumbersDisplay(r),
        getInvoiceDateDisplay(r),
        r.booking_code,
        r.scheduled_date,
        formatInvoiceDate(r.completed_date),
        r.zone_name,
        r.city,
        r.service_category,
        r.service_title,
        r.quantity,
        r.payment_method,
        r.payment_status,
        Number(r.gross_amount).toFixed(2),
        Number(r.platform_fee).toFixed(2),
        Number(r.partner_earning).toFixed(2),
      ])
    );
  };

  const handleExportItrCsv = () => {
    const itrRows = report?.itrPartnerRows || [];
    downloadCsvFile(
      `itr-partner-summary_${fromDate}_to_${toDate}.csv`,
      [
        'Partner ID',
        'Partner Name',
        'Phone',
        'PAN Number',
        'Aadhaar Reference (Last 4)',
        'KYC Status',
        'Commission Rate (%)',
        'Completed Bookings',
        'Gross Volume (INR)',
        'Platform Commission (INR)',
        'Partner Net Earnings (INR)',
        'Cash Settlements Credited (INR)',
        'Payouts Debited (INR)',
        'Current Wallet Balance (INR)',
      ],
      itrRows.map((p) => {
        const last4Digits = String(p.aadhaar_last4 || '').replace(/\D/g, '').slice(-4);
        return [
          p.partner_id,
          p.partner_name,
          p.partner_phone || p.phone || '',
          p.pan_number || '',
          last4Digits.length === 4 ? `XXXX-${last4Digits}` : '',
          p.kyc_status || 'PENDING',
          Number(p.commission_rate || 0).toFixed(2),
          p.completed_bookings ?? 0,
          Number(p.gross_volume || 0).toFixed(2),
          Number(p.platform_commission || 0).toFixed(2),
          Number(p.partner_earnings || 0).toFixed(2),
          Number(p.cash_settlement_credits || 0).toFixed(2),
          Number(p.payout_debits || 0).toFixed(2),
          Number(p.current_wallet_balance || 0).toFixed(2),
        ];
      })
    );
  };

  const summary = report?.summary || {
    completed_count: 0,
    gross_amount: 0,
    platform_fee: 0,
    partner_earning: 0,
  };

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          alignItems={{ md: 'center' }}
          justifyContent="space-between"
        >
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
            <TextField
              label="From Date"
              type="date"
              size="small"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              label="To Date"
              type="date"
              size="small"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <Button
              variant="outlined"
              size="small"
              onClick={fetchTaxReport}
              disabled={loading}
            >
              Refresh Data
            </Button>
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <Button
              variant="contained"
              size="small"
              startIcon={<DownloadIcon />}
              onClick={handleExportGstCsv}
              disabled={loading || !(report?.gstRows?.length > 0)}
              sx={{ bgcolor: '#1d2731', '&:hover': { bgcolor: '#131a21' } }}
            >
              Download GST CSV ({report?.gstRows?.length || 0})
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<DownloadIcon />}
              onClick={handleExportItrCsv}
              disabled={loading || !(report?.itrPartnerRows?.length > 0)}
            >
              Download ITR CSV ({report?.itrPartnerRows?.length || 0})
            </Button>
          </Stack>
        </Stack>

        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </Paper>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Completed Gross Volume
              </Typography>
              <Typography variant="h6" fontWeight={700}>
                ₹{Number(summary.gross_amount).toFixed(2)}
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Platform Commission Base
              </Typography>
              <Typography variant="h6" fontWeight={700}>
                ₹{Number(summary.platform_fee).toFixed(2)}
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Partner Earnings Base
              </Typography>
              <Typography variant="h6" fontWeight={700}>
                ₹{Number(summary.partner_earning).toFixed(2)}
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Completed Bookings
              </Typography>
              <Typography variant="h6" fontWeight={700}>
                {summary.completed_count}
              </Typography>
            </Paper>
          </Stack>

          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
            <Typography variant="subtitle1" fontWeight={700} gutterBottom>
              GST Return Schedule Preview (Completed Bookings)
            </Typography>
            <Divider sx={{ mb: 2 }} />
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Invoice No.</TableCell>
                    <TableCell>Invoice Date</TableCell>
                    <TableCell>Booking</TableCell>
                    <TableCell>Zone / Category</TableCell>
                    <TableCell>Mode</TableCell>
                    <TableCell align="right">Gross</TableCell>
                    <TableCell align="right">Platform Fee</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(report?.gstRows || []).map((r) => (
                    <TableRow key={r.booking_id}>
                      <TableCell>
                        <Typography variant="body2" fontWeight={600}>
                          {getInvoiceNumbersDisplay(r)}
                        </Typography>
                      </TableCell>
                      <TableCell>{getInvoiceDateDisplay(r)}</TableCell>
                      <TableCell>{r.booking_code}</TableCell>
                      <TableCell>
                        {r.zone_name} • {r.service_category}
                      </TableCell>
                      <TableCell>{r.payment_method}</TableCell>
                      <TableCell align="right">₹{Number(r.gross_amount).toFixed(2)}</TableCell>
                      <TableCell align="right">₹{Number(r.platform_fee).toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                  {(report?.gstRows || []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} align="center">
                        No completed bookings found in this date range.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
            <Typography variant="subtitle1" fontWeight={700} gutterBottom>
              ITR &amp; Partner Payout / Commission Summary
            </Typography>
            <Divider sx={{ mb: 2 }} />
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Partner</TableCell>
                    <TableCell>PAN</TableCell>
                    <TableCell>Aadhaar</TableCell>
                    <TableCell align="right">Jobs</TableCell>
                    <TableCell align="right">Gross Vol.</TableCell>
                    <TableCell align="right">Commission</TableCell>
                    <TableCell align="right">Payouts</TableCell>
                    <TableCell align="right">Wallet</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(report?.itrPartnerRows || []).map((p) => (
                    <TableRow key={p.partner_id}>
                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="body2" fontWeight={600}>
                            {p.partner_name}
                          </Typography>
                          {p.kyc_status && (
                            <Chip
                              label={p.kyc_status}
                              size="small"
                              color={
                                p.kyc_status === 'VERIFIED'
                                  ? 'success'
                                  : p.kyc_status === 'REJECTED'
                                  ? 'error'
                                  : 'warning'
                              }
                              variant="outlined"
                              sx={{ height: 20, fontSize: '0.68rem' }}
                            />
                          )}
                        </Stack>
                      </TableCell>
                      <TableCell>{p.pan_number || '—'}</TableCell>
                      <TableCell>{formatAadhaarLast4(p.aadhaar_last4)}</TableCell>
                      <TableCell align="right">{p.completed_bookings ?? 0}</TableCell>
                      <TableCell align="right">₹{Number(p.gross_volume || 0).toFixed(2)}</TableCell>
                      <TableCell align="right">
                        ₹{Number(p.platform_commission || 0).toFixed(2)}
                      </TableCell>
                      <TableCell align="right">
                        ₹{Number(p.payout_debits || 0).toFixed(2)}
                      </TableCell>
                      <TableCell align="right">
                        ₹{Number(p.current_wallet_balance || 0).toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {(report?.itrPartnerRows || []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} align="center">
                        No partner tax records found for this date range.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </>
      )}
    </Stack>
  );
}
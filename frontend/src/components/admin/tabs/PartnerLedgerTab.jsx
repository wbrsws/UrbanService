import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TablePagination,
  TextField,
  Tooltip,
  Typography,
  Divider,
} from '@mui/material';

import DownloadIcon from '@mui/icons-material/Download';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import AddIcon from '@mui/icons-material/Add';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import PaymentsIcon from '@mui/icons-material/Payments';
import BarChartIcon from '@mui/icons-material/BarChart';
import InvoiceModal from '../../InvoiceModal';
import axiosClient from '../../../api/axiosClient';

const fmtInr = (value) => `₹${Number(value || 0).toLocaleString('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})}`;

const formatLedgerDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
};

const csvValue = (value) => {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
};

export default function PartnerLedgerTab({
  overview = {},
  partners = [],
  filteredLedger = [],
  ledgerTotal = 0,
  ledgerPage = 0,
  ledgerLimit = 10,
  ledgerLoading = false,
  ledgerError = '',
  setLedgerPage,
  setLedgerLimit,
  ledgerFromDate = '',
  ledgerToDate = '',
  setLedgerFromDate,
  setLedgerToDate,
  ledgerPartnerFilter = 'ALL',
  setLedgerPartnerFilter,
  settlementPartnerId = '',
  setSettlementPartnerId,
  setSettlementTarget,
  onRefresh,
  ledgerSummary,
ledgerEntryType,
setLedgerEntryType,
}) {
  const [invoiceBookingId, setInvoiceBookingId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const hasInvalidDateRange = Boolean(
    ledgerFromDate && ledgerToDate && ledgerFromDate > ledgerToDate
  );

  const walletTotal = useMemo(
    () => partners.reduce(
      (sum, partner) => sum + Number(partner.wallet_balance || 0),
      0
    ),
    [partners]
  );

  const selectedSettlementPartner = partners.find(
    (partner) => String(partner.id) === String(settlementPartnerId)
  );

  const handleResetFilters = () => {
    setLedgerFromDate('');
    setLedgerToDate('');
    setLedgerPartnerFilter('ALL');
    setLedgerPage(0);
  };

  const handleExportCsv = async () => {
    if (hasInvalidDateRange || Number(ledgerTotal) === 0 || exporting) return;

    setExporting(true);
    setExportError('');

    try {
      const params = { page: 1, limit: 100 };
      if (ledgerPartnerFilter !== 'ALL') params.partner_id = ledgerPartnerFilter;
      if (ledgerFromDate) params.from = ledgerFromDate;
      if (ledgerToDate) params.to = ledgerToDate;

      // Fetch every server-side page. Export is not limited to the visible page.
      const firstResponse = await axiosClient.get('/admin/ledger', { params });
      const firstData = firstResponse.data || {};
      const allRows = [...(firstData.ledger || [])];
      const totalPages = Math.max(
        1,
        Number(firstData.pagination?.totalPages || 1)
      );

      for (let page = 2; page <= totalPages; page += 1) {
        const response = await axiosClient.get('/admin/ledger', {
          params: { ...params, page },
        });
        allRows.push(...(response.data?.ledger || []));
      }

      if (!allRows.length) {
        setExportError('There are no ledger entries to export for these filters.');
        return;
      }

      const headers = [
        'Partner',
        'Booking',
        'Entry Type',
        'Remarks',
        'Updated By',
        'Updated By Role',
        'Date (IST)',
        'Amount',
        'Wallet Balance After',
        'Booking ID',
        'Ledger ID',
      ];

      const rows = allRows.map((row) => [
        row.partner_name,
        row.booking_code,
        row.entry_type,
        row.remarks,
        row.updated_by_name || 'System',
        row.updated_by_role || 'SYSTEM',
        formatLedgerDateTime(row.created_at),
        Number(row.amount || 0).toFixed(2),
        Number(row.balance_after || 0).toFixed(2),
        row.booking_id,
        row.id,
      ]);

      const csvContent = [
        headers.map(csvValue).join(','),
        ...rows.map((row) => row.map(csvValue).join(',')),
      ].join('\r\n');

      const blob = new Blob(['\uFEFF', csvContent], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `UrbaneX_Partner_Ledger_${ledgerFromDate || 'All'}_to_${ledgerToDate || 'All'}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(
        error.response?.data?.error || 'Unable to export the complete ledger.'
      );
    } finally {
      setExporting(false);
    }
  };

  const rows = Array.isArray(filteredLedger) ? filteredLedger : [];
  const firstRowNumber = ledgerTotal === 0 ? 0 : ledgerPage * ledgerLimit + 1;
  const lastRowNumber = Math.min((ledgerPage + 1) * ledgerLimit, ledgerTotal);

  return (
    <>
      <Stack spacing={3}>
        
<Box
  sx={{
    display: 'grid',
    gridTemplateColumns: {
      xs: '1fr',
      sm: 'repeat(2, minmax(0, 1fr))',
      lg: 'repeat(4, minmax(0, 1fr))',
    },
    gap: 2,
  }}
>
  {/* TOTAL TRANSACTIONS */}
  <Paper
    elevation={0}
    sx={{
      p: 2,
      border: '1px solid #dbeafe',
      borderRadius: 2.5,
      background: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)',
    }}
  >
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
      <Box>
        <Typography variant="caption" sx={{ color: '#475569', fontWeight: 600 }}>
          Total Transactions
        </Typography>

        <Typography variant="h5" fontWeight={800} sx={{ color: '#0f172a', mt: 0.6 }}>
          {Number(ledgerSummary?.total_transactions || 0).toLocaleString('en-IN')}
        </Typography>

        <Typography variant="caption" sx={{ color: '#2563eb', display: 'block', mt: 0.4 }}>
          All matching ledger entries
        </Typography>
      </Box>

      <ReceiptLongIcon sx={{ color: '#2563eb', fontSize: 23 }} />
    </Stack>
  </Paper>

  {/* TOTAL CREDITS */}
  <Paper
    elevation={0}
    sx={{
      p: 2,
      border: '1px solid #bbf7d0',
      borderRadius: 2.5,
      background: 'linear-gradient(135deg, #ecfdf5 0%, #ffffff 100%)',
    }}
  >
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
      <Box>
        <Typography variant="caption" sx={{ color: '#475569', fontWeight: 600 }}>
          Total Credits
        </Typography>

        <Typography variant="h5" fontWeight={800} sx={{ color: '#15803d', mt: 0.6 }}>
          {fmtInr(ledgerSummary?.total_credits)}
        </Typography>

        <Typography variant="caption" sx={{ color: '#15803d', display: 'block', mt: 0.4 }}>
          Total amount credited
        </Typography>
      </Box>

      <TrendingUpIcon sx={{ color: '#059669', fontSize: 23 }} />
    </Stack>
  </Paper>

  {/* TOTAL DEBITS */}
  <Paper
    elevation={0}
    sx={{
      p: 2,
      border: '1px solid #fecaca',
      borderRadius: 2.5,
      background: 'linear-gradient(135deg, #fef2f2 0%, #ffffff 100%)',
    }}
  >
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
      <Box>
        <Typography variant="caption" sx={{ color: '#475569', fontWeight: 600 }}>
          Total Debits
        </Typography>

        <Typography variant="h5" fontWeight={800} sx={{ color: '#b91c1c', mt: 0.6 }}>
          {fmtInr(ledgerSummary?.total_debits)}
        </Typography>

        <Typography variant="caption" sx={{ color: '#dc2626', display: 'block', mt: 0.4 }}>
          Total amount debited
        </Typography>
      </Box>

      <PaymentsIcon sx={{ color: '#dc2626', fontSize: 23 }} />
    </Stack>
  </Paper>

  {/* NET MOVEMENT */}
  <Paper
    elevation={0}
    sx={{
      p: 2,
      border: '1px solid #e9d5ff',
      borderRadius: 2.5,
      background: 'linear-gradient(135deg, #faf5ff 0%, #ffffff 100%)',
    }}
  >
    <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
      <Box>
        <Typography variant="caption" sx={{ color: '#475569', fontWeight: 600 }}>
          Net Movement
        </Typography>

        <Typography
          variant="h5"
          fontWeight={800}
          sx={{
            color:
              Number(ledgerSummary?.net_movement || 0) < 0
                ? '#b91c1c'
                : '#6b21a8',
            mt: 0.6,
          }}
        >
          {fmtInr(ledgerSummary?.net_movement)}
        </Typography>

        <Typography
          variant="caption"
          sx={{
            color:
              Number(ledgerSummary?.net_movement || 0) < 0
                ? '#b91c1c'
                : '#7e22ce',
            display: 'block',
            mt: 0.4,
          }}
        >
          Credits minus debits
        </Typography>
      </Box>

      <BarChartIcon sx={{ color: '#9333ea', fontSize: 23 }} />
    </Stack>
  </Paper>
</Box>


        <Paper elevation={0} sx={{ p: { xs: 1.5, sm: 2.25 }, border: '1px solid #e2e8f0', borderRadius: 3, bgcolor: '#ffffff', boxShadow: '0 4px 18px rgba(15, 23, 42, 0.045)' }}>
          <Stack spacing={2.5}>
            
{/* LEDGER HEADER */}

<Stack
  direction={{ xs: 'column', sm: 'row' }}
  justifyContent="space-between"
  alignItems={{ xs: 'stretch', sm: 'center' }}
  spacing={2}
>
  <Box sx={{ flex: 1, minWidth: 0 }}>
    <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
      <Typography
        variant="h6"
        fontWeight={750}
        sx={{ color: '#172033', letterSpacing: '-0.02em' }}
      >
        Partner Ledger Entries
      </Typography>

      <Chip
        label={`${ledgerTotal} Entries`}
        size="small"
        color="primary"
        variant="outlined"
        sx={{ fontWeight: 600, height: 23 }}
      />
    </Stack>

    <Typography
      variant="body2"
      color="text.secondary"
      sx={{ mt: 0.5 }}
    >
      Monitor partner transactions, wallet movements and cash fee collections.
    </Typography>
  </Box>

  <Button
    variant="contained"
    startIcon={<AddIcon />}
    disabled={!selectedSettlementPartner}
    onClick={() => {
      if (selectedSettlementPartner) {
        setSettlementTarget(selectedSettlementPartner);
      }
    }}
    sx={{
      minHeight: 42,
      px: 2.5,
      borderRadius: 2,
      textTransform: 'none',
      fontWeight: 700,
      whiteSpace: 'nowrap',
      width: 'fit-content',
      alignSelf: { xs: 'flex-end', sm: 'center' },
      flexShrink: 0,
      boxShadow: 'none',
      '&:hover': {
        boxShadow: '0 4px 10px rgba(37,99,235,0.22)',
      },
    }}
  >
    Record Settlement
  </Button>
</Stack>


{/* FILTER PANEL */}
<Paper
  elevation={0}
  sx={{
    border: '1px solid #e2e8f0',
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  }}
>
  {/* FILTER PANEL HEADER */}
  <Box
    sx={{
      px: { xs: 2, sm: 2.5 },
      py: 1.5,
      backgroundColor: '#f8fafc',
      borderBottom: '1px solid #e2e8f0',
    }}
  >
    <Stack
      direction="row"
      justifyContent="space-between"
      alignItems="center"
    >
      <Stack direction="row" alignItems="center" spacing={1}>
        <Box
          sx={{
            width: 32,
            height: 32,
            borderRadius: 1.5,
            display: 'grid',
            placeItems: 'center',
            backgroundColor: '#eaf2ff',
          }}
        >
          <FilterAltIcon sx={{ color: '#2563eb', fontSize: 19 }} />
        </Box>

        <Box>
          <Typography fontWeight={700} variant="subtitle2">
            Filter Transactions
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Refine ledger records using the options below
          </Typography>
        </Box>
      </Stack>

      <Tooltip title="Clear all filters">
        <span>
          <IconButton
            size="small"
            onClick={handleResetFilters}
            disabled={
              !ledgerFromDate &&
              !ledgerToDate &&
              ledgerPartnerFilter === 'ALL' &&
              !ledgerEntryType
            }
            sx={{
              border: '1px solid #e2e8f0',
              borderRadius: 1.5,
              color: '#64748b',
              backgroundColor: '#ffffff',
            }}
          >
            <RestartAltIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
    </Stack>
  </Box>

  {/* FILTER FIELDS */}
  <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          sm: 'repeat(2, minmax(0, 1fr))',
          lg: 'repeat(3, minmax(0, 1fr))',
        },
        gap: 2,
      }}
    >
      {/* TRANSACTION TYPE */}
      <TextField
        select
        size="small"
        label="Transaction Type"
        value={ledgerEntryType}
        onChange={(event) => {
          setLedgerEntryType(event.target.value);
          setLedgerPage(0);
        }}
        fullWidth
      >
        <MenuItem value="">All Transaction Types</MenuItem>

        {[
          'ADJUSTMENT',
          'COD_COMMISSION_DEBIT',
          'SEC_9_5_TAX_DEBIT',
        ].map((type) => (
          <MenuItem key={type} value={type}>
            {type.replace(/_/g, ' ')}
          </MenuItem>
        ))}
      </TextField>

      {/* PARTNER FILTER */}
      <TextField
        select
        size="small"
        label="Partner"
        value={ledgerPartnerFilter}
        onChange={(event) => {
          setLedgerPartnerFilter(event.target.value);
          setLedgerPage(0);
        }}
        fullWidth
      >
        <MenuItem value="ALL">All Partners</MenuItem>

        {partners.map((partner) => (
          <MenuItem key={partner.id} value={String(partner.id)}>
            {partner.full_name}
          </MenuItem>
        ))}
      </TextField>

      {/* SETTLEMENT PARTNER */}
      <TextField
        select
        size="small"
        label="Partner for Cash Settlement"
        value={settlementPartnerId}
        onChange={(event) => {
          setSettlementPartnerId(event.target.value);
        }}
        fullWidth
      >
        <MenuItem value="">
          {partners.some(
            (partner) => Number(partner.wallet_balance) < 0
          )
            ? 'Select partner with outstanding dues'
            : 'No outstanding dues'}
        </MenuItem>

        {partners
          .filter(
            (partner) => Number(partner.wallet_balance) < 0
          )
          .map((partner) => (
            <MenuItem
              key={partner.id}
              value={String(partner.id)}
            >
              {partner.full_name} ·{' '}
              {fmtInr(Math.abs(Number(partner.wallet_balance)))} due
            </MenuItem>
          ))}
      </TextField>
    </Box>

    <Divider sx={{ my: 2.5, borderColor: '#edf0f4' }} />

    {/* DATE FILTERS */}
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2}
      alignItems={{ xs: 'stretch', sm: 'center' }}
    >
      <Box
  sx={{
    minWidth: { sm: 150 },
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignSelf: { xs: 'flex-start', sm: 'stretch' },
    py: { xs: 0, sm: 0.5 },
  }}
>
  <Typography
    variant="caption"
    fontWeight={700}
    color="text.secondary"
    sx={{ lineHeight: 1.5, letterSpacing: '0.04em' }}
  >
    DATE RANGE
  </Typography>

  <Typography
    variant="caption"
    color="text.secondary"
    sx={{ lineHeight: 1.5 }}
  >
    Filter by transaction date
  </Typography>
</Box>

      <TextField
        type="date"
        label="From Date"
        size="small"
        value={ledgerFromDate}
        onChange={(event) => {
          setLedgerFromDate(event.target.value);
          setLedgerPage(0);
        }}
        slotProps={{
          inputLabel: { shrink: true },
        }}
        sx={{ flex: 1 }}
      />

      <TextField
        type="date"
        label="To Date"
        size="small"
        value={ledgerToDate}
        onChange={(event) => {
          setLedgerToDate(event.target.value);
          setLedgerPage(0);
        }}
        slotProps={{
          inputLabel: { shrink: true },
        }}
        sx={{ flex: 1 }}
      />

      <Button
        variant="outlined"
        color="inherit"
        startIcon={<RestartAltIcon />}
        onClick={handleResetFilters}
        disabled={
          !ledgerFromDate &&
          !ledgerToDate &&
          ledgerPartnerFilter === 'ALL' &&
          !ledgerEntryType
        }
        sx={{
          minHeight: 40,
          px: 2,
          whiteSpace: 'nowrap',
          borderColor: '#cbd5e1',
          color: '#475569',
          textTransform: 'none',
          borderRadius: 2,
        }}
      >
        Reset Filters
      </Button>
    </Stack>

    {/* INVALID DATE WARNING */}
    {hasInvalidDateRange && (
      <Alert severity="warning" sx={{ mt: 2 }}>
        From Date cannot be later than To Date.
      </Alert>
    )}
  </Box>

  <Divider sx={{ borderColor: '#e2e8f0' }} />

  {/* RESULT SUMMARY AND ACTIONS */}
  <Box
    sx={{
      px: { xs: 2, sm: 2.5 },
      py: 1.5,
      backgroundColor: '#fafbfd',
    }}
  >
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      justifyContent="space-between"
      alignItems={{ xs: 'stretch', sm: 'center' }}
      spacing={1.5}
    >
      <Box>
        <Typography variant="body2" fontWeight={650} color="#334155">
          {ledgerLoading
            ? 'Updating transactions...'
            : ledgerTotal > 0
              ? `Showing ${firstRowNumber}–${lastRowNumber} of ${ledgerTotal} entries`
              : 'No matching transactions found'}
        </Typography>

        <Typography variant="caption" color="text.secondary">
          Summary cards reflect all matching records
        </Typography>
      </Box>

      <Stack
        direction="row"
        spacing={1}
        sx={{ flexWrap: 'wrap' }}
      >
        <Button
          variant="outlined"
          size="small"
          onClick={onRefresh}
          disabled={ledgerLoading}
          startIcon={
            ledgerLoading
              ? <CircularProgress size={14} />
              : <RestartAltIcon />
          }
          sx={{
            minHeight: 36,
            borderRadius: 2,
            textTransform: 'none',
            fontWeight: 600,
          }}
        >
          Refresh
        </Button>

        <Button
          variant="contained"
          size="small"
          startIcon={
            exporting
              ? <CircularProgress size={15} color="inherit" />
              : <DownloadIcon />
          }
          onClick={handleExportCsv}
          disabled={
            hasInvalidDateRange ||
            ledgerTotal === 0 ||
            exporting ||
            ledgerLoading
          }
          sx={{
            minHeight: 36,
            px: 2,
            borderRadius: 2,
            textTransform: 'none',
            fontWeight: 700,
            boxShadow: 'none',
          }}
        >
          {exporting
            ? 'Preparing CSV...'
            : `Export All (${ledgerTotal})`}
        </Button>
      </Stack>
    </Stack>

    {exportError && (
      <Alert
        severity="error"
        sx={{ mt: 1.5 }}
        onClose={() => setExportError('')}
      >
        {exportError}
      </Alert>
    )}
  </Box>
</Paper>


            {ledgerError && <Alert severity="error">{ledgerError}</Alert>}

            <Box sx={{ width: '100%', overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 2, overflow: 'auto' }}>
              <Table size="small" sx={{ minWidth: 1000, '& .MuiTableCell-root': { px: 1.5, py: 1.6, borderColor: '#edf0f4', verticalAlign: 'middle' }, '& .MuiTableHead-root .MuiTableCell-root': { bgcolor: '#f8fafc', color: '#475569', fontWeight: 750, fontSize: '0.75rem', letterSpacing: '0.025em', whiteSpace: 'nowrap', py: 1.7 }, '& .MuiTableBody-root .MuiTableRow-root:hover': { bgcolor: '#f8fbff' } }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Partner</TableCell>
                    <TableCell>Booking</TableCell>
                    <TableCell>Type &amp; Remarks</TableCell>
                    <TableCell>Updated By</TableCell>
                    <TableCell>Date</TableCell>
                    <TableCell align="right">Amount</TableCell>
                    <TableCell align="right">Wallet Balance After</TableCell>
                    <TableCell align="center">Invoice</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {ledgerLoading ? (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ py: 5 }}>
                        <CircularProgress size={28} />
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                          Loading ledger entries…
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : hasInvalidDateRange ? (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                        <Typography color="warning.main">
                          Please select a valid date range.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                        <Typography color="text.secondary">
                          No ledger entries found for the selected filters.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    rows.map((row) => {
                      const amount = Number(row.amount || 0);
                      return (
                        <TableRow key={row.id} hover>
                          <TableCell>
                            <Typography variant="body2" fontWeight={600}>
                              {row.partner_name || '—'}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">
                              {row.booking_code || '—'}
                            </Typography>
                          </TableCell>
                          <TableCell sx={{ minWidth: 220 }}>
                            <Stack spacing={0.5} alignItems="flex-start">
                              <Chip label={row.entry_type || '—'} size="small" />
                              <Typography variant="caption" color="text.secondary">
                                {row.remarks || '—'}
                              </Typography>
                            </Stack>
                          </TableCell>
                          <TableCell sx={{ minWidth: 130 }}>
                            {row.updated_by_name ? (
                              <Stack spacing={0.25} alignItems="flex-start">
                                <Typography variant="body2" fontWeight={600}>
                                  {row.updated_by_name}
                                </Typography>
                                <Chip
                                  size="small"
                                  label={row.updated_by_role === 'ZONAL_ADMIN'
                                    ? 'Zonal Admin'
                                    : row.updated_by_role || 'Admin'}
                                  variant="outlined"
                                  color={row.updated_by_role === 'ZONAL_ADMIN' ? 'secondary' : 'primary'}
                                  sx={{ height: 20, fontSize: '0.7rem' }}
                                />
                              </Stack>
                            ) : (
                              <Typography variant="caption" color="text.secondary">
                                System
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell sx={{ minWidth: 145 }}>
                            <Typography variant="body2" whiteSpace="nowrap">
                              {formatLedgerDateTime(row.created_at)}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography
                              variant="body2"
                              fontWeight={600}
                              color={amount >= 0 ? 'success.main' : 'error.main'}
                              whiteSpace="nowrap"
                            >
                              {amount >= 0 ? `+${fmtInr(amount)}` : `-${fmtInr(Math.abs(amount))}`}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2" whiteSpace="nowrap">
                              {fmtInr(row.balance_after)}
                            </Typography>
                          </TableCell>
                          <TableCell align="center">
                            {row.booking_id ? (
                              <Tooltip title="View Commission / Booking Invoices">
                                <IconButton
                                  size="small"
                                  color="primary"
                                  onClick={() => setInvoiceBookingId(row.booking_id)}
                                >
                                  <ReceiptLongIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            ) : (
                              <Typography variant="caption" color="text.secondary">
                                —
                              </Typography>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </Box>

            <TablePagination
              component="div"
              count={Number(ledgerTotal || 0)}
              page={ledgerPage}
              onPageChange={(_, newPage) => setLedgerPage(newPage)}
              rowsPerPage={ledgerLimit}
              onRowsPerPageChange={(event) => {
                setLedgerLimit(Number(event.target.value));
                setLedgerPage(0);
              }}
              rowsPerPageOptions={[5, 10, 25, 50, 100]}
              labelRowsPerPage="Entries per page"
              sx={{
                borderTop: '1px solid #e2e8f0',
                color: '#64748b',
                '.MuiTablePagination-toolbar': {
                  px: { xs: 0, sm: 2 },
                  flexWrap: 'wrap',
                  minHeight: 58,
                  '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': { fontSize: '0.78rem' },
                },
              }}
            />
          </Stack>
        </Paper>
      </Stack>

      <InvoiceModal
        open={Boolean(invoiceBookingId)}
        bookingId={invoiceBookingId}
        onClose={() => setInvoiceBookingId(null)}
      />
    </>
  );
}


import React, { useEffect, useMemo, useState } from 'react';

import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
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
} from '@mui/material';

import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import BarChartRoundedIcon from '@mui/icons-material/BarChartRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import SwapVertRoundedIcon from '@mui/icons-material/SwapVertRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';

import InvoiceModal from '../../InvoiceModal';
import axiosClient from '../../../api/axiosClient';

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
  danger: '#C43D4B',
  dangerLight: '#FFF0F0',
  warning: '#B7791F',
  warningLight: '#FFF7E8',
};

// Maximum date difference in calendar days.
const MAX_DATE_RANGE = 366;

// ------------------------------------------------------
// DATE UTILITIES
// ------------------------------------------------------

const toDateInputValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const getToday = () => {
  return toDateInputValue(new Date());
};

const getDefaultFromDate = () => {
  const date = new Date();

  date.setDate(date.getDate() - MAX_DATE_RANGE);

  return toDateInputValue(date);
};

const getDateDifference = (from, to) => {
  if (!from || !to) return 0;

  const fromTime = Date.parse(`${from}T00:00:00Z`);
  const toTime = Date.parse(`${to}T00:00:00Z`);

  return Math.round((toTime - fromTime) / 86400000);
};

// ------------------------------------------------------
// FORMAT UTILITIES
// ------------------------------------------------------

const fmtInr = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN', {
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

const formatDateLabel = (value) => {
  if (!value) return 'Not selected';

  const date = new Date(`${value}T00:00:00`);

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const csvValue = (value) => {
  const text = String(value ?? '');

  return `"${text.replace(/"/g, '""')}"`;
};

// ------------------------------------------------------
// SUMMARY CARD
// ------------------------------------------------------

function LedgerStatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
  background,
  border,
}) {
  return (
    <Paper
      elevation={0}
      sx={{
        height: '100%',
        p: 2,
        borderRadius: 3,
        border: `1px solid ${border}`,
        background: `linear-gradient(135deg, ${background} 0%, #FFFFFF 100%)`,
        transition: 'all .2s ease',

        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: '0 6px 18px rgba(30,35,70,.06)',
        },
      }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="flex-start"
        spacing={1}
      >
        <Box minWidth={0}>
          <Typography
            fontSize={11}
            fontWeight={700}
            color={COLORS.secondary}
          >
            {title}
          </Typography>

          <Typography
            fontSize={{ xs: 20, sm: 23 }}
            fontWeight={850}
            color={color}
            mt={0.8}
            sx={{
              overflowWrap: 'anywhere',
              letterSpacing: '-0.5px',
            }}
          >
            {value}
          </Typography>

          <Typography
            fontSize={10}
            color={COLORS.secondary}
            mt={0.6}
          >
            {subtitle}
          </Typography>
        </Box>

        <Box
          sx={{
            width: 39,
            height: 39,
            borderRadius: 2,
            bgcolor: '#FFFFFF',
            color,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          <Icon sx={{ fontSize: 20 }} />
        </Box>
      </Stack>
    </Paper>
  );
}

// ------------------------------------------------------
// MAIN COMPONENT
// ------------------------------------------------------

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

  ledgerEntryType = '',
  setLedgerEntryType,
}) {
  const [invoiceBookingId, setInvoiceBookingId] = useState(null);

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  // ----------------------------------------------------
  // DEFAULT DATE INITIALIZATION
  // ----------------------------------------------------

  useEffect(() => {
    const today = getToday();
    const defaultFrom = getDefaultFromDate();

    if (!ledgerFromDate) {
      setLedgerFromDate(defaultFrom);
    }

    if (!ledgerToDate) {
      setLedgerToDate(today);
    }
  }, [
    ledgerFromDate,
    ledgerToDate,
    setLedgerFromDate,
    setLedgerToDate,
  ]);

  // ----------------------------------------------------
  // DATE VALIDATION
  // ----------------------------------------------------

  const today = getToday();
  const earliestAllowedDate = getDefaultFromDate();

  const dateDifference = getDateDifference(
    ledgerFromDate,
    ledgerToDate
  );

  const hasInvalidDateRange = Boolean(
    ledgerFromDate &&
    ledgerToDate &&
    (
      ledgerFromDate > ledgerToDate ||
      dateDifference > MAX_DATE_RANGE ||
      ledgerFromDate < earliestAllowedDate ||
      ledgerToDate > today
    )
  );

  const dateRangeError = useMemo(() => {
    if (!ledgerFromDate || !ledgerToDate) {
      return 'Please select both transaction dates.';
    }

    if (ledgerFromDate > ledgerToDate) {
      return 'From Date cannot be later than To Date.';
    }

    if (dateDifference > MAX_DATE_RANGE) {
      return 'The maximum permitted date range is 366 days.';
    }

    if (ledgerFromDate < earliestAllowedDate) {
      return 'From Date cannot be earlier than the permitted date range.';
    }

    if (ledgerToDate > today) {
      return 'Future dates are not permitted.';
    }

    return '';
  }, [
    ledgerFromDate,
    ledgerToDate,
    dateDifference,
    earliestAllowedDate,
    today,
  ]);

  // ----------------------------------------------------
  // SUMMARY CALCULATIONS
  // ----------------------------------------------------

  const selectedSettlementPartner = partners.find(
    (partner) =>
      String(partner.id) === String(settlementPartnerId)
  );

  const walletTotal = useMemo(
    () =>
      partners.reduce(
        (sum, partner) =>
          sum + Number(partner.wallet_balance || 0),
        0
      ),
    [partners]
  );

  const totalTransactions = Number(
    ledgerSummary?.total_transactions || 0
  );

  const totalCredits = Number(
    ledgerSummary?.total_credits || 0
  );

  const totalDebits = Number(
    ledgerSummary?.total_debits || 0
  );

  const netMovement = Number(
    ledgerSummary?.net_movement || 0
  );

  // ----------------------------------------------------
  // RESET FILTERS
  // ----------------------------------------------------

  const handleResetFilters = () => {
    setLedgerFromDate(getDefaultFromDate());
    setLedgerToDate(getToday());

    setLedgerPartnerFilter('ALL');
    setLedgerEntryType('');

    setLedgerPage(0);

    setExportError('');
  };

  // ----------------------------------------------------
  // EXPORT COMPLETE LEDGER CSV
  // ----------------------------------------------------

  const handleExportCsv = async () => {
    if (
      hasInvalidDateRange ||
      !ledgerFromDate ||
      !ledgerToDate ||
      Number(ledgerTotal) === 0 ||
      exporting
    ) {
      return;
    }

    setExporting(true);
    setExportError('');

    try {
      const params = {
        page: 1,
        limit: 100,
      };

      if (ledgerPartnerFilter !== 'ALL') {
        params.partner_id = ledgerPartnerFilter;
      }

      if (ledgerEntryType) {
        params.entry_type = ledgerEntryType;
      }

      params.from = ledgerFromDate;
      params.to = ledgerToDate;

      const firstResponse = await axiosClient.get(
        '/admin/ledger',
        { params }
      );

      const firstData = firstResponse.data || {};

      const allRows = [
        ...(firstData.ledger || []),
      ];

      const totalPages = Math.max(
        1,
        Number(firstData.pagination?.totalPages || 1)
      );

      for (
        let page = 2;
        page <= totalPages;
        page += 1
      ) {
        const response = await axiosClient.get(
          '/admin/ledger',
          {
            params: {
              ...params,
              page,
            },
          }
        );

        allRows.push(
          ...(response.data?.ledger || [])
        );
      }

      if (!allRows.length) {
        setExportError(
          'There are no ledger entries to export for these filters.'
        );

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
        ...rows.map((row) =>
          row.map(csvValue).join(',')
        ),
      ].join('\r\n');

      const blob = new Blob(
        ['\uFEFF', csvContent],
        {
          type: 'text/csv;charset=utf-8;',
        }
      );

      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');

      link.href = url;

      link.download =
        `UrbaneX_Partner_Ledger_${ledgerFromDate}_to_${ledgerToDate}.csv`;

      document.body.appendChild(link);

      link.click();
      link.remove();

      URL.revokeObjectURL(url);

    } catch (error) {
      setExportError(
        error.response?.data?.error ||
        'Unable to export the complete ledger.'
      );
    } finally {
      setExporting(false);
    }
  };

  // ----------------------------------------------------
  // PAGINATION
  // ----------------------------------------------------

  const rows = Array.isArray(filteredLedger)
    ? filteredLedger
    : [];

  const firstRowNumber =
    ledgerTotal === 0
      ? 0
      : ledgerPage * ledgerLimit + 1;

  const lastRowNumber = Math.min(
    (ledgerPage + 1) * ledgerLimit,
    ledgerTotal
  );

  // ----------------------------------------------------
  // COMMON FIELD STYLING
  // ----------------------------------------------------

  const fieldSx = {
    '& .MuiOutlinedInput-root': {
      borderRadius: 2,
      bgcolor: '#FAFBFD',
      fontSize: 12,

      '&.Mui-focused fieldset': {
        borderColor: COLORS.primary,
      },
    },

    '& .MuiInputLabel-root': {
      fontSize: 12,
    },
  };

  const hasActiveFilters =
    ledgerPartnerFilter !== 'ALL' ||
    Boolean(ledgerEntryType) ||
    ledgerFromDate !== getDefaultFromDate() ||
    ledgerToDate !== today;

  // ----------------------------------------------------
  // RENDER
  // ----------------------------------------------------

  return (
    <>
      <Stack spacing={2.5}>

        {/* ==========================================
            LEDGER SUMMARY
        ========================================== */}

        <Box
          sx={{
            display: 'grid',

            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: 'repeat(2, minmax(0, 1fr))',
              lg: 'repeat(4, minmax(0, 1fr))',
            },

            gap: 1.5,
          }}
        >
          <LedgerStatCard
            title="Total Transactions"
            value={totalTransactions.toLocaleString('en-IN')}
            subtitle="Matching ledger entries"
            icon={ReceiptLongRoundedIcon}
            color="#2563EB"
            background="#EFF6FF"
            border="#DBEAFE"
          />

          <LedgerStatCard
            title="Total Credits"
            value={fmtInr(totalCredits)}
            subtitle="Total amount credited"
            icon={TrendingUpRoundedIcon}
            color="#15803D"
            background="#ECFDF5"
            border="#BBF7D0"
          />

          <LedgerStatCard
            title="Total Debits"
            value={fmtInr(totalDebits)}
            subtitle="Total amount debited"
            icon={PaymentsRoundedIcon}
            color="#B91C1C"
            background="#FEF2F2"
            border="#FECACA"
          />

          <LedgerStatCard
            title="Net Movement"
            value={fmtInr(netMovement)}
            subtitle="Credits minus debits"
            icon={BarChartRoundedIcon}
            color={
              netMovement < 0
                ? '#B91C1C'
                : '#7E22CE'
            }
            background="#FAF5FF"
            border="#E9D5FF"
          />
        </Box>

        {/* ==========================================
            MAIN LEDGER PANEL
        ========================================== */}

        <Paper
          elevation={0}
          sx={{
            border: `1px solid ${COLORS.border}`,
            borderRadius: 3,
            bgcolor: '#FFFFFF',
            overflow: 'hidden',
            boxShadow: '0 3px 15px rgba(30,35,70,.035)',
          }}
        >

          {/* HEADER */}

          <Box
            sx={{
              p: { xs: 1.8, sm: 2.5 },
            }}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'stretch', sm: 'center' }}
              spacing={1.5}
            >
              <Box minWidth={0}>
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  flexWrap="wrap"
                >
                  <Typography
                    fontSize={{ xs: 16, sm: 19 }}
                    fontWeight={800}
                    color={COLORS.text}
                  >
                    Partner Ledger
                  </Typography>

                  <Chip
                    size="small"
                    label={`${ledgerTotal} Entries`}
                    sx={{
                      height: 23,
                      bgcolor: COLORS.primaryLight,
                      color: COLORS.primary,
                      fontWeight: 750,
                      fontSize: 10,
                    }}
                  />
                </Stack>

                <Typography
                  fontSize={11}
                  color={COLORS.secondary}
                  mt={0.6}
                >
                  Monitor partner transactions, wallet movements and settlement records.
                </Typography>
              </Box>

              <Button
                variant="contained"
                startIcon={<AddRoundedIcon />}
                disabled={!selectedSettlementPartner}
                onClick={() => {
                  if (selectedSettlementPartner) {
                    setSettlementTarget(
                      selectedSettlementPartner
                    );
                  }
                }}
                sx={{
                  minHeight: 40,
                  minWidth: 155,
                  borderRadius: 2,
                  textTransform: 'none',
                  fontSize: 11,
                  fontWeight: 750,
                  boxShadow: 'none',
                  alignSelf: {
                    xs: 'flex-end',
                    sm: 'center',
                  },

                  '&:hover': {
                    boxShadow: '0 4px 12px rgba(81,70,205,.2)',
                  },
                }}
              >
                Record Settlement
              </Button>
            </Stack>
          </Box>

          <Divider sx={{ borderColor: COLORS.border }} />

          {/* ========================================
              FILTER PANEL
          ======================================== */}

          <Box
            sx={{
              m: { xs: 1.5, sm: 2 },
              border: `1px solid ${COLORS.border}`,
              borderRadius: 2.5,
              overflow: 'hidden',
            }}
          >

            {/* FILTER HEADER */}

            <Box
              sx={{
                px: 2,
                py: 1.4,
                bgcolor: '#F8F9FC',
                borderBottom: `1px solid ${COLORS.border}`,
              }}
            >
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
              >
                <Stack
                  direction="row"
                  spacing={1.2}
                  alignItems="center"
                >
                  <Box
                    sx={{
                      width: 34,
                      height: 34,
                      borderRadius: 1.8,
                      bgcolor: COLORS.primaryLight,
                      color: COLORS.primary,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <FilterAltRoundedIcon fontSize="small" />
                  </Box>

                  <Box>
                    <Typography
                      fontSize={13}
                      fontWeight={750}
                      color={COLORS.text}
                    >
                      Filter Transactions
                    </Typography>

                    <Typography
                      fontSize={10}
                      color={COLORS.secondary}
                    >
                      Search and refine ledger records
                    </Typography>
                  </Box>
                </Stack>

                <Tooltip title="Restore default filters">
                  <IconButton
                    size="small"
                    onClick={handleResetFilters}
                    sx={{
                      border: `1px solid ${COLORS.border}`,
                      borderRadius: 1.5,
                      bgcolor: '#FFFFFF',
                      color: COLORS.secondary,
                    }}
                  >
                    <RestartAltRoundedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Box>

            <Box sx={{ p: { xs: 1.5, sm: 2.5 } }}>

              {/* GENERAL FILTERS */}

              <Box
                sx={{
                  display: 'grid',

                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: 'repeat(2, minmax(0, 1fr))',
                    lg: 'repeat(3, minmax(0, 1fr))',
                  },

                  gap: 1.5,
                }}
              >

                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Transaction Type"
                  value={ledgerEntryType || ''}
                  onChange={(event) => {
                    setLedgerEntryType(event.target.value);
                    setLedgerPage(0);
                  }}
                  sx={fieldSx}
                >
                  <MenuItem value="">
                    All Transaction Types
                  </MenuItem>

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

                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Partner"
                  value={ledgerPartnerFilter}
                  onChange={(event) => {
                    setLedgerPartnerFilter(
                      event.target.value
                    );

                    setLedgerPage(0);
                  }}
                  sx={fieldSx}
                >
                  <MenuItem value="ALL">
                    All Partners
                  </MenuItem>

                  {partners.map((partner) => (
                    <MenuItem
                      key={partner.id}
                      value={String(partner.id)}
                    >
                      {partner.full_name}
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Partner for Cash Settlement"
                  value={settlementPartnerId}
                  onChange={(event) => {
                    setSettlementPartnerId(
                      event.target.value
                    );
                  }}
                  sx={fieldSx}
                >
                  <MenuItem value="">
                    {partners.some(
                      (partner) =>
                        Number(partner.wallet_balance) < 0
                    )
                      ? 'Select partner with outstanding dues'
                      : 'No outstanding dues'}
                  </MenuItem>

                  {partners
                    .filter(
                      (partner) =>
                        Number(partner.wallet_balance) < 0
                    )
                    .map((partner) => (
                      <MenuItem
                        key={partner.id}
                        value={String(partner.id)}
                      >
                        {partner.full_name} ·{' '}
                        {fmtInr(
                          Math.abs(
                            Number(partner.wallet_balance)
                          )
                        )}{' '}
                        due
                      </MenuItem>
                    ))}
                </TextField>
              </Box>

              <Divider sx={{ my: 2.5 }} />

              {/* ====================================
                  DATE RANGE FILTER
              ==================================== */}

              <Stack
                direction={{ xs: 'column', md: 'row' }}
                spacing={2}
                alignItems={{ xs: 'stretch', md: 'center' }}
              >

                {/* DATE INTRODUCTION */}

                <Box
                  sx={{
                    minWidth: { md: 175 },
                    flexShrink: 0,
                  }}
                >
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="center"
                  >
                    <CalendarMonthRoundedIcon
                      sx={{
                        color: COLORS.primary,
                        fontSize: 19,
                      }}
                    />

                    <Typography
                      fontSize={12}
                      fontWeight={800}
                      color={COLORS.text}
                    >
                      Transaction Period
                    </Typography>
                  </Stack>

                  <Typography
                    fontSize={10}
                    color={COLORS.secondary}
                    mt={0.5}
                  >
                    Maximum range: 366 days
                  </Typography>
                </Box>

                {/* FROM DATE */}

                <TextField
                  type="date"
                  fullWidth
                  size="small"
                  label="From Date"
                  value={ledgerFromDate}
                  onChange={(event) => {
                    setLedgerFromDate(
                      event.target.value
                    );

                    setLedgerPage(0);
                  }}
                  slotProps={{
                    inputLabel: {
                      shrink: true,
                    },
                    htmlInput: {
                      min: earliestAllowedDate,
                      max: ledgerToDate || today,
                    },
                  }}
                  sx={{
                    ...fieldSx,
                    flex: 1,
                    minWidth: 0,
                  }}
                />

                {/* TO DATE */}

                <TextField
                  type="date"
                  fullWidth
                  size="small"
                  label="To Date"
                  value={ledgerToDate}
                  onChange={(event) => {
                    setLedgerToDate(
                      event.target.value
                    );

                    setLedgerPage(0);
                  }}
                  slotProps={{
                    inputLabel: {
                      shrink: true,
                    },
                    htmlInput: {
                      min: ledgerFromDate || earliestAllowedDate,
                      max: today,
                    },
                  }}
                  sx={{
                    ...fieldSx,
                    flex: 1,
                    minWidth: 0,
                  }}
                />

                {/* RESET */}

                <Button
                  variant="outlined"
                  color="inherit"
                  startIcon={<RestartAltRoundedIcon />}
                  onClick={handleResetFilters}
                  sx={{
                    minHeight: 40,
                    borderRadius: 2,
                    px: 2,
                    whiteSpace: 'nowrap',
                    textTransform: 'none',
                    fontSize: 11,
                    fontWeight: 700,
                    borderColor: COLORS.border,
                    color: COLORS.secondary,
                    flexShrink: 0,
                  }}
                >
                  Reset Filters
                </Button>
              </Stack>

              {/* DATE RANGE STATUS */}

              <Box
                sx={{
                  mt: 1.8,
                  p: 1.3,
                  borderRadius: 2,
                  bgcolor: hasInvalidDateRange
                    ? COLORS.dangerLight
                    : '#F5F6FC',
                  border: `1px solid ${
                    hasInvalidDateRange
                      ? '#FECACA'
                      : '#ECEBFA'
                  }`,
                }}
              >
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  alignItems={{ sm: 'center' }}
                  justifyContent="space-between"
                  spacing={0.8}
                >
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={1}
                  >
                    <CalendarMonthRoundedIcon
                      sx={{
                        fontSize: 16,
                        color: hasInvalidDateRange
                          ? COLORS.danger
                          : COLORS.primary,
                      }}
                    />

                    <Typography
                      fontSize={10}
                      fontWeight={650}
                      color={COLORS.text}
                    >
                      Selected period
                    </Typography>
                  </Stack>

                  <Typography
                    fontSize={10}
                    fontWeight={750}
                    color={
                      hasInvalidDateRange
                        ? COLORS.danger
                        : COLORS.primary
                    }
                  >
                    {formatDateLabel(ledgerFromDate)}
                    {' – '}
                    {formatDateLabel(ledgerToDate)}
                    {!hasInvalidDateRange &&
                      ledgerFromDate &&
                      ledgerToDate &&
                      ` (${dateDifference} days)`}
                  </Typography>
                </Stack>
              </Box>

              {hasInvalidDateRange && (
                <Alert
                  severity="error"
                  sx={{ mt: 1.5, fontSize: 11 }}
                >
                  {dateRangeError}
                </Alert>
              )}
            </Box>
          </Box>

          {/* ========================================
              RESULT SUMMARY / EXPORT
          ======================================== */}

          <Box
            sx={{
              px: { xs: 1.8, sm: 2.5 },
              py: 1.7,
              bgcolor: '#FAFBFD',
              borderTop: `1px solid ${COLORS.border}`,
              borderBottom: `1px solid ${COLORS.border}`,
            }}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
              spacing={1.5}
            >
              <Box>
                <Typography
                  fontSize={12}
                  fontWeight={750}
                  color={COLORS.text}
                >
                  {ledgerLoading
                    ? 'Updating transactions...'
                    : ledgerTotal > 0
                      ? `Showing ${firstRowNumber}–${lastRowNumber} of ${ledgerTotal} entries`
                      : 'No matching transactions found'}
                </Typography>

                <Typography
                  fontSize={10}
                  color={COLORS.secondary}
                  mt={0.4}
                >
                  Summary cards reflect matching ledger records.
                </Typography>
              </Box>

              <Stack
                direction="row"
                spacing={1}
                flexWrap="wrap"
              >
                <Button
                  variant="outlined"
                  size="small"
                  onClick={onRefresh}
                  disabled={ledgerLoading}
                  startIcon={
                    ledgerLoading
                      ? <CircularProgress size={14} />
                      : <RefreshRoundedIcon />
                  }
                  sx={{
                    minHeight: 36,
                    borderRadius: 2,
                    textTransform: 'none',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  Refresh
                </Button>

                <Button
                  variant="contained"
                  size="small"
                  startIcon={
                    exporting
                      ? <CircularProgress
                          size={14}
                          color="inherit"
                        />
                      : <DownloadRoundedIcon />
                  }
                  onClick={handleExportCsv}
                  disabled={
                    hasInvalidDateRange ||
                    !ledgerFromDate ||
                    !ledgerToDate ||
                    ledgerTotal === 0 ||
                    exporting ||
                    ledgerLoading
                  }
                  sx={{
                    minHeight: 36,
                    borderRadius: 2,
                    px: 2,
                    textTransform: 'none',
                    fontSize: 11,
                    fontWeight: 750,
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

          {/* ========================================
              LEDGER TABLE
          ======================================== */}

          <Box
            sx={{
              p: { xs: 1, sm: 2 },
            }}
          >
            {ledgerError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {ledgerError}
              </Alert>
            )}

            <Box
              sx={{
                width: '100%',
                overflowX: 'auto',
                border: `1px solid ${COLORS.border}`,
                borderRadius: 2,
              }}
            >
              <Table
                size="small"
                sx={{
                  minWidth: 1000,

                  '& .MuiTableCell-root': {
                    px: 1.5,
                    py: 1.5,
                    borderColor: '#EEF0F5',
                    verticalAlign: 'middle',
                  },

                  '& .MuiTableHead-root .MuiTableCell-root': {
                    bgcolor: '#F7F8FC',
                    color: COLORS.secondary,
                    fontWeight: 800,
                    fontSize: 10,
                    whiteSpace: 'nowrap',
                  },

                  '& .MuiTableBody-root .MuiTableRow-root:hover': {
                    bgcolor: '#FAFAFF',
                  },
                }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>PARTNER</TableCell>
                    <TableCell>BOOKING</TableCell>
                    <TableCell>TRANSACTION DETAILS</TableCell>
                    <TableCell>UPDATED BY</TableCell>
                    <TableCell>DATE & TIME</TableCell>
                    <TableCell align="right">AMOUNT</TableCell>
                    <TableCell align="right">
                      WALLET BALANCE
                    </TableCell>
                    <TableCell align="center">INVOICE</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {ledgerLoading ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        align="center"
                        sx={{ py: 6 }}
                      >
                        <CircularProgress size={28} />

                        <Typography
                          fontSize={11}
                          color="text.secondary"
                          mt={1}
                        >
                          Loading ledger entries...
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : hasInvalidDateRange ||
                    !ledgerFromDate ||
                    !ledgerToDate ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        align="center"
                        sx={{ py: 5 }}
                      >
                        <Alert
                          severity="warning"
                          sx={{ display: 'inline-flex' }}
                        >
                          {dateRangeError}
                        </Alert>
                      </TableCell>
                    </TableRow>
                  ) : rows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        align="center"
                        sx={{ py: 6 }}
                      >
                        <Box
                          sx={{
                            width: 48,
                            height: 48,
                            borderRadius: '50%',
                            bgcolor: COLORS.primaryLight,
                            color: COLORS.primary,
                            display: 'grid',
                            placeItems: 'center',
                            mx: 'auto',
                            mb: 1,
                          }}
                        >
                          <ReceiptLongRoundedIcon />
                        </Box>

                        <Typography
                          fontSize={13}
                          fontWeight={750}
                          color={COLORS.text}
                        >
                          No ledger entries found
                        </Typography>

                        <Typography
                          fontSize={10}
                          color={COLORS.secondary}
                          mt={0.5}
                        >
                          Try adjusting the selected filters.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    rows.map((row) => {
                      const amount = Number(row.amount || 0);

                      return (
                        <TableRow key={row.id} hover>

                          <TableCell>
                            <Typography
                              fontSize={11}
                              fontWeight={750}
                              color={COLORS.text}
                            >
                              {row.partner_name || '—'}
                            </Typography>

                            <Typography
                              fontSize={9}
                              color={COLORS.secondary}
                            >
                              ID: {row.partner_id}
                            </Typography>
                          </TableCell>

                          <TableCell>
                            <Typography
                              fontSize={11}
                              fontWeight={650}
                            >
                              {row.booking_code || '—'}
                            </Typography>
                          </TableCell>

                          <TableCell sx={{ minWidth: 210 }}>
                            <Stack
                              spacing={0.6}
                              alignItems="flex-start"
                            >
                              <Chip
                                label={
                                  row.entry_type || '—'
                                }
                                size="small"
                                sx={{
                                  height: 22,
                                  fontSize: 9,
                                  fontWeight: 750,
                                  bgcolor: COLORS.primaryLight,
                                  color: COLORS.primary,
                                }}
                              />

                              <Typography
                                fontSize={10}
                                color={COLORS.secondary}
                              >
                                {row.remarks || '—'}
                              </Typography>
                            </Stack>
                          </TableCell>

                          <TableCell sx={{ minWidth: 130 }}>
                            {row.updated_by_name ? (
                              <Stack
                                spacing={0.5}
                                alignItems="flex-start"
                              >
                                <Typography
                                  fontSize={11}
                                  fontWeight={650}
                                >
                                  {row.updated_by_name}
                                </Typography>

                                <Chip
                                  size="small"
                                  label={
                                    row.updated_by_role ===
                                    'ZONAL_ADMIN'
                                      ? 'Zonal Admin'
                                      : row.updated_by_role || 'Admin'
                                  }
                                  variant="outlined"
                                  color={
                                    row.updated_by_role ===
                                    'ZONAL_ADMIN'
                                      ? 'secondary'
                                      : 'primary'
                                  }
                                  sx={{
                                    height: 20,
                                    fontSize: 9,
                                  }}
                                />
                              </Stack>
                            ) : (
                              <Typography
                                fontSize={10}
                                color={COLORS.secondary}
                              >
                                System
                              </Typography>
                            )}
                          </TableCell>

                          <TableCell sx={{ minWidth: 145 }}>
                            <Typography
                              fontSize={10}
                              whiteSpace="nowrap"
                              color={COLORS.text}
                            >
                              {formatLedgerDateTime(
                                row.created_at
                              )}
                            </Typography>
                          </TableCell>

                          <TableCell align="right">
                            <Typography
                              fontSize={11}
                              fontWeight={750}
                              color={
                                amount >= 0
                                  ? COLORS.success
                                  : COLORS.danger
                              }
                              whiteSpace="nowrap"
                            >
                              {amount >= 0 ? '+' : '-'}
                              {fmtInr(Math.abs(amount))}
                            </Typography>
                          </TableCell>

                          <TableCell align="right">
                            <Typography
                              fontSize={11}
                              fontWeight={650}
                              whiteSpace="nowrap"
                              color={COLORS.text}
                            >
                              {fmtInr(row.balance_after)}
                            </Typography>
                          </TableCell>

                          <TableCell align="center">
                            {row.booking_id ? (
                              <Tooltip title="View Commission / Booking Invoices">
                                <IconButton
                                  size="small"
                                  color="primary"
                                  onClick={() =>
                                    setInvoiceBookingId(
                                      row.booking_id
                                    )
                                  }
                                >
                                  <ReceiptLongRoundedIcon
                                    fontSize="small"
                                  />
                                </IconButton>
                              </Tooltip>
                            ) : (
                              <Typography
                                fontSize={11}
                                color="text.secondary"
                              >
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

            {/* ======================================
                PAGINATION
            ====================================== */}

            <TablePagination
              component="div"
              count={Number(ledgerTotal || 0)}
              page={ledgerPage}
              onPageChange={(_, newPage) =>
                setLedgerPage(newPage)
              }
              rowsPerPage={ledgerLimit}
              onRowsPerPageChange={(event) => {
                setLedgerLimit(
                  Number(event.target.value)
                );

                setLedgerPage(0);
              }}
              rowsPerPageOptions={[5, 10, 25, 50, 100]}
              labelRowsPerPage="Entries per page"
              sx={{
                mt: 1,
                borderTop: `1px solid ${COLORS.border}`,
                color: COLORS.secondary,

                '& .MuiTablePagination-toolbar': {
                  px: { xs: 0, sm: 2 },
                  flexWrap: 'wrap',
                  minHeight: 58,
                },

                '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': {
                  fontSize: 10,
                },
              }}
            />
          </Box>
        </Paper>
      </Stack>

      {/* ==========================================
          INVOICE MODAL
      ========================================== */}

      <InvoiceModal
        open={Boolean(invoiceBookingId)}
        bookingId={invoiceBookingId}
        onClose={() => setInvoiceBookingId(null)}
      />
    </>
  );
}

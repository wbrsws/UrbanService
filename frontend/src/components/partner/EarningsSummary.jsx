
import React, { useMemo, useState } from 'react';

import {
  Paper,
  Typography,
  Stack,
  Box,
  Chip,
  Divider,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TextField,
  Button,
  Pagination,
} from '@mui/material';

import AccountBalanceWalletRoundedIcon from '@mui/icons-material/AccountBalanceWalletRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import AccountBalanceRoundedIcon from '@mui/icons-material/AccountBalanceRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';

const C = {
  // Indigo + Purple theme aligned with the UrbanService partner dashboard.
  orange: '#4338CA',       // Existing primary token, now indigo
  orangeDark: '#3730A3',
  orangeSoft: '#F1EDFF',
  purple: '#8B5CF6',
  purpleSoft: '#F5F3FF',
  cream: '#FAF9FF',
  charcoal: '#17172F',
  muted: '#69677D',
  border: '#E7E3F2',
  green: '#15803D',
  greenSoft: '#ECFDF3',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  navy: '#17172F',
  background: '#F5F3FF',
};

const PAGE_SIZE = 5;
const MAX_RANGE_DAYS = 31;

const formatMoney = (value) => {
  const amount = Number(value);

  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString(
    'en-IN',
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  )}`;
};

const formatEntryType = (value) =>
  String(value || 'TRANSACTION')
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());

const toDateInputValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const parseLocalDate = (value) => {
  if (!value) return null;

  // Date-only values are parsed as local dates to avoid UTC shifts.
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    const [year, month, day] = String(value).split('-').map(Number);
    const date = new Date(year, month - 1, day);

    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const getTransactionDate = (row) =>
  row.transaction_date ||
  row.created_at ||
  row.createdAt ||
  row.entry_date ||
  row.date ||
  row.transaction_at ||
  null;

const startOfDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const differenceInCalendarDays = (from, to) => {
  const first = Date.UTC(
    from.getFullYear(),
    from.getMonth(),
    from.getDate()
  );

  const second = Date.UTC(
    to.getFullYear(),
    to.getMonth(),
    to.getDate()
  );

  return Math.round((second - first) / 86400000);
};

const formatDate = (value) => {
  const date = parseLocalDate(value);

  if (!date) return 'Date unavailable';

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getDefaultDateRange = () => {
  const today = startOfDay(new Date());
  const from = new Date(today);

  from.setDate(from.getDate() - (MAX_RANGE_DAYS - 1));

  return {
    from: toDateInputValue(from),
    to: toDateInputValue(today),
  };
};

// --------------------------------------------------
// TRANSACTION ROW
// --------------------------------------------------

function LedgerEntry({ row }) {
  const amount = Number(row.amount) || 0;
  const positive = amount >= 0;

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 1.5, sm: 1.8 },
        borderRadius: 2.5,
        border: `1px solid ${C.border}`,
        bgcolor: '#FFFFFF',
        transition: 'box-shadow .2s ease, border-color .2s ease',

        '&:hover': {
          borderColor: '#C4B5FD',
          boxShadow: '0 4px 14px rgba(41,37,36,0.06)',
        },
      }}
    >
      <Stack direction="row" spacing={1.2} alignItems="flex-start">
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: 2,
            bgcolor: positive ? C.greenSoft : C.redSoft,
            color: positive ? C.green : C.red,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          {positive ? (
            <ArrowUpwardRoundedIcon fontSize="small" />
          ) : (
            <ArrowDownwardRoundedIcon fontSize="small" />
          )}
        </Box>

        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            sx={{
              fontWeight: 800,
              color: C.charcoal,
              fontSize: 12.5,
              overflowWrap: 'anywhere',
            }}
          >
            {formatEntryType(row.entry_type)}
          </Typography>

          <Typography
            sx={{
              color: C.muted,
              fontSize: 10.5,
              mt: 0.4,
            }}
          >
            {formatDate(getTransactionDate(row))}
          </Typography>

          <Typography
            sx={{
              color: C.muted,
              fontSize: 11,
              mt: 0.6,
              overflowWrap: 'anywhere',
            }}
          >
            {row.remarks || 'Wallet transaction'}
          </Typography>
        </Box>

        <Typography
          sx={{
            fontWeight: 850,
            fontSize: 13,
            color: positive ? C.green : C.red,
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {positive ? '+' : '-'}
          {formatMoney(Math.abs(amount))}
        </Typography>
      </Stack>

      <Divider sx={{ my: 1.3, borderColor: C.border }} />

      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
      >
        <Typography fontSize={10.5} color={C.muted}>
          Balance after transaction
        </Typography>

        <Typography
          fontSize={12}
          fontWeight={850}
          color={C.charcoal}
        >
          {formatMoney(row.balance_after)}
        </Typography>
      </Stack>
    </Paper>
  );
}

// --------------------------------------------------
// EMPTY STATE
// --------------------------------------------------

function EmptyLedger() {
  return (
    <Box
      sx={{
        py: 5,
        px: 2,
        textAlign: 'center',
        bgcolor: C.background,
        borderRadius: 2.5,
        border: `1px dashed ${C.border}`,
      }}
    >
      <ReceiptLongRoundedIcon
        sx={{ fontSize: 38, color: '#A9A4C5' }}
      />

      <Typography
        fontWeight={800}
        fontSize={13}
        color={C.charcoal}
        mt={1}
      >
        No transactions found
      </Typography>

      <Typography
        fontSize={11}
        color={C.muted}
        mt={0.5}
      >
        Try another date range or check back later.
      </Typography>
    </Box>
  );
}

// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

export default function EarningsSummary({
  partner,
  ledger = [],
  payouts = [],
  onRefresh,
}) {
  const [dateRange, setDateRange] = useState(getDefaultDateRange);
  const [page, setPage] = useState(1);

  const walletBalance = Number(partner?.wallet_balance) || 0;
  const commissionRate = Number(partner?.commission_rate) || 0;

  const today = toDateInputValue(startOfDay(new Date()));

  // ------------------------------------------------
  // DATE RANGE VALIDATION
  // Maximum 31 calendar days, including both dates.
  // ------------------------------------------------

  const handleFromDateChange = (value) => {
    if (!value) return;

    let nextTo = dateRange.to || today;

    const fromDate = parseLocalDate(value);
    const toDate = parseLocalDate(nextTo);

    if (!fromDate) return;

    if (toDate && fromDate > toDate) {
      nextTo = value;
    }

    const adjustedTo = parseLocalDate(nextTo);

    if (
      adjustedTo &&
      differenceInCalendarDays(fromDate, adjustedTo) >= MAX_RANGE_DAYS
    ) {
      const maximumTo = new Date(fromDate);
      maximumTo.setDate(maximumTo.getDate() + MAX_RANGE_DAYS - 1);
      nextTo = toDateInputValue(maximumTo);
    }

    if (nextTo > today) nextTo = today;

    setDateRange({
      from: value,
      to: nextTo,
    });

    setPage(1);
  };

  const handleToDateChange = (value) => {
    if (!value) return;

    const toDate = parseLocalDate(value);
    const fromDate = parseLocalDate(dateRange.from);

    if (!toDate || !fromDate) return;

    let nextFrom = dateRange.from;

    if (toDate < fromDate) {
      nextFrom = value;
    }

    const adjustedFrom = parseLocalDate(nextFrom);

    if (
      adjustedFrom &&
      differenceInCalendarDays(adjustedFrom, toDate) >= MAX_RANGE_DAYS
    ) {
      const maximumFrom = new Date(toDate);
      maximumFrom.setDate(maximumFrom.getDate() - (MAX_RANGE_DAYS - 1));
      nextFrom = toDateInputValue(maximumFrom);
    }

    setDateRange({
      from: nextFrom,
      to: value,
    });

    setPage(1);
  };

  const resetDateRange = () => {
    setDateRange(getDefaultDateRange());
    setPage(1);
  };

  // ------------------------------------------------
  // FILTER LEDGER
  // ------------------------------------------------

  const filteredLedger = useMemo(() => {
    const from = parseLocalDate(dateRange.from);
    const to = parseLocalDate(dateRange.to);

    if (!from || !to) return [];

    const fromTime = startOfDay(from).getTime();
    const toTime = new Date(
      to.getFullYear(),
      to.getMonth(),
      to.getDate(),
      23, 59, 59, 999
    ).getTime();

    return [...ledger]
      .filter((row) => {
        const transactionDate = parseLocalDate(
          getTransactionDate(row)
        );

        if (!transactionDate) return false;

        const transactionTime = transactionDate.getTime();

        return (
          transactionTime >= fromTime &&
          transactionTime <= toTime
        );
      })
      .sort((a, b) => {
        const dateA = parseLocalDate(getTransactionDate(a));
        const dateB = parseLocalDate(getTransactionDate(b));

        return (dateB?.getTime() || 0) - (dateA?.getTime() || 0);
      });
  }, [ledger, dateRange]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredLedger.length / PAGE_SIZE)
  );

  const paginatedLedger = filteredLedger.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  const rangeIsValid =
    dateRange.from &&
    dateRange.to &&
    differenceInCalendarDays(
      parseLocalDate(dateRange.from),
      parseLocalDate(dateRange.to)
    ) < MAX_RANGE_DAYS &&
    dateRange.from <= dateRange.to;

  return (
    <Stack spacing={2.2} sx={{ width: '100%', minWidth: 0 }}>

      {/* ==========================================
          WALLET OVERVIEW
      ========================================== */}

      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.2, sm: 2.8 },
          borderRadius: 3.5,
          overflow: 'hidden',
          position: 'relative',
          bgcolor: '#26206F',
          color: '#FFFFFF',
          boxShadow: '0 8px 25px rgba(38,32,111,0.20)',

          '&::after': {
            content: '""',
            position: 'absolute',
            width: 190,
            height: 190,
            borderRadius: '50%',
            bgcolor: 'rgba(139,92,246,0.20)',
            right: -65,
            top: -85,
            pointerEvents: 'none',
          },
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{ position: 'relative', zIndex: 1 }}
        >
          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: 2.2,
              bgcolor: 'rgba(255,255,255,0.12)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <AccountBalanceWalletRoundedIcon />
          </Box>

          <Box>
            <Typography
              fontSize={12}
              color="#E7E5E4"
              fontWeight={700}
            >
              Partner account balance
            </Typography>

            <Typography fontSize={10} color="#A8A29E">
              (Summary)
            </Typography>
          </Box>
        </Stack>

        <Typography
          sx={{
            fontSize: { xs: 29, sm: 36 },
            fontWeight: 900,
            mt: 2.5,
            color: '#FFFFFF',
            letterSpacing: -0.8,
            position: 'relative',
            zIndex: 1,
            overflowWrap: 'anywhere',
          }}
        >
          {formatMoney(walletBalance)}
        </Typography>

        <Divider
          sx={{
            my: 2,
            borderColor: 'rgba(255,255,255,0.14)',
            position: 'relative',
            zIndex: 1,
          }}
        />

        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={1}
          sx={{ position: 'relative', zIndex: 1 }}
        >
          <Box>
            <Typography fontSize={10} color="#A8A29E">
              Platform commission {commissionRate}% plus Tax
            </Typography>

            {/*<Typography
              fontSize={16}
              fontWeight={850}
              color="#FDBA74"
            >
              {commissionRate}%
            </Typography>*/}
          </Box>

          {/*<Chip
            icon={<TrendingUpRoundedIcon />}
            label="Wallet overview"
            size="small"
            sx={{
              bgcolor: 'rgba(139,92,246,0.22)',
              color: '#C4B5FD',
              fontWeight: 800,
              '& .MuiChip-icon': { color: '#C4B5FD' },
            }}
          />*/}
        </Stack>
      </Paper>

      {/* ==========================================
          LEDGER
      ========================================== */}

      <Paper
        elevation={0}
        sx={{
          p: { xs: 1.7, sm: 2.5 },
          borderRadius: 3.5,
          border: `1px solid ${C.border}`,
          bgcolor: '#FFFFFF',
          minWidth: 0,
        }}
      >
        {/* LEDGER HEADER */}

        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={1}
          sx={{ mb: 2 }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                bgcolor: C.orangeSoft,
                color: C.orange,
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <ReceiptLongRoundedIcon />
            </Box>

            <Box>
              <Typography
                fontSize={15}
                fontWeight={850}
                color={C.charcoal}
              >
                Wallet Ledger
              </Typography>

              <Typography fontSize={10.5} color={C.muted}>
                Transaction history and balances
              </Typography>
            </Box>
          </Stack>

          <Chip
            size="small"
            label={`${filteredLedger.length} Entries`}
            sx={{
              bgcolor: C.orangeSoft,
              color: C.orangeDark,
              fontWeight: 800,
              fontSize: 10,
            }}
          />
        </Stack>

        {/* DATE FILTER */}

        <Box
          sx={{
            p: { xs: 1.4, sm: 1.8 },
            mb: 2,
            borderRadius: 2.5,
            bgcolor: '#FAF9FF',
            border: `1px solid ${C.border}`,
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            spacing={0.8}
            sx={{ mb: 1.5 }}
          >
            <CalendarMonthRoundedIcon
              sx={{ color: C.orange, fontSize: 18 }}
            />

            <Typography
              fontSize={11.5}
              fontWeight={800}
              color={C.charcoal}
            >
              Filter transactions by date
            </Typography>

            <Box sx={{ flex: 1 }} />

            <Chip
              size="small"
              label="Max 31 days"
              sx={{
                height: 23,
                bgcolor: '#F1EDFF',
                color: C.orangeDark,
                fontSize: 9.5,
                fontWeight: 800,
              }}
            />
          </Stack>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr) minmax(0, 1fr)',
                sm: 'minmax(0, 1fr) minmax(0, 1fr) auto',
              },
              gap: 1,
              alignItems: 'center',
            }}
          >
            <TextField
              fullWidth
              size="small"
              type="date"
              label="From date"
              value={dateRange.from}
              onChange={(e) => handleFromDateChange(e.target.value)}
              InputLabelProps={{ shrink: true }}
              inputProps={{
                max: dateRange.to || today,
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  bgcolor: '#FFFFFF',
                  borderRadius: 2,
                  fontSize: 11,
                },
                '& .MuiInputLabel-root': {
                  fontSize: 11,
                },
              }}
            />

            <TextField
              fullWidth
              size="small"
              type="date"
              label="To date"
              value={dateRange.to}
              onChange={(e) => handleToDateChange(e.target.value)}
              InputLabelProps={{ shrink: true }}
              inputProps={{
                min: dateRange.from,
                max: today,
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  bgcolor: '#FFFFFF',
                  borderRadius: 2,
                  fontSize: 11,
                },
                '& .MuiInputLabel-root': {
                  fontSize: 11,
                },
              }}
            />

            <Button
              fullWidth
              variant="outlined"
              size="small"
              startIcon={<RestartAltRoundedIcon />}
              onClick={resetDateRange}
              sx={{
                gridColumn: { xs: '1 / -1', sm: 'auto' },
                minHeight: 40,
                borderRadius: 2,
                color: C.orangeDark,
                borderColor: '#C7C1E8',
                '&:hover': { borderColor: C.orange, bgcolor: C.orangeSoft },
                fontSize: 11,
                fontWeight: 800,
                textTransform: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              Reset dates
            </Button>
          </Box>

          <Typography
            sx={{
              mt: 1.2,
              fontSize: 10,
              color: C.muted,
            }}
          >
            Showing transactions between {formatDate(dateRange.from)} and{' '}
            {formatDate(dateRange.to)}. Maximum range: 31 calendar days.
          </Typography>

          {!rangeIsValid && (
            <Typography
              sx={{
                mt: 0.8,
                color: C.red,
                fontSize: 10.5,
                fontWeight: 700,
              }}
            >
              Please select a valid date range of no more than 31 days.
            </Typography>
          )}
        </Box>

        {/* LEDGER CONTENT */}

        {!rangeIsValid || filteredLedger.length === 0 ? (
          <EmptyLedger />
        ) : (
          <>
            {/* MOBILE LEDGER */}

            <Box sx={{ display: { xs: 'block', md: 'none' } }}>
              <Stack spacing={1.2}>
                {paginatedLedger.map((row) => (
                  <LedgerEntry key={row.id} row={row} />
                ))}
              </Stack>
            </Box>

            {/* DESKTOP LEDGER */}

            <Box
              sx={{
                display: { xs: 'none', md: 'block' },
                width: '100%',
                overflowX: 'auto',
              }}
            >
              <Table
                size="small"
                sx={{
                  minWidth: 550,
                  '& .MuiTableCell-root': {
                    borderColor: C.border,
                    py: 1.6,
                  },
                }}
              >
                <TableHead>
                  <TableRow sx={{ bgcolor: '#FAF9FF' }}>
                    <TableCell>
                      <Typography fontSize={10.5} fontWeight={850}>
                        DATE
                      </Typography>
                    </TableCell>

                    <TableCell>
                      <Typography fontSize={10.5} fontWeight={850}>
                        TRANSACTION DETAILS
                      </Typography>
                    </TableCell>

                    <TableCell align="right">
                      <Typography fontSize={10.5} fontWeight={850}>
                        AMOUNT
                      </Typography>
                    </TableCell>

                    <TableCell align="right">
                      <Typography fontSize={10.5} fontWeight={850}>
                        BALANCE
                      </Typography>
                    </TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {paginatedLedger.map((row) => {
                    const amount = Number(row.amount) || 0;
                    const positive = amount >= 0;

                    return (
                      <TableRow
                        key={row.id}
                        hover
                        sx={{
                          '&:last-child td': { borderBottom: 0 },
                        }}
                      >
                        <TableCell>
                          <Typography
                            fontSize={11}
                            fontWeight={700}
                            color={C.charcoal}
                            whiteSpace="nowrap"
                          >
                            {formatDate(getTransactionDate(row))}
                          </Typography>
                        </TableCell>

                        <TableCell>
                          <Typography
                            fontSize={12}
                            fontWeight={800}
                            color={C.charcoal}
                          >
                            {formatEntryType(row.entry_type)}
                          </Typography>

                          <Typography
                            fontSize={10}
                            color={C.muted}
                            sx={{ overflowWrap: 'anywhere' }}
                          >
                            {row.remarks || 'Wallet transaction'}
                          </Typography>
                        </TableCell>

                        <TableCell align="right">
                          <Typography
                            fontSize={12}
                            fontWeight={850}
                            color={positive ? C.green : C.red}
                            whiteSpace="nowrap"
                          >
                            {positive ? '+' : '-'}
                            {formatMoney(Math.abs(amount))}
                          </Typography>
                        </TableCell>

                        <TableCell align="right">
                          <Typography
                            fontSize={12}
                            fontWeight={800}
                            color={C.charcoal}
                            whiteSpace="nowrap"
                          >
                            {formatMoney(row.balance_after)}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Box>

            {/* PAGINATION */}

            {totalPages > 1 && (
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                alignItems="center"
                justifyContent="space-between"
                spacing={1.2}
                sx={{
                  mt: 2,
                  pt: 1.8,
                  borderTop: `1px solid ${C.border}`,
                }}
              >
                <Typography
                  fontSize={10.5}
                  color={C.muted}
                  textAlign={{ xs: 'center', sm: 'left' }}
                >
                  Showing {(page - 1) * PAGE_SIZE + 1} to{' '}
                  {Math.min(page * PAGE_SIZE, filteredLedger.length)} of{' '}
                  {filteredLedger.length} transactions
                </Typography>

                <Pagination
                  count={totalPages}
                  page={page}
                  onChange={(_, value) => setPage(value)}
                  size="small"
                  color="primary"
                  shape="rounded"
                  siblingCount={0}
                  boundaryCount={1}
                />
              </Stack>
            )}
          </>
        )}
      </Paper>
    </Stack>
  );
}

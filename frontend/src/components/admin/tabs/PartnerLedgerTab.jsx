import React, { useState } from 'react';
import {
  Box, Button, Chip, IconButton, MenuItem, Paper, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TablePagination, TextField, Tooltip, Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import InvoiceModal from '../../InvoiceModal';

export default function PartnerLedgerTab({
  overview,
  partners,
  filteredLedger,
  ledgerPartnerFilter,
  setLedgerPartnerFilter,
  settlementPartnerId,
  setSettlementPartnerId,
  setSettlementTarget,
  handleExportLedgerCsv,
}) {
  const [invoiceBookingId, setInvoiceBookingId] = useState(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const paginatedLedger = filteredLedger.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage
  );

  return (
    <>
      <Stack spacing={3}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Platform Commission Earned
            </Typography>
            <Typography variant="h6" fontWeight={700} color="success.main">
              ₹{Number(overview.commissionSummary?.total_platform_fee || 0).toFixed(2)}
            </Typography>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Partner Net Earnings (Completed)
            </Typography>
            <Typography variant="h6" fontWeight={700} color="primary.main">
              ₹{Number(overview.commissionSummary?.total_partner_earning || 0).toFixed(2)}
            </Typography>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Gross Completed Volume
            </Typography>
            <Typography variant="h6" fontWeight={700}>
              ₹{Number(overview.commissionSummary?.total_gross || 0).toFixed(2)}
            </Typography>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Active Partner Wallets Sum
            </Typography>
            <Typography variant="h6" fontWeight={700}>
              ₹
              {partners
                .reduce((sum, p) => sum + Number(p.wallet_balance || 0), 0)
                .toFixed(2)}
            </Typography>
          </Paper>
        </Stack>

        <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
          <Stack spacing={1.75} mb={2.5}>
            {/* Ledger heading and primary settlement action */}
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'stretch', sm: 'center' }}
              spacing={1.5}
            >
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  Partner Ledger Entries
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Review partner transactions, open commission invoices, and record cash fee collections.
                </Typography>
              </Box>

              <Button
                variant="contained"
                color="success"
                disabled={!settlementPartnerId}
                onClick={() => {
                  const selectedPartner = partners.find(
                    (p) => String(p.id) === settlementPartnerId
                  );
                  if (selectedPartner) setSettlementTarget(selectedPartner);
                }}
                sx={{
                  whiteSpace: 'nowrap',
                  minHeight: 42,
                  alignSelf: { xs: 'stretch', sm: 'auto' },
                  px: 2.25,
                }}
              >
                Record Cash Fee
              </Button>
            </Stack>

            {/* Filters and partner selection */}
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              alignItems={{ xs: 'stretch', sm: 'center' }}
            >
              <TextField
                select
                size="small"
                label="Filter by Partner"
                value={ledgerPartnerFilter}
                onChange={(e) => setLedgerPartnerFilter(e.target.value)}
                fullWidth
                sx={{ maxWidth: { sm: 250 } }}
              >
                <MenuItem value="ALL">All Partners</MenuItem>
                {partners.map((p) => (
                  <MenuItem key={p.id} value={String(p.id)}>
                    {p.full_name}
                  </MenuItem>
                ))}
              </TextField>

              <Button
                variant="outlined"
                startIcon={<DownloadIcon />}
                onClick={handleExportLedgerCsv}
                disabled={filteredLedger.length === 0}
                sx={{ whiteSpace: 'nowrap', minHeight: 40 }}
              >
                Export CSV ({filteredLedger.length})
              </Button>

              <TextField
                select
                size="small"
                label="Partner with outstanding dues"
                value={settlementPartnerId}
                onChange={(e) => setSettlementPartnerId(e.target.value)}
                fullWidth
                sx={{ maxWidth: { sm: 300 } }}
              >
                <MenuItem value="">
                  {partners.some((p) => Number(p.wallet_balance) < 0)
                    ? 'Select partner'
                    : 'No outstanding dues'}
                </MenuItem>
                {partners
                  .filter((p) => Number(p.wallet_balance) < 0)
                  .map((p) => (
                    <MenuItem key={p.id} value={String(p.id)}>
                      {p.full_name} · ₹
                      {Math.abs(Number(p.wallet_balance)).toFixed(2)} due
                    </MenuItem>
                  ))}
              </TextField>
            </Stack>
          </Stack>

          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Partner</TableCell>
                <TableCell>Booking</TableCell>
                <TableCell>Type & Remarks</TableCell>
                <TableCell>Updated By</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell align="right">Wallet Balance After</TableCell>
                <TableCell align="center">Invoice</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredLedger.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    No ledger entries found
                  </TableCell>
                </TableRow>
              ) : (
                filteredLedger.map((row) => {
                  const amt = Number(row.amount);
                  return (
                    <TableRow key={row.id}>
                      <TableCell>
                        <strong>{row.partner_name}</strong>
                      </TableCell>
                      <TableCell>{row.booking_code || '—'}</TableCell>
                      <TableCell>
                        <Chip label={row.entry_type} size="small" sx={{ mr: 1 }} />
                        <Typography variant="caption" color="text.secondary">
                          {row.remarks}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {row.updated_by_name ? (
                          <Stack spacing={0.25}>
                            <Typography variant="body2" fontWeight={600}>
                              {row.updated_by_name}
                            </Typography>
                            <Chip
                              size="small"
                              label={
                                row.updated_by_role === 'ZONAL_ADMIN'
                                  ? 'Zonal Admin'
                                  : 'Super Admin'
                              }
                              color={
                                row.updated_by_role === 'ZONAL_ADMIN'
                                  ? 'secondary'
                                  : 'primary'
                              }
                              variant="outlined"
                              sx={{ width: 'fit-content', height: 20, fontSize: '0.7rem' }}
                            />
                          </Stack>
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            System
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="right">
                        <Typography
                          variant="body2"
                          fontWeight={600}
                          color={amt >= 0 ? 'success.main' : 'error.main'}
                        >
                          {amt >= 0 ? `+₹${amt.toFixed(2)}` : `-₹${Math.abs(amt).toFixed(2)}`}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        ₹{Number(row.balance_after).toFixed(2)}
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
          <TablePagination
            component="div"
            count={filteredLedger.length}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPage(0);
            }}
            rowsPerPageOptions={[5, 10, 25, 50]}
            labelRowsPerPage="Entries per page"
            sx={{
              borderTop: '1px solid',
              borderColor: 'divider',
              mt: 1,
              '.MuiTablePagination-toolbar': {
                px: { xs: 0, sm: 2 },
                flexWrap: 'wrap',
                minHeight: 56,
              },
            }}
          />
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
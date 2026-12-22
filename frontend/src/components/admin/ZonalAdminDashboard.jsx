import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import PartnersKycTab from './tabs/PartnersKycTab';
import PartnerLedgerTab from './tabs/PartnerLedgerTab';
import BookingsTrackingTab from './tabs/BookingsTrackingTab';
import CashSettlementModal from './CashSettlementModal';
import axiosClient from '../../api/axiosClient';

export default function ZonalAdminDashboard({ currentUser }) {
  const [activeTab, setActiveTab] = useState(0);
  const [overview, setOverview] = useState({
    zones: [],
    partners: [],
    ledger: [],
    commissionSummary: null,
  });
  const [selectedZoneId, setSelectedZoneId] = useState('ALL');
  const [ledgerPartnerFilter, setLedgerPartnerFilter] = useState('ALL');
  const [settlementPartnerId, setSettlementPartnerId] = useState('');
  const [settlementTarget, setSettlementTarget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadZoneOverview = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    }
    setError('');
    try {
      const { data } = await axiosClient.get('/admin/overview');
      const fetchedZones = data?.zones || [];
      setOverview({
        zones: fetchedZones,
        partners: data?.partners || [],
        ledger: data?.ledger || [],
        commissionSummary: data?.commissionSummary || null,
      });

      // Keep selectedZoneId synchronized when only 1 zone is allotted
      if (fetchedZones.length === 1) {
        setSelectedZoneId(String(fetchedZones[0].id));
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load zonal dashboard data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadZoneOverview(false);
  }, [loadZoneOverview]);

  const handlePartnerUpdate = async (partnerId, payload) => {
    setError('');
    setNotice('');
    try {
      await axiosClient.patch(`/admin/partners/${partnerId}`, payload);
      setNotice('Zone partner updated.');
      await loadZoneOverview(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update partner.');
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" py={8}>
        <CircularProgress />
      </Box>
    );
  }

  const { zones = [], partners = [], ledger = [], commissionSummary } = overview;
  const isSingleZone = zones.length === 1;
  const effectiveZoneId = isSingleZone ? String(zones[0].id) : selectedZoneId;
  const singleZone = isSingleZone ? zones[0] : null;

  const scopedPartners =
    effectiveZoneId === 'ALL'
      ? partners
      : partners.filter((p) =>
          Array.isArray(p.zone_ids) ? p.zone_ids.includes(Number(effectiveZoneId)) : false
        );

  const scopedPartnerIds = new Set(scopedPartners.map((p) => String(p.id)));

  const zoneScopedLedger = ledger.filter((row) => {
    const inSelectedZone =
      effectiveZoneId === 'ALL' || scopedPartnerIds.has(String(row.partner_id));
    const matchesPartner =
      ledgerPartnerFilter === 'ALL' || String(row.partner_id) === ledgerPartnerFilter;
    return inSelectedZone && matchesPartner;
  });

  const negativeWalletCount = scopedPartners.filter(
    (p) => Number(p.wallet_balance || 0) < 0
  ).length;

  const totalPartnerWalletBalance = scopedPartners.reduce(
    (sum, p) => sum + Number(p.wallet_balance || 0),
    0
  );

  const handleExportZoneLedgerCsv = () => {
    if (zoneScopedLedger.length === 0) return;

    const escapeCell = (val) => {
      const str = val === null || val === undefined ? '' : String(val);
      const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
      return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };

    const headers = [
      'Ledger ID',
      'Date',
      'Partner ID',
      'Partner Name',
      'Booking Code',
      'Entry Type',
      'Amount (INR)',
      'Balance After (INR)',
      'Remarks',
    ];

    const rows = zoneScopedLedger.map((row) => [
      row.id,
      row.created_at ? new Date(row.created_at).toISOString() : '',
      row.partner_id,
      row.partner_name,
      row.booking_code || '',
      row.entry_type,
      Number(row.amount || 0).toFixed(2),
      Number(row.balance_after || 0).toFixed(2),
      row.remarks || '',
    ]);

    const csv =
      '\uFEFF' +
      [headers, ...rows].map((line) => line.map(escapeCell).join(',')).join('\r\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `zonal-ledger-${effectiveZoneId}-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ md: 'center' }}
        spacing={2}
        mb={2}
      >
        <Box>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography variant="h4" fontWeight={700}>
              Zonal Operations Console
            </Typography>
            <Chip label="ZONAL ADMIN" color="secondary" size="small" />
            {singleZone && (
              <Chip
                label={`Zone: ${singleZone.zone_name}`}
                color="primary"
                variant="outlined"
                size="small"
              />
            )}
          </Stack>
          <Typography variant="body2" color="text.secondary" mt={0.5}>
            {currentUser?.full_name ? `Signed in as ${currentUser.full_name} • ` : ''}
            {singleZone
              ? `Scoped strictly to ${singleZone.zone_name}.`
              : 'Track zone bookings, live partner locations, partner KYC, and current partner wallets.'}
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.5} alignItems="center">
          {zones.length > 1 && (
            <TextField
              select
              size="small"
              label="Filter Allotted Zone"
              value={selectedZoneId}
              onChange={(e) => {
                setSelectedZoneId(e.target.value);
                setLedgerPartnerFilter('ALL');
              }}
              sx={{ minWidth: 210 }}
            >
              <MenuItem value="ALL">All Allotted Zones ({zones.length})</MenuItem>
              {zones.map((z) => (
                <MenuItem key={z.id} value={String(z.id)}>
                  {z.zone_name}
                </MenuItem>
              ))}
            </TextField>
          )}

          <Button
            variant="outlined"
            size="small"
            startIcon={<RefreshIcon />}
            onClick={() => loadZoneOverview(true)}
            disabled={refreshing}
          >
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
        </Stack>
      </Stack>

      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap mb={3}>
        <Typography variant="caption" color="text.secondary" fontWeight={600} sx={{ py: 0.5 }}>
          {isSingleZone ? 'Allotted Zone:' : 'Allotted Zones:'}
        </Typography>
        {zones.length > 0 ? (
          zones.map((z) => (
            <Chip
              key={z.id}
              label={`${z.zone_name}${z.is_active === false ? ' (Inactive)' : ''}`}
              size="small"
              variant="outlined"
            />
          ))
        ) : (
          <Typography variant="caption" color="warning.main" sx={{ py: 0.5 }}>
            No zones allotted yet. Contact Super Admin.
          </Typography>
        )}
      </Stack>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}

      {/* Zone KPI Summary Strip */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mb={3}>
        <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
          <Typography variant="caption" color="text.secondary">
            Zone Partners
          </Typography>
          <Typography variant="h6" fontWeight={700}>
            {scopedPartners.length}
          </Typography>
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
          <Typography variant="caption" color="text.secondary">
            Combined Zone Wallets
          </Typography>
          <Typography variant="h6" fontWeight={700}>
            ₹{totalPartnerWalletBalance.toFixed(2)}
          </Typography>
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
          <Typography variant="caption" color="text.secondary">
            Negative Wallet / COD Dues
          </Typography>
          <Typography
            variant="h6"
            fontWeight={700}
            color={negativeWalletCount > 0 ? 'error.main' : 'text.primary'}
          >
            {negativeWalletCount}
          </Typography>
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, flex: 1, borderRadius: 2 }}>
          <Typography variant="caption" color="text.secondary">
            Completed Zone Jobs
          </Typography>
          <Typography variant="h6" fontWeight={700}>
            {commissionSummary?.completed_jobs ?? 0}
          </Typography>
        </Paper>
      </Stack>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
        >
          <Tab label="Bookings & Tracking" />
          <Tab label={`Partners & Wallets (${scopedPartners.length})`} />
          <Tab label={`Zone Ledger (${zoneScopedLedger.length})`} />
        </Tabs>
      </Box>

      {activeTab === 0 && (
        <BookingsTrackingTab
          selectedZoneId={effectiveZoneId}
          zones={zones}
        />
      )}

      {activeTab === 1 && (
        <PartnersKycTab
          partners={scopedPartners}
          zones={zones}
          skillCategories={CATEGORIES}
          handlePartnerUpdate={handlePartnerUpdate}
        />
      )}

      {activeTab === 2 && (
        <PartnerLedgerTab
          overview={{ ...overview, commissionSummary }}
          partners={scopedPartners}
          filteredLedger={zoneScopedLedger}
          ledgerPartnerFilter={ledgerPartnerFilter}
          setLedgerPartnerFilter={setLedgerPartnerFilter}
          settlementPartnerId={settlementPartnerId}
          setSettlementPartnerId={setSettlementPartnerId}
          setSettlementTarget={setSettlementTarget}
          handleExportLedgerCsv={handleExportZoneLedgerCsv}
        />
      )}

      <CashSettlementModal
        open={Boolean(settlementTarget)}
        partner={settlementTarget}
        onClose={() => setSettlementTarget(null)}
        onSettled={async () => {
          setSettlementTarget(null);
          setSettlementPartnerId('');
          setNotice('Cash settlement recorded.');
          await loadZoneOverview(false);
        }}
      />
    </Container>
  );
}
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import PartnerProfilesTab from './tabs/PartnerProfilesTab';
import PartnerLedgerTab from './tabs/PartnerLedgerTab';
import BookingsTrackingTab from './tabs/BookingsTrackingTab';
import CashSettlementModal from './CashSettlementModal';
import axiosClient from '../../api/axiosClient';

const CATEGORIES = [
  'Appliance Servicing',
  'Electrical',
  'Carpentry',
  'Home Cleaning',
  'Plumbing',
  'Beauty & Skincare',
  'Hair & Makeup',
];

const EMPTY_LEDGER_SUMMARY = {
  total_transactions: 0,
  total_credits: '0.00',
  total_debits: '0.00',
  net_movement: '0.00',
};

export default function ZonalAdminDashboard({ currentUser }) {
  // --------------------------------------------------
  // MAIN DASHBOARD STATE
  // --------------------------------------------------
  const [activeTab, setActiveTab] = useState(0);

const [overview, setOverview] = useState({
  zones: [],
  partners: [],
  ledger: [],
  servicePreferences: [],
  commissionSummary: null,
});

  const [selectedZoneId, setSelectedZoneId] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // --------------------------------------------------
  // LEDGER FILTERS, PAGINATION AND SUMMARY
  // --------------------------------------------------
  const [ledgerPartnerFilter, setLedgerPartnerFilter] = useState('ALL');
  const [ledgerEntryType, setLedgerEntryType] = useState('');
  const [ledgerFromDate, setLedgerFromDate] = useState('');
  const [ledgerToDate, setLedgerToDate] = useState('');

  const [ledgerRows, setLedgerRows] = useState([]);
  const [ledgerTotal, setLedgerTotal] = useState(0);
  const [ledgerPage, setLedgerPage] = useState(0);
  const [ledgerLimit, setLedgerLimit] = useState(10);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerError, setLedgerError] = useState('');
  const [ledgerSummary, setLedgerSummary] = useState(EMPTY_LEDGER_SUMMARY);

  // --------------------------------------------------
  // CASH SETTLEMENT
  // --------------------------------------------------
  const [settlementPartnerId, setSettlementPartnerId] = useState('');
  const [settlementTarget, setSettlementTarget] = useState(null);

  // --------------------------------------------------
  // LOAD ZONAL OVERVIEW
  // --------------------------------------------------
  const loadZoneOverview = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    }

    setError('');

    try {
      const { data } = await axiosClient.get('/admin/overview');

      setOverview({
              zones: Array.isArray(data?.zones) ? data.zones : [],
              partners: Array.isArray(data?.partners) ? data.partners : [],
              ledger: Array.isArray(data?.ledger) ? data.ledger : [],
              servicePreferences: Array.isArray(data?.servicePreferences)
                ? data.servicePreferences
                : [],
              commissionSummary: data?.commissionSummary || null,
            });
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Failed to load zonal dashboard data.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadZoneOverview(false);
  }, [loadZoneOverview]);

  // --------------------------------------------------
  // DERIVED ZONE AND PARTNER DATA
  // Keep these calculations before the loading return.
  // --------------------------------------------------
  const zones = overview.zones || [];
  const partners = overview.partners || [];
  const commissionSummary = overview.commissionSummary;

  const isSingleZone = zones.length === 1;

  const effectiveZoneId = isSingleZone
    ? String(zones[0].id)
    : selectedZoneId;

  const singleZone = isSingleZone ? zones[0] : null;

  const scopedPartners = useMemo(() => {
    if (effectiveZoneId === 'ALL') {
      return partners;
    }

    return partners.filter((partner) => {
      const partnerZoneIds = Array.isArray(partner.zone_ids)
        ? partner.zone_ids.map(String)
        : [];

      return partnerZoneIds.includes(String(effectiveZoneId));
    });
  }, [partners, effectiveZoneId]);

  // If the allotted zones change and the selected zone is no longer
  // available, safely return to All Allotted Zones.
  useEffect(() => {
    if (
      !isSingleZone &&
      selectedZoneId !== 'ALL' &&
      !zones.some((zone) => String(zone.id) === String(selectedZoneId))
    ) {
      setSelectedZoneId('ALL');
      setLedgerPartnerFilter('ALL');
      setSettlementPartnerId('');
      setLedgerPage(0);
    }
  }, [zones, isSingleZone, selectedZoneId]);

  // Keep the selected settlement partner within the currently scoped
  // partner list.
  const selectedSettlementPartner = useMemo(
    () =>
      scopedPartners.find(
        (partner) => String(partner.id) === String(settlementPartnerId)
      ) || null,
    [scopedPartners, settlementPartnerId]
  );

  // --------------------------------------------------
  // LOAD COMPLETE HISTORICAL LEDGER THROUGH THE API
  // --------------------------------------------------
  const loadHistoricalLedger = useCallback(async () => {
    setLedgerLoading(true);
    setLedgerError('');

    try {
      const params = {
        page: ledgerPage + 1,
        limit: ledgerLimit,
      };

      if (effectiveZoneId !== 'ALL') {
        params.zone_id = effectiveZoneId;
      }

      if (ledgerPartnerFilter !== 'ALL') {
        params.partner_id = ledgerPartnerFilter;
      }

      if (ledgerEntryType) {
        params.entry_type = ledgerEntryType;
      }

      if (ledgerFromDate) {
        params.from = ledgerFromDate;
      }

      if (ledgerToDate) {
        params.to = ledgerToDate;
      }

      const { data } = await axiosClient.get('/admin/ledger', {
        params,
      });

      setLedgerRows(Array.isArray(data?.ledger) ? data.ledger : []);
      setLedgerTotal(Number(data?.pagination?.total || 0));

      setLedgerSummary({
        total_transactions: Number(
          data?.summary?.total_transactions || 0
        ),
        total_credits: String(
          data?.summary?.total_credits ?? '0.00'
        ),
        total_debits: String(
          data?.summary?.total_debits ?? '0.00'
        ),
        net_movement: String(
          data?.summary?.net_movement ?? '0.00'
        ),
      });
    } catch (err) {
      setLedgerError(
        err.response?.data?.error ||
          'Failed to load historical zone ledger.'
      );

      setLedgerRows([]);
      setLedgerTotal(0);
      setLedgerSummary(EMPTY_LEDGER_SUMMARY);
    } finally {
      setLedgerLoading(false);
    }
  }, [
    effectiveZoneId,
    ledgerPage,
    ledgerLimit,
    ledgerPartnerFilter,
    ledgerEntryType,
    ledgerFromDate,
    ledgerToDate,
  ]);

  // Fetch ledger whenever the ledger tab is active and a filter,
  // page, page size or selected zone changes.
  useEffect(() => {
    if (activeTab === 3) {
      loadHistoricalLedger();
    }
  }, [activeTab, loadHistoricalLedger]);

  // --------------------------------------------------
  // PARTNER UPDATE
  // --------------------------------------------------
  const handlePartnerUpdate = async (partnerId, payload) => {
    setError('');
    setNotice('');

    try {
      await axiosClient.patch(`/admin/partners/${partnerId}`, payload);
      setNotice('Zone partner updated.');
      await loadZoneOverview(false);

      if (activeTab === 3) {
        await loadHistoricalLedger();
      }
    } catch (err) {
      setError(
        err.response?.data?.error || 'Failed to update partner.'
      );
      throw err;
    }
  };

  // --------------------------------------------------
  // ZONE CHANGE
  // --------------------------------------------------
  const handleZoneChange = (event) => {
    setSelectedZoneId(event.target.value);
    setLedgerPartnerFilter('ALL');
    setLedgerPage(0);
    setSettlementPartnerId('');
  };

  // --------------------------------------------------
  // MANUAL REFRESH
  // --------------------------------------------------
  const handleDashboardRefresh = async () => {
    await loadZoneOverview(true);

    if (activeTab === 3) {
      await loadHistoricalLedger();
    }
  };

  // --------------------------------------------------
  // CASH SETTLEMENT COMPLETION
  // --------------------------------------------------
  const handleSettlementComplete = async () => {
    setSettlementTarget(null);
    setSettlementPartnerId('');
    setNotice('Cash settlement recorded.');

    await loadZoneOverview(false);

    // Refresh ledger using the current selected zone and filters.
    if (activeTab === 3) {
      await loadHistoricalLedger();
    }
  };

  // --------------------------------------------------
  // KPI VALUES
  // --------------------------------------------------
  const negativeWalletCount = scopedPartners.filter(
    (partner) => Number(partner.wallet_balance || 0) < 0
  ).length;

  const totalPartnerWalletBalance = scopedPartners.reduce(
    (sum, partner) =>
      sum + Number(partner.wallet_balance || 0),
    0
  );

  // --------------------------------------------------
  // LOADING STATE
  // All hooks are declared above this conditional return.
  // --------------------------------------------------
  if (loading) {
    return (
      <Box
        sx={{
          minHeight: 280,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, sm: 3, md: 4 } }}>
      {/* --------------------------------------------------
          DASHBOARD HEADER
      -------------------------------------------------- */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'stretch', md: 'center' }}
        spacing={2}
        mb={2.5}
      >
        <Box>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
          >
            <Typography
              variant="h4"
              fontWeight={750}
              sx={{
                color: '#172033',
                letterSpacing: '-0.025em',
                fontSize: { xs: '1.65rem', sm: '2rem' },
              }}
            >
              Zonal Operations Console
            </Typography>

            <Chip
              label="ZONAL ADMIN"
              color="secondary"
              size="small"
              sx={{ fontWeight: 700 }}
            />

            {singleZone && (
              <Chip
                label={`Zone: ${singleZone.zone_name}`}
                color="primary"
                variant="outlined"
                size="small"
              />
            )}
          </Stack>

          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mt: 0.75 }}
          >
            {currentUser?.full_name
              ? `Signed in as ${currentUser.full_name}. `
              : ''}
            {singleZone
              ? `Managing operations within ${singleZone.zone_name}.`
              : 'Monitor allotted zones, partner KYC, wallet balances and ledger transactions.'}
          </Typography>
        </Box>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.25}
          alignItems={{ xs: 'stretch', sm: 'center' }}
        >
          {zones.length > 1 && (
            <TextField
              select
              size="small"
              label="Allotted Zone"
              value={selectedZoneId}
              onChange={handleZoneChange}
              sx={{ minWidth: { sm: 220 } }}
            >
              <MenuItem value="ALL">
                All Allotted Zones ({zones.length})
              </MenuItem>

              {zones.map((zone) => (
                <MenuItem key={zone.id} value={String(zone.id)}>
                  {zone.zone_name}
                </MenuItem>
              ))}
            </TextField>
          )}

          <Button
            variant="outlined"
            size="small"
            startIcon={
              refreshing ? (
                <CircularProgress size={15} />
              ) : (
                <RefreshIcon />
              )
            }
            onClick={handleDashboardRefresh}
            disabled={refreshing || ledgerLoading}
            sx={{
              minHeight: 40,
              px: 2,
              borderRadius: 2,
              textTransform: 'none',
              fontWeight: 650,
            }}
          >
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
        </Stack>
      </Stack>

      {/* --------------------------------------------------
          ALLOTTED ZONE CHIPS
      -------------------------------------------------- */}
      <Stack
        direction="row"
        spacing={1}
        flexWrap="wrap"
        useFlexGap
        alignItems="center"
        mb={2.5}
      >
        <Typography
          variant="caption"
          color="text.secondary"
          fontWeight={700}
          sx={{ py: 0.5 }}
        >
          {isSingleZone ? 'Allotted Zone:' : 'Allotted Zones:'}
        </Typography>

        {zones.length > 0 ? (
          zones.map((zone) => (
            <Chip
              key={zone.id}
              label={`${zone.zone_name}${
                zone.is_active === false ? ' (Inactive)' : ''
              }`}
              size="small"
              variant="outlined"
              color={
                effectiveZoneId === String(zone.id)
                  ? 'primary'
                  : 'default'
              }
            />
          ))
        ) : (
          <Typography
            variant="caption"
            color="warning.main"
            sx={{ py: 0.5 }}
          >
            No zones allotted yet. Contact Super Admin.
          </Typography>
        )}
      </Stack>

      {/* --------------------------------------------------
          ALERTS
      -------------------------------------------------- */}
      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          onClose={() => setError('')}
        >
          {error}
        </Alert>
      )}

      {notice && (
        <Alert
          severity="success"
          sx={{ mb: 2 }}
          onClose={() => setNotice('')}
        >
          {notice}
        </Alert>
      )}

      {/* --------------------------------------------------
          ZONE KPI SUMMARY
      -------------------------------------------------- */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(0, 1fr))',
            lg: 'repeat(4, minmax(0, 1fr))',
          },
          gap: 1.5,
          mb: 3,
        }}
      >
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2.5,
            borderColor: '#dbeafe',
            background:
              'linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)',
          }}
        >
          <Typography variant="caption" color="text.secondary" fontWeight={600}>
            Zone Partners
          </Typography>
          <Typography variant="h5" fontWeight={800} sx={{ mt: 0.5 }}>
            {scopedPartners.length.toLocaleString('en-IN')}
          </Typography>
          <Typography variant="caption" color="primary.main">
            Partners in selected scope
          </Typography>
        </Paper>

        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2.5,
            borderColor: '#bbf7d0',
            background:
              'linear-gradient(135deg, #ecfdf5 0%, #ffffff 100%)',
          }}
        >
          <Typography variant="caption" color="text.secondary" fontWeight={600}>
            Combined Zone Wallets
          </Typography>
          <Typography
            variant="h5"
            fontWeight={800}
            sx={{ mt: 0.5, color: totalPartnerWalletBalance < 0 ? '#b91c1c' : '#166534' }}
          >
            ₹{totalPartnerWalletBalance.toLocaleString('en-IN', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </Typography>
          <Typography variant="caption" color="success.main">
            Current partner wallet balances
          </Typography>
        </Paper>

        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2.5,
            borderColor: '#fecaca',
            background:
              'linear-gradient(135deg, #fef2f2 0%, #ffffff 100%)',
          }}
        >
          <Typography variant="caption" color="text.secondary" fontWeight={600}>
            Negative Wallet / COD Dues
          </Typography>
          <Typography
            variant="h5"
            fontWeight={800}
            sx={{
              mt: 0.5,
              color: negativeWalletCount > 0 ? '#b91c1c' : '#172033',
            }}
          >
            {negativeWalletCount.toLocaleString('en-IN')}
          </Typography>
          <Typography variant="caption" color="error.main">
            Partners with negative balances
          </Typography>
        </Paper>

        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2.5,
            borderColor: '#e9d5ff',
            background:
              'linear-gradient(135deg, #faf5ff 0%, #ffffff 100%)',
          }}
        >
          <Typography variant="caption" color="text.secondary" fontWeight={600}>
            Completed Zone Jobs
          </Typography>
          <Typography variant="h5" fontWeight={800} sx={{ mt: 0.5 }}>
            {Number(commissionSummary?.completed_jobs || 0).toLocaleString('en-IN')}
          </Typography>
          <Typography variant="caption" sx={{ color: '#7e22ce' }}>
            Completed services
          </Typography>
        </Paper>
      </Box>

{/* --------------------------------------------------
    NAVIGATION TABS
-------------------------------------------------- */}
<Box
  sx={{
    borderBottom: 1,
    borderColor: 'divider',
    mb: 3,
  }}
>
  <Tabs
    value={activeTab}
    onChange={(_, value) => setActiveTab(value)}
    variant="scrollable"
    scrollButtons="auto"
    allowScrollButtonsMobile
  >
    <Tab label="Bookings & Tracking" />

    <Tab
      label={`Partners & KYC (${scopedPartners.length})`}
    />

    <Tab
      label={`Partner Profiles (${scopedPartners.length})`}
    />

    <Tab
      label={`Zone Ledger (${ledgerTotal})`}
    />
  </Tabs>
</Box>

      {/* --------------------------------------------------
          BOOKINGS AND TRACKING
      -------------------------------------------------- */}
      {activeTab === 0 && (
        <BookingsTrackingTab
          selectedZoneId={effectiveZoneId}
          zones={zones}
        />
      )}

      {/* --------------------------------------------------
          PARTNERS AND KYC
      -------------------------------------------------- */}
      {activeTab === 1 && (
        
           <PartnersKycTab
    partners={scopedPartners}
    zones={zones}
    skillCategories={CATEGORIES}
    handlePartnerUpdate={handlePartnerUpdate}
    isZoneReadOnly={true}

        />
      )}

{/* --------------------------------------------------
    PARTNER PROFILES
-------------------------------------------------- */}
{activeTab === 2 && (
  <PartnerProfilesTab
    partners={scopedPartners}
    zones={zones}
    servicePreferences={overview.servicePreferences || []}
  />
)}
      {/* --------------------------------------------------
          HISTORICAL ZONE LEDGER
      -------------------------------------------------- */}
      {activeTab === 3 && (
        <Stack spacing={2}>
          {ledgerError && (
            <Alert
              severity="error"
              onClose={() => setLedgerError('')}
            >
              {ledgerError}
            </Alert>
          )}

          <PartnerLedgerTab
            overview={{
              ...overview,
              commissionSummary,
            }}
            partners={scopedPartners}
            filteredLedger={ledgerRows}

            ledgerSummary={ledgerSummary}
            ledgerTotal={ledgerTotal}
            ledgerPage={ledgerPage}
            ledgerLimit={ledgerLimit}
            ledgerLoading={ledgerLoading}
            ledgerError={ledgerError}

            setLedgerPage={setLedgerPage}
            setLedgerLimit={setLedgerLimit}

            ledgerFromDate={ledgerFromDate}
            ledgerToDate={ledgerToDate}
            setLedgerFromDate={setLedgerFromDate}
            setLedgerToDate={setLedgerToDate}

            ledgerPartnerFilter={ledgerPartnerFilter}
            setLedgerPartnerFilter={(value) => {
              setLedgerPartnerFilter(value);
              setLedgerPage(0);
            }}

            ledgerEntryType={ledgerEntryType}
            setLedgerEntryType={(value) => {
              setLedgerEntryType(value);
              setLedgerPage(0);
            }}

            settlementPartnerId={settlementPartnerId}
            setSettlementPartnerId={setSettlementPartnerId}
            selectedSettlementPartner={selectedSettlementPartner}
            setSettlementTarget={setSettlementTarget}

            onRefresh={loadHistoricalLedger}
          />
        </Stack>
      )}

      {/* --------------------------------------------------
          CASH SETTLEMENT MODAL
      -------------------------------------------------- */}
      <CashSettlementModal
        open={Boolean(settlementTarget)}
        partner={settlementTarget}
        onClose={() => setSettlementTarget(null)}
        onSettled={handleSettlementComplete}
      />
    </Container>
  );
}

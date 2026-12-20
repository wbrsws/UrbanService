import React, { useCallback, useEffect, useState } from 'react';
import ServiceZonesTab from './tabs/ServiceZonesTab';
import ZoneServicesTab from './tabs/ZoneServicesTab';
import PartnersKycTab from './tabs/PartnersKycTab';
import PayoutsTab from './tabs/PayoutsTab';
import PartnerLedgerTab from './tabs/PartnerLedgerTab';
import BookingsTrackingTab from './tabs/BookingsTrackingTab';
import CashSettlementModal from './CashSettlementModal';
import TaxManagementTab from './tabs/TaxManagementTab';
import ZonalAdminsTab from './tabs/ZonalAdminsTab';
import MediaGalleryTab from './tabs/MediaGalleryTab';
import {
  Container,
  Typography,
  Box,
  Tabs,
  Tab,
  Stack,
  Button,
  Chip,
  TextField,
  MenuItem,
  Alert,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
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

function getStoredUser() {
  try {
    const raw =
      localStorage.getItem('user') ||
      localStorage.getItem('authUser') ||
      sessionStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function AdminDashboardPage({ currentUser }) {
  const user = currentUser || getStoredUser();
  const isSuperAdmin = user?.role !== 'ZONAL_ADMIN';

  const [tab, setTab] = useState(0);
  const [overview, setOverview] = useState({
    zones: [],
    services: [],
    partners: [],
    payouts: [],
    ledger: [],
    commissionSummary: null,
  });
  const [ledgerPartnerFilter, setLedgerPartnerFilter] = useState('ALL');
  const [settlementPartnerId, setSettlementPartnerId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // New Service form state
  const [srvZoneId, setSrvZoneId] = useState('');
  const [srvCategory, setSrvCategory] = useState(CATEGORIES[0]);
  const [srvTitle, setSrvTitle] = useState('');
  const [srvDesc, setSrvDesc] = useState('');
  const [srvPrice, setSrvPrice] = useState('');
  const [srvDuration, setSrvDuration] = useState(60);

  // Edit Service modal state
  const [editingService, setEditingService] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState(CATEGORIES[0]);
  const [editDesc, setEditDesc] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDuration, setEditDuration] = useState(60);
  const [savingService, setSavingService] = useState(false);

  // PAN or Aadhaar KYC modal state
  const [kycPartner, setKycPartner] = useState(null);
  const [kycPan, setKycPan] = useState('');
  const [kycAadhaarLast4, setKycAadhaarLast4] = useState('');
  const [kycStatusInput, setKycStatusInput] = useState('PENDING');
  const [savingKyc, setSavingKyc] = useState(false);
  const [kycError, setKycError] = useState('');

  const openKycModal = (partner) => {
    setKycPartner(partner);
    setKycPan(partner.pan_number || '');
    setKycAadhaarLast4(partner.aadhaar_last4 || '');
    setKycStatusInput(partner.kyc_status || 'PENDING');
    setKycError('');
  };

  const closeKycModal = () => {
    if (savingKyc) return;
    setKycPartner(null);
    setKycError('');
  };

  const handlePartnerUpdate = async (partnerId, payload) => {
    setError('');
    setNotice('');
    try {
      await axiosClient.patch(`/admin/partners/${partnerId}`, payload);
      setNotice('Partner configuration updated.');
      await loadOverview();
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to update partner';
      setError(msg);
      throw err;
    }
  };

  const handleSaveKyc = async (e) => {
    e.preventDefault();
    if (!kycPartner) return;

    const cleanPan = String(kycPan || '').trim().toUpperCase();
    const cleanAadhaarRef = String(kycAadhaarLast4 || '').replace(/\D/g, '').slice(-4);

    if (cleanPan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanPan)) {
      setKycError('Enter a valid 10-character PAN (e.g., ABCDE1234F).');
      return;
    }

    if (cleanAadhaarRef && cleanAadhaarRef.length !== 4) {
      setKycError('Enter the last 4 digits of the Aadhaar reference.');
      return;
    }

    setSavingKyc(true);
    setKycError('');
    try {
      await handlePartnerUpdate(kycPartner.id, {
        pan_number: cleanPan || null,
        aadhaar_last4: cleanAadhaarRef || null,
        kyc_status: kycStatusInput,
      });
      setKycPartner(null);
    } catch (err) {
      setKycError(err.response?.data?.error || 'Failed to update KYC details.');
    } finally {
      setSavingKyc(false);
    }
  };

  // Cash Settlement
  const [settlementTarget, setSettlementTarget] = useState(null);

  // Zone editing state
  const [editingZone, setEditingZone] = useState(null);

  // Zone archive confirmation
  const [archivingZone, setArchivingZone] = useState(null);
  const [archiving, setArchiving] = useState(false);

  const loadOverview = useCallback(async () => {
    setError('');
    try {
      const { data } = await axiosClient.get('/admin/overview');
      setOverview(data);
      if (data.zones?.length > 0) {
        setSrvZoneId((prev) => prev || data.zones[0].id);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load admin overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleEditZone = (zone) => {
    setEditingZone(zone);
    setError('');
    setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelZoneEdit = () => {
    setEditingZone(null);
  };

  const handleZoneUpdated = async () => {
    setEditingZone(null);
    setNotice('Service zone updated successfully.');
    await loadOverview();
  };

  const handleToggleZone = async (zoneId) => {
    try {
      await axiosClient.patch(`/admin/zones/${zoneId}/toggle`);
      await loadOverview();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not toggle zone status');
    }
  };

  const handleArchiveZone = async () => {
    if (!archivingZone) return;

    setError('');
    setNotice('');
    setArchiving(true);

    try {
      await axiosClient.delete(`/admin/zones/${archivingZone.id}`);
      setNotice(`"${archivingZone.zone_name}" has been archived successfully.`);
      setArchivingZone(null);
      await loadOverview();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to archive service zone.');
    } finally {
      setArchiving(false);
    }
  };

  const handleCreateService = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await axiosClient.post('/admin/services', {
        zone_id: Number(srvZoneId),
        category: srvCategory,
        title: srvTitle.trim(),
        description: srvDesc.trim(),
        base_price: Number(srvPrice),
        duration_mins: Number(srvDuration),
      });
      setSrvTitle('');
      setSrvDesc('');
      setSrvPrice('');
      setNotice('Service added to zone catalog.');
      await loadOverview();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add service');
    }
  };

  const openEditService = (srv) => {
    setEditingService(srv);
    setEditTitle(srv.title || '');
    setEditCategory(srv.category || CATEGORIES[0]);
    setEditDesc(srv.description || '');
    setEditPrice(String(srv.base_price ?? ''));
    setEditDuration(Number(srv.duration_mins) || 60);
  };

  const handleSaveServiceEdit = async (e) => {
    e.preventDefault();
    if (!editingService) return;
    setError('');
    setNotice('');
    setSavingService(true);
    try {
      await axiosClient.patch(`/admin/services/${editingService.id}`, {
        title: editTitle.trim(),
        category: editCategory,
        description: editDesc.trim(),
        base_price: Number(editPrice),
        duration_mins: Number(editDuration),
      });
      setNotice(`Updated "${editTitle.trim()}".`);
      setEditingService(null);
      await loadOverview();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update service');
    } finally {
      setSavingService(false);
    }
  };

  const handleToggleServiceActive = async (srv) => {
    setError('');
    setNotice('');
    const nextActive = !(srv.is_active ?? true);
    try {
      await axiosClient.patch(`/admin/services/${srv.id}`, {
        is_active: nextActive,
      });
      setNotice(`"${srv.title}" is now ${nextActive ? 'ACTIVE' : 'INACTIVE'}.`);
      await loadOverview();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to toggle service status');
    }
  };

  const handlePayoutAction = async (payoutId, status) => {
    setError('');
    setNotice('');
    try {
      await axiosClient.patch(`/admin/payouts/${payoutId}`, { status });
      setNotice(`Payout #${payoutId} marked ${status}.`);
      await loadOverview();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to process payout');
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" py={8}>
        <CircularProgress />
      </Box>
    );
  }

  const { zones = [], services = [], partners = [], payouts = [], ledger = [] } = overview;

  // Map visible tab index dynamically so Zonal Admins never see Super-Admin-only tabs
  const visibleTabs = [
    { key: 'zones', label: `Zones (${zones.length})` },
    { key: 'services', label: `Services (${services.length})` },
    { key: 'partners', label: `Partners & KYC (${partners.length})` },
    { key: 'payouts', label: `Payouts (${payouts.length})` },
    { key: 'ledger', label: `Ledger (${ledger.length})` },
    { key: 'tracking', label: 'Tracking' },
    ...(isSuperAdmin
      ? [
          { key: 'tax', label: 'TAX MANAGEMENT' },
          { key: 'zonal_admins', label: 'ZONAL ADMINS' },
          { key: 'media_gallery', label: 'MEDIA GALLERY' },
        ]
      : []),
  ];

  const activeTabKey = visibleTabs[tab]?.key || 'zones';

  const filteredLedger = ledger.filter(
    (row) =>
      ledgerPartnerFilter === 'ALL' ||
      String(row.partner_id) === ledgerPartnerFilter
  );

  const handleExportLedgerCsv = () => {
    if (filteredLedger.length === 0) return;

    const escapeCsvCell = (value) => {
      const str = value === null || value === undefined ? '' : String(value);
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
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

    const rows = filteredLedger.map((row) => [
      row.id,
      row.created_at ? new Date(row.created_at).toISOString() : '',
      row.partner_id,
      row.partner_name,
      row.booking_code || '',
      row.entry_type,
      Number(row.amount).toFixed(2),
      Number(row.balance_after).toFixed(2),
      row.remarks || '',
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((line) => line.map(escapeCsvCell).join(','))
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const partnerSlug =
      ledgerPartnerFilter === 'ALL'
        ? 'all-partners'
        : `partner-${ledgerPartnerFilter}`;
    const dateStamp = new Date().toISOString().split('T')[0];

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `partner-ledger-${partnerSlug}-${dateStamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ sm: 'center' }}
        spacing={1}
        mb={1}
      >
        <Typography variant="h4" fontWeight={700}>
          {isSuperAdmin ? 'Admin Control Center' : 'Zonal Admin Console'}
        </Typography>
        <Chip
          label={isSuperAdmin ? 'SUPER ADMIN' : 'ZONAL ADMIN'}
          color={isSuperAdmin ? 'primary' : 'secondary'}
          size="small"
        />
      </Stack>

      <Typography variant="body2" color="text.secondary" mb={isSuperAdmin ? 3 : 1.5}>
        {isSuperAdmin
          ? 'Manage geofenced service polygons, zone-specific catalogs, zonal admins, partner KYC/zones, and payouts.'
          : 'Monitor bookings, live partner tracking, partner KYC, and current partner wallets for your allotted zones.'}
      </Typography>

      {!isSuperAdmin && (
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap mb={3}>
          <Typography variant="caption" color="text.secondary" fontWeight={600}>
            Allotted Zones:
          </Typography>
          {zones.length > 0 ? (
            zones.map((z) => (
              <Chip key={z.id} label={z.zone_name} size="small" variant="outlined" />
            ))
          ) : (
            <Typography variant="caption" color="warning.main">
              No zones currently allotted
            </Typography>
          )}
        </Stack>
      )}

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

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
        >
          {visibleTabs.map((t) => (
            <Tab key={t.key} label={t.label} />
          ))}
        </Tabs>
      </Box>

      {activeTabKey === 'zones' && (
        <ServiceZonesTab
          zones={zones}
          editingZone={editingZone}
          loadOverview={loadOverview}
          handleZoneUpdated={handleZoneUpdated}
          handleCancelZoneEdit={handleCancelZoneEdit}
          handleEditZone={handleEditZone}
          handleToggleZone={handleToggleZone}
          setArchivingZone={setArchivingZone}
        />
      )}

      {activeTabKey === 'services' && (
        <ZoneServicesTab
          zones={zones}
          services={services}
          categories={CATEGORIES}
          srvZoneId={srvZoneId}
          setSrvZoneId={setSrvZoneId}
          srvCategory={srvCategory}
          setSrvCategory={setSrvCategory}
          srvTitle={srvTitle}
          setSrvTitle={setSrvTitle}
          srvPrice={srvPrice}
          setSrvPrice={setSrvPrice}
          srvDuration={srvDuration}
          setSrvDuration={setSrvDuration}
          srvDesc={srvDesc}
          setSrvDesc={setSrvDesc}
          handleCreateService={handleCreateService}
          openEditService={openEditService}
          handleToggleServiceActive={handleToggleServiceActive}
        />
      )}

      {activeTabKey === 'partners' && (
        <PartnersKycTab
          partners={partners}
          zones={zones}
          handlePartnerUpdate={handlePartnerUpdate}
          openKycModal={openKycModal}
        />
      )}

      {activeTabKey === 'payouts' && (
        <PayoutsTab payouts={payouts} handlePayoutAction={handlePayoutAction} />
      )}

      {activeTabKey === 'ledger' && (
        <PartnerLedgerTab
          overview={overview}
          partners={partners}
          filteredLedger={filteredLedger}
          ledgerPartnerFilter={ledgerPartnerFilter}
          setLedgerPartnerFilter={setLedgerPartnerFilter}
          settlementPartnerId={settlementPartnerId}
          setSettlementPartnerId={setSettlementPartnerId}
          setSettlementTarget={setSettlementTarget}
          handleExportLedgerCsv={handleExportLedgerCsv}
        />
      )}

      {activeTabKey === 'tracking' && <BookingsTrackingTab />}

      {isSuperAdmin && activeTabKey === 'tax' && <TaxManagementTab />}

      {isSuperAdmin && activeTabKey === 'zonal_admins' && (<ZonalAdminsTab zones={zones} /> )}
      
      {isSuperAdmin && activeTabKey === 'media_gallery' && (  <MediaGalleryTab />)}
      <Dialog
        open={Boolean(archivingZone)}
        onClose={() => !archiving && setArchivingZone(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Archive Service Zone?</DialogTitle>
        <DialogContent dividers>
          {archivingZone && (
            <Stack spacing={1.5}>
              <Typography>
                Are you sure you want to archive <strong>{archivingZone.zone_name}</strong>?
              </Typography>
              <Alert severity="warning">
                This zone will no longer be available for new service bookings.
              </Alert>
              <Typography variant="body2" color="text.secondary">
                Existing bookings, partner assignments and financial records must be preserved.
                Archiving will not physically delete the database record.
              </Typography>
              {Number(archivingZone.service_count) > 0 && (
                <Typography variant="body2">
                  Associated services: {archivingZone.service_count}
                </Typography>
              )}
              {Number(archivingZone.partner_count) > 0 && (
                <Typography variant="body2">
                  Associated partners: {archivingZone.partner_count}
                </Typography>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            color="inherit"
            onClick={() => setArchivingZone(null)}
            disabled={archiving}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleArchiveZone}
            disabled={archiving}
          >
            {archiving ? 'Archiving...' : 'Archive Zone'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(editingService)}
        onClose={() => !savingService && setEditingService(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Edit Service Catalog Item</DialogTitle>
        <Box component="form" onSubmit={handleSaveServiceEdit}>
          <DialogContent dividers>
            <Stack spacing={2}>
              <TextField
                label="Service Title"
                size="small"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
                fullWidth
              />
              <TextField
                select
                label="Category"
                size="small"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                fullWidth
              >
                {CATEGORIES.map((c) => (
                  <MenuItem key={c} value={c}>
                    {c}
                  </MenuItem>
                ))}
              </TextField>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  label="Base Price (₹)"
                  type="number"
                  size="small"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
                  required
                  fullWidth
                />
                <TextField
                  label="Duration (mins)"
                  type="number"
                  size="small"
                  value={editDuration}
                  onChange={(e) => setEditDuration(e.target.value)}
                  slotProps={{ htmlInput: { min: 15 } }}
                  required
                  fullWidth
                />
              </Stack>
              <TextField
                label="Description"
                size="small"
                multiline
                rows={2}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                fullWidth
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => setEditingService(null)}
              color="inherit"
              disabled={savingService}
            >
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={savingService}>
              {savingService ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      <CashSettlementModal
        open={Boolean(settlementTarget)}
        partner={settlementTarget}
        onClose={() => setSettlementTarget(null)}
        onSettled={async () => {
          await loadOverview();
          setSettlementTarget(null);
          setSettlementPartnerId('');
        }}
      />

      <Dialog
        open={Boolean(kycPartner)}
        onClose={closeKycModal}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          Partner KYC &amp; Tax IDs{kycPartner ? ` — ${kycPartner.full_name}` : ''}
        </DialogTitle>
        <Box component="form" onSubmit={handleSaveKyc}>
          <DialogContent dividers>
            <Stack spacing={2}>
              {kycError && <Alert severity="error">{kycError}</Alert>}

              <TextField
                label="PAN Number"
                size="small"
                value={kycPan}
                onChange={(e) => setKycPan(e.target.value.toUpperCase())}
                placeholder="ABCDE1234F"
                slotProps={{ htmlInput: { maxLength: 10 } }}
                helperText="10-character PAN for ITR & compliance records"
                fullWidth
              />

              <TextField
                label="ID Reference (Last 4 Digits)"
                size="small"
                value={kycAadhaarLast4}
                onChange={(e) =>
                  setKycAadhaarLast4(e.target.value.replace(/\D/g, '').slice(-4))
                }
                placeholder="1234"
                slotProps={{ htmlInput: { maxLength: 12, inputMode: 'numeric' } }}
                helperText="Only the last 4 digits are stored; full IDs are never saved"
                fullWidth
              />

              <TextField
                select
                label="KYC Status"
                size="small"
                value={kycStatusInput}
                onChange={(e) => setKycStatusInput(e.target.value)}
                fullWidth
              >
                <MenuItem value="PENDING">PENDING</MenuItem>
                <MenuItem value="VERIFIED">VERIFIED</MenuItem>
                <MenuItem value="REJECTED">REJECTED</MenuItem>
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={closeKycModal} color="inherit" disabled={savingKyc}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={savingKyc}>
              {savingKyc ? 'Saving...' : 'Save KYC'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Container>
  );
}
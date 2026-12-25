
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  OutlinedInput,
  Pagination,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';

import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import ClearRoundedIcon from '@mui/icons-material/ClearRounded';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';

export default function PartnersKycTab({
  partners = [],
  zones = [],
  skillCategories = [],
  handlePartnerUpdate,
  openKycModal,
  isZoneReadOnly = false,
}) {
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [skillFilter, setSkillFilter] = useState('ALL');
  const [kycFilter, setKycFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [skillDrafts, setSkillDrafts] = useState({});
  const [savingPartnerId, setSavingPartnerId] = useState(null);
  const [localError, setLocalError] = useState('');

  // Synchronise skill drafts with refreshed partner records.
  useEffect(() => {
    const drafts = {};

    partners.forEach((partner) => {
      drafts[partner.id] = [...(partner.skills || [])];
    });

    setSkillDrafts(drafts);
  }, [partners]);

  // Include existing skills so that old categories remain selectable.
  const availableSkills = useMemo(
    () =>
      [...new Set([
        ...skillCategories,
        ...partners.flatMap((p) => p.skills || []),
      ])].sort((a, b) => a.localeCompare(b)),
    [skillCategories, partners]
  );

  // Search and filter partners.
  const filteredPartners = useMemo(() => {
    const term = search.trim().toLowerCase();

    return partners.filter((partner) => {
      const matchesSearch =
        !term ||
        [
          partner.full_name,
          partner.phone,
          partner.id,
          ...(partner.skills || []),
        ]
          .some((value) =>
            String(value ?? '').toLowerCase().includes(term)
          );

      const matchesZone =
        zoneFilter === 'ALL' ||
        (partner.zone_ids || []).some(
          (id) => String(id) === zoneFilter
        );

      const matchesSkill =
        skillFilter === 'ALL' ||
        (partner.skills || []).includes(skillFilter);

      const matchesKyc =
        kycFilter === 'ALL' ||
        String(partner.kyc_status || 'PENDING').toUpperCase() === kycFilter;

      return (
        matchesSearch &&
        matchesZone &&
        matchesSkill &&
        matchesKyc
      );
    });
  }, [partners, search, zoneFilter, skillFilter, kycFilter]);

  // Reset to first page whenever filters change.
  useEffect(() => {
    setPage(1);
  }, [search, zoneFilter, skillFilter, kycFilter, pageSize]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPartners.length / pageSize)
  );

  const paginatedPartners = filteredPartners.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const handleSkillChange = (partnerId, selectedSkills) => {
    setSkillDrafts((prev) => ({
      ...prev,
      [partnerId]: selectedSkills,
    }));
  };

  const handleCancelSkills = (partner) => {
    setSkillDrafts((prev) => ({
      ...prev,
      [partner.id]: [...(partner.skills || [])],
    }));
    setLocalError('');
  };

  const handleSaveSkills = async (partner) => {
    const selectedSkills = skillDrafts[partner.id] || [];

    setSavingPartnerId(partner.id);
    setLocalError('');

    try {
      await handlePartnerUpdate(partner.id, {
        skills: selectedSkills,
      });
    } catch (err) {
      setLocalError(
        err.response?.data?.error ||
        err.message ||
        'Unable to save partner skills.'
      );
    } finally {
      setSavingPartnerId(null);
    }
  };

  const renderSkillsEditor = (partner) => {
    const selectedSkills = skillDrafts[partner.id] || [];
    const originalSkills = partner.skills || [];

    const skillsChanged =
      JSON.stringify([...selectedSkills].sort()) !==
      JSON.stringify([...originalSkills].sort());

    return (
      <Stack spacing={1}>
        <FormControl size="small" fullWidth>
          <InputLabel>Skills</InputLabel>

          <Select
            multiple
            value={selectedSkills}
            input={<OutlinedInput label="Skills" />}
            onChange={(e) =>
              handleSkillChange(partner.id, e.target.value)
            }
            renderValue={(selected) => (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {selected.map((skill) => (
                  <Chip
                    key={skill}
                    label={skill}
                    size="small"
                    variant="outlined"
                  />
                ))}
              </Box>
            )}
            MenuProps={{
              PaperProps: {
                sx: { maxHeight: 300, zIndex: 1500 },
              },
            }}
          >
            {availableSkills.map((skill) => (
              <MenuItem key={skill} value={skill}>
                {skill}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {skillsChanged && (
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="contained"
              startIcon={<SaveOutlinedIcon />}
              disabled={savingPartnerId === partner.id}
              onClick={() => handleSaveSkills(partner)}
            >
              {savingPartnerId === partner.id ? 'Saving...' : 'Save'}
            </Button>

            <Button
              size="small"
              color="inherit"
              startIcon={<CloseOutlinedIcon />}
              disabled={savingPartnerId === partner.id}
              onClick={() => handleCancelSkills(partner)}
            >
              Cancel
            </Button>
          </Stack>
        )}
      </Stack>
    );
  };

const renderZoneEditor = (partner) => {
  const assignedZones = zones.filter((zone) =>
    (partner.zone_ids || []).some(
      (id) => String(id) === String(zone.id)
    )
  );

  // Read-only for Zonal Admin
  if (isZoneReadOnly) {
    return (
      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
        {assignedZones.length > 0 ? (
          assignedZones.map((zone) => (
            <Chip
              key={zone.id}
              label={zone.zone_name}
              size="small"
              color="primary"
              variant="outlined"
            />
          ))
        ) : (
          <Typography variant="caption" color="text.secondary">
            No zone assigned
          </Typography>
        )}
      </Stack>
    );
  }

  // Editable for normal Admin
  return (
    <FormControl size="small" fullWidth>
      <InputLabel>Zones</InputLabel>
      <Select
        multiple
        value={partner.zone_ids || []}
        input={<OutlinedInput label="Zones" />}
        onChange={(e) =>
          handlePartnerUpdate(partner.id, {
            zone_ids: e.target.value,
          })
        }
        renderValue={(selected) =>
          zones
            .filter((z) =>
              selected.some((id) => String(id) === String(z.id))
            )
            .map((z) => z.zone_name)
            .join(', ')
        }
      >
        {zones.map((z) => (
          <MenuItem key={z.id} value={z.id}>
            {z.zone_name}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
};

  const renderKycStatus = (partner) => (
    <TextField
      select
      size="small"
      value={partner.kyc_status || 'PENDING'}
      onChange={(e) =>
        handlePartnerUpdate(partner.id, {
          kyc_status: e.target.value,
        })
      }
      sx={{ minWidth: 125 }}
    >
      <MenuItem value="PENDING">PENDING</MenuItem>
      <MenuItem value="VERIFIED">VERIFIED</MenuItem>
      <MenuItem value="REJECTED">REJECTED</MenuItem>
    </TextField>
  );

  const renderIdentity = (partner) => (
    <Stack spacing={0.25}>
      <Typography variant="caption" fontWeight={600}>
        {partner.pan_number
          ? `PAN: ${partner.pan_number}`
          : 'PAN: —'}
      </Typography>

      <Typography variant="caption" color="text.secondary">
        {partner.aadhaar_last4
          ? `Aadhaar ending: ${partner.aadhaar_last4}`
          : 'Aadhaar: —'}
      </Typography>

      <Button
        size="small"
        variant="text"
        sx={{
          p: 0,
          minWidth: 0,
          justifyContent: 'flex-start',
          textTransform: 'none',
          fontSize: '0.75rem',
        }}
        onClick={() => openKycModal?.(partner)}
      >
        {partner.kyc_status === 'VERIFIED' ? 'Edit IDs' : 'Verify IDs'}
      </Button>
    </Stack>
  );

  const clearFilters = () => {
    setSearch('');
    setZoneFilter('ALL');
    setSkillFilter('ALL');
    setKycFilter('ALL');
    setPage(1);
  };

  const hasActiveFilters =
    search || zoneFilter !== 'ALL' ||
    skillFilter !== 'ALL' || kycFilter !== 'ALL';

  return (
    <Stack spacing={2.5}>
      {/* Summary */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: 'repeat(3, minmax(0, 1fr))',
          },
          gap: 1.5,
        }}
      >
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
          <Typography variant="h5" fontWeight={700}>
            {partners.length}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Total partners
          </Typography>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
          <Typography variant="h5" fontWeight={700} color="success.main">
            {partners.filter(
              (p) => p.kyc_status === 'VERIFIED'
            ).length}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Verified
          </Typography>
        </Paper>

        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2,
            gridColumn: { xs: 'span 2', sm: 'auto' },
          }}
        >
          <Typography variant="h5" fontWeight={700} color="warning.main">
            {partners.filter(
              (p) => (p.kyc_status || 'PENDING') === 'PENDING'
            ).length}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Pending verification
          </Typography>
        </Paper>
      </Box>

      {/* Search and filters */}
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
        <Stack spacing={2}>
          <TextField
            fullWidth
            size="small"
            placeholder="Search name, phone, partner ID or skill..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon color="action" />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <Button
                    size="small"
                    onClick={() => setSearch('')}
                    sx={{ minWidth: 0 }}
                  >
                    <ClearRoundedIcon fontSize="small" />
                  </Button>
                </InputAdornment>
              ) : null,
            }}
          />

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr 1fr',
                md: 'repeat(3, minmax(0, 1fr)) auto',
              },
              gap: 1.5,
            }}
          >
            <TextField
              select
              size="small"
              label="Zone"
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
            >
              <MenuItem value="ALL">All zones</MenuItem>
              {zones.map((zone) => (
                <MenuItem key={zone.id} value={String(zone.id)}>
                  {zone.zone_name}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              size="small"
              label="Skill"
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value)}
            >
              <MenuItem value="ALL">All skills</MenuItem>
              {availableSkills.map((skill) => (
                <MenuItem key={skill} value={skill}>
                  {skill}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              size="small"
              label="KYC status"
              value={kycFilter}
              onChange={(e) => setKycFilter(e.target.value)}
            >
              <MenuItem value="ALL">All statuses</MenuItem>
              <MenuItem value="VERIFIED">Verified</MenuItem>
              <MenuItem value="PENDING">Pending</MenuItem>
              <MenuItem value="REJECTED">Rejected</MenuItem>
            </TextField>

            <Button
              variant="outlined"
              color="inherit"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
              sx={{ whiteSpace: 'nowrap' }}
            >
              Clear filters
            </Button>
          </Box>

          <Typography variant="caption" color="text.secondary">
            Showing {filteredPartners.length} of {partners.length} partners
          </Typography>
        </Stack>
      </Paper>

      {localError && (
        <Alert severity="error" onClose={() => setLocalError('')}>
          {localError}
        </Alert>
      )}

      {/* Desktop table */}
      <Paper
        variant="outlined"
        sx={{
          borderRadius: 2,
          overflow: 'hidden',
          display: { xs: 'none', md: 'block' },
        }}
      >
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Partner</TableCell>
                <TableCell sx={{ minWidth: 240 }}>Skills</TableCell>
                <TableCell sx={{ minWidth: 210 }}>Assigned Zones</TableCell>
                <TableCell>ID &amp; Verification</TableCell>
                <TableCell>KYC Status</TableCell>
                <TableCell align="right">Wallet</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {paginatedPartners.map((p) => (
                <TableRow key={p.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight={700}>
                      {p.full_name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {p.phone}
                    </Typography>
                  </TableCell>

                  <TableCell>{renderSkillsEditor(p)}</TableCell>
                  <TableCell>{renderZoneEditor(p)}</TableCell>
                  <TableCell>{renderIdentity(p)}</TableCell>
                  <TableCell>{renderKycStatus(p)}</TableCell>
                  <TableCell align="right">
                    ₹{Number(p.wallet_balance || 0).toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}

              {paginatedPartners.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 5 }}>
                    No matching partners found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>
      </Paper>

      {/* Mobile partner cards */}
      <Stack spacing={1.5} sx={{ display: { xs: 'flex', md: 'none' } }}>
        {paginatedPartners.map((p) => (
          <Card key={p.id} variant="outlined" sx={{ borderRadius: 2 }}>
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Stack spacing={1.5}>
                <Stack direction="row" justifyContent="space-between" gap={1}>
                  <Box>
                    <Typography fontWeight={700}>
                      {p.full_name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {p.phone} · ID: {p.id}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={p.kyc_status || 'PENDING'}
                    color={
                      p.kyc_status === 'VERIFIED'
                        ? 'success'
                        : p.kyc_status === 'REJECTED'
                          ? 'error'
                          : 'warning'
                    }
                  />
                </Stack>

                <Divider />

                <Typography variant="caption" fontWeight={600}>
                  Skills
                </Typography>
                {renderSkillsEditor(p)}

                <Typography variant="caption" fontWeight={600}>
                  Assigned zones
                </Typography>
                {renderZoneEditor(p)}

                <Stack direction="row" justifyContent="space-between" gap={1}>
                  {renderIdentity(p)}
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="caption" color="text.secondary">
                      Wallet
                    </Typography>
                    <Typography fontWeight={700}>
                      ₹{Number(p.wallet_balance || 0).toFixed(2)}
                    </Typography>
                  </Box>
                </Stack>

                <Box>
                  <Typography variant="caption" fontWeight={600}>
                    KYC status
                  </Typography>
                  {renderKycStatus(p)}
                </Box>
              </Stack>
            </CardContent>
          </Card>
        ))}

        {paginatedPartners.length === 0 && (
          <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
            No matching partners found.
          </Paper>
        )}
      </Stack>

      {/* Pagination */}
      <Paper
        variant="outlined"
        sx={{
          p: 1.5,
          borderRadius: 2,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <Typography variant="caption" color="text.secondary">
            Rows per page
          </Typography>

          <TextField
            select
            size="small"
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            sx={{ width: 75 }}
          >
            <MenuItem value={10}>10</MenuItem>
            <MenuItem value={20}>20</MenuItem>
            <MenuItem value={50}>50</MenuItem>
          </TextField>
        </Stack>

        <Pagination
          count={totalPages}
          page={page}
          onChange={(_, value) => setPage(value)}
          size="small"
          color="primary"
          showFirstButton
          showLastButton
        />

        <Typography variant="caption" color="text.secondary">
          Page {page} of {totalPages}
        </Typography>
      </Paper>
    </Stack>
  );
}

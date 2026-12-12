import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import axiosClient from '../../../api/axiosClient';

export default function ZonalAdminsTab({ zones = [] }) {
  const [zonalAdmins, setZonalAdmins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Create form state
  const [createForm, setCreateForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    password: '',
    selectedZones: [],
  });

  // Edit / Zone Allotment dialog state
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    password: '',
    selectedZones: [],
  });

  // Delete confirmation dialog state
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchZonalAdmins = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await axiosClient.get('/admin/zonal-admins');
      setZonalAdmins(data?.zonalAdmins || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load Zonal Admins.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchZonalAdmins();
  }, [fetchZonalAdmins]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const zoneIds = createForm.selectedZones.map((z) => z.id);
    if (!createForm.full_name.trim() || !createForm.phone.trim() || createForm.password.length < 6) {
      setError('Full name, phone number, and a password (min 6 characters) are required.');
      return;
    }
    if (zoneIds.length === 0) {
      setError('Please allot at least one service zone.');
      return;
    }

    setSubmitting(true);
    try {
      await axiosClient.post('/admin/zonal-admins', {
        full_name: createForm.full_name.trim(),
        phone: createForm.phone.trim(),
        email: createForm.email.trim() || null,
        password: createForm.password,
        zone_ids: zoneIds,
      });

      setCreateForm({
        full_name: '',
        phone: '',
        email: '',
        password: '',
        selectedZones: [],
      });
      setSuccessMsg('Zonal Admin created and zones allotted.');
      await fetchZonalAdmins();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create Zonal Admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditDialog = (adminUser) => {
    setError('');
    setSuccessMsg('');
    const matchedZones = zones.filter((z) =>
      Array.isArray(adminUser.zone_ids) ? adminUser.zone_ids.includes(z.id) : false
    );
    setEditTarget(adminUser);
    setEditForm({
      full_name: adminUser.full_name || '',
      phone: adminUser.phone || '',
      email: adminUser.email || '',
      password: '',
      selectedZones: matchedZones,
    });
  };

  const handleEditSave = async () => {
    if (!editTarget) return;
    setError('');
    setSuccessMsg('');

    const zoneIds = editForm.selectedZones.map((z) => z.id);
    if (!editForm.full_name.trim() || !editForm.phone.trim()) {
      setError('Full name and phone number are required.');
      return;
    }
    if (editForm.password && editForm.password.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (zoneIds.length === 0) {
      setError('At least one service zone must remain allotted.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        full_name: editForm.full_name.trim(),
        phone: editForm.phone.trim(),
        email: editForm.email.trim() || null,
        zone_ids: zoneIds,
      };
      if (editForm.password.trim()) {
        payload.password = editForm.password;
      }

      await axiosClient.patch(`/admin/zonal-admins/${editTarget.id}`, payload);
      setEditTarget(null);
      setSuccessMsg('Zonal Admin details and zone allotment updated.');
      await fetchZonalAdmins();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update Zonal Admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (adminUser) => {
    setError('');
    setSuccessMsg('');
    try {
      await axiosClient.patch(`/admin/zonal-admins/${adminUser.id}`, {
        is_active: !adminUser.is_active,
      });
      setSuccessMsg(
        `${adminUser.full_name} marked ${!adminUser.is_active ? 'Active' : 'Inactive'}.`
      );
      await fetchZonalAdmins();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update Zonal Admin status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      await axiosClient.delete(`/admin/zonal-admins/${deleteTarget.id}`);
      setDeleteTarget(null);
      setSuccessMsg('Zonal Admin deleted.');
      await fetchZonalAdmins();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete Zonal Admin.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Stack spacing={3}>
      {error && (
        <Alert severity="error" onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      {successMsg && (
        <Alert severity="success" onClose={() => setSuccessMsg('')}>
          {successMsg}
        </Alert>
      )}

      {/* Create Zonal Admin & Allot Zones */}
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
        <Typography variant="subtitle1" fontWeight={700} gutterBottom>
          Create Zonal Admin &amp; Allot Zones
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Zonal Admins can monitor bookings, live dispatch tracking, partner KYC, and current
          partner wallet balances strictly within their allotted zones.
        </Typography>

        <Box component="form" onSubmit={handleCreateSubmit}>
          <Stack spacing={2}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <TextField
                label="Full Name"
                size="small"
                fullWidth
                required
                value={createForm.full_name}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, full_name: e.target.value }))
                }
              />
              <TextField
                label="Phone Number"
                size="small"
                fullWidth
                required
                value={createForm.phone}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, phone: e.target.value }))
                }
              />
              <TextField
                label="Email (Optional)"
                type="email"
                size="small"
                fullWidth
                value={createForm.email}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, email: e.target.value }))
                }
              />
              <TextField
                label="Initial Password"
                type="password"
                size="small"
                fullWidth
                required
                helperText="Min 6 characters"
                value={createForm.password}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, password: e.target.value }))
                }
              />
            </Stack>

            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={2}
              alignItems={{ md: 'center' }}
            >
              <Autocomplete
                multiple
                size="small"
                fullWidth
                options={zones}
                getOptionLabel={(option) =>
                  `${option.zone_name}${option.city ? ` (${option.city})` : ''}`
                }
                isOptionEqualToValue={(opt, val) => opt.id === val.id}
                value={createForm.selectedZones}
                onChange={(_, newValue) =>
                  setCreateForm((prev) => ({ ...prev, selectedZones: newValue }))
                }
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Allot Service Zones"
                    placeholder="Select one or more zones..."
                  />
                )}
              />

              <Button
                type="submit"
                variant="contained"
                startIcon={<PersonAddIcon />}
                disabled={submitting}
                sx={{
                  minWidth: 210,
                  height: 40,
                  bgcolor: '#1d2731',
                  '&:hover': { bgcolor: '#131a21' },
                }}
              >
                {submitting ? 'Creating...' : 'Create Zonal Admin'}
              </Button>
            </Stack>
          </Stack>
        </Box>
      </Paper>

      {/* Zonal Admins Directory & Zone Allotment Table */}
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ mb: 1.5 }}
        >
          <Typography variant="subtitle1" fontWeight={700}>
            Zonal Admins ({zonalAdmins.length})
          </Typography>
          <Button
            size="small"
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={fetchZonalAdmins}
            disabled={loading}
          >
            Refresh
          </Button>
        </Stack>
        <Divider sx={{ mb: 2 }} />

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Zonal Admin</TableCell>
                  <TableCell>Contact</TableCell>
                  <TableCell>Allotted Zones</TableCell>
                  <TableCell align="center">Active</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {zonalAdmins.map((za) => (
                  <TableRow key={za.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {za.full_name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        ID #{za.id}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{za.phone}</Typography>
                      {za.email && (
                        <Typography variant="caption" color="text.secondary">
                          {za.email}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                        {(za.assigned_zones || []).length > 0 ? (
                          za.assigned_zones.map((z) => (
                            <Chip
                              key={z.id}
                              label={z.zone_name}
                              size="small"
                              color="primary"
                              variant="outlined"
                            />
                          ))
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            No zones allotted
                          </Typography>
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell align="center">
                      <Switch
                        size="small"
                        checked={Boolean(za.is_active)}
                        onChange={() => handleToggleActive(za)}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Edit Profile & Allotted Zones">
                        <IconButton size="small" onClick={() => openEditDialog(za)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete Zonal Admin">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(za)}
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}

                {zonalAdmins.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ py: 3 }}>
                      No Zonal Admins created yet. Use the form above to add one and allot zones.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Edit / Zone Re-Allotment Dialog */}
      <Dialog
        open={Boolean(editTarget)}
        onClose={() => !submitting && setEditTarget(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Edit Zonal Admin &amp; Allotted Zones</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField
              label="Full Name"
              size="small"
              fullWidth
              value={editForm.full_name}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, full_name: e.target.value }))
              }
            />
            <TextField
              label="Phone Number"
              size="small"
              fullWidth
              value={editForm.phone}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, phone: e.target.value }))
              }
            />
            <TextField
              label="Email (Optional)"
              type="email"
              size="small"
              fullWidth
              value={editForm.email}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, email: e.target.value }))
              }
            />
            <TextField
              label="Reset Password (Leave blank to keep current)"
              type="password"
              size="small"
              fullWidth
              value={editForm.password}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, password: e.target.value }))
              }
            />
            <Autocomplete
              multiple
              size="small"
              options={zones}
              getOptionLabel={(option) =>
                `${option.zone_name}${option.city ? ` (${option.city})` : ''}`
              }
              isOptionEqualToValue={(opt, val) => opt.id === val.id}
              value={editForm.selectedZones}
              onChange={(_, newValue) =>
                setEditForm((prev) => ({ ...prev, selectedZones: newValue }))
              }
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Allotted Service Zones"
                  placeholder="Select zones..."
                />
              )}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditTarget(null)} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="contained" onClick={handleEditSave} disabled={submitting}>
            {submitting ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !submitting && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete Zonal Admin?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Are you sure you want to permanently delete{' '}
            <strong>{deleteTarget?.full_name}</strong> ({deleteTarget?.phone})? Their zone
            allotments will be removed immediately.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleConfirmDelete}
            disabled={submitting}
          >
            {submitting ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';

import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import ServiceConfigurationDialog from './ServiceConfigurationDialog';

export default function ZoneServicesTab({
  zones,
  services,
  categories,
  srvZoneId,
  setSrvZoneId,
  srvCategory,
  setSrvCategory,
  srvTitle,
  setSrvTitle,
  srvPrice,
  setSrvPrice,
  srvDuration,
  setSrvDuration,
  srvDesc,
  setSrvDesc,
  handleCreateService,
  openEditService,
  handleToggleServiceActive,
}) {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [configService, setConfigService] = useState(null);
  const [previewService, setPreviewService] = useState(null);

  const selectedZone = useMemo(
    () => zones.find((zone) => String(zone.id) === String(srvZoneId)),
    [zones, srvZoneId]
  );

  // Show only services belonging to the selected zone.
  // zone_id is the primary match; zone_name is a fallback for older API records.
  const zoneServices = useMemo(() => {
    if (!srvZoneId) return services || [];

    return (services || []).filter((service) => {
      if (service.zone_id !== undefined && service.zone_id !== null) {
        return String(service.zone_id) === String(srvZoneId);
      }

      return (
        selectedZone &&
        String(service.zone_name || '').trim().toLowerCase() ===
          String(selectedZone.zone_name || '').trim().toLowerCase()
      );
    });
  }, [services, srvZoneId, selectedZone]);

  useEffect(() => {
    setPage(0);
  }, [srvZoneId]);

  const paginatedServices = useMemo(() => {
    const start = page * rowsPerPage;
    return zoneServices.slice(start, start + rowsPerPage);
  }, [zoneServices, page, rowsPerPage]);

  const handleZoneChange = (event) => {
    setSrvZoneId(event.target.value);
    setPage(0);
  };

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 2 }}>
        <Typography variant="h6" fontWeight={700} mb={2}>
          Add Service to Zone
        </Typography>

        <Box component="form" onSubmit={handleCreateService}>
          <Stack spacing={2}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                label="Target Service Zone"
                size="small"
                value={srvZoneId}
                onChange={handleZoneChange}
                required
                fullWidth
              >
                {zones.map((zone) => (
                  <MenuItem key={zone.id} value={zone.id}>
                    {zone.zone_name} ({zone.city})
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                label="Category"
                size="small"
                value={srvCategory}
                onChange={(event) => setSrvCategory(event.target.value)}
                fullWidth
              >
                {categories.map((category) => (
                  <MenuItem key={category} value={category}>
                    {category}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Service Title"
                size="small"
                value={srvTitle}
                onChange={(event) => setSrvTitle(event.target.value)}
                required
                fullWidth
              />

              <TextField
                label="Base Price (₹)"
                type="number"
                size="small"
                value={srvPrice}
                onChange={(event) => setSrvPrice(event.target.value)}
                inputProps={{ min: 0, step: '0.01' }}
                required
                sx={{ minWidth: { sm: 150 } }}
              />

              <TextField
                label="Duration (mins)"
                type="number"
                size="small"
                value={srvDuration}
                onChange={(event) => setSrvDuration(event.target.value)}
                inputProps={{ min: 15 }}
                required
                sx={{ minWidth: { sm: 150 } }}
              />
            </Stack>

            <TextField
              label="Service Description"
              size="small"
              value={srvDesc}
              onChange={(event) => setSrvDesc(event.target.value)}
              fullWidth
            />

            <Box>
              <Button type="submit" variant="contained">
                Add Service
              </Button>
            </Box>
          </Stack>
        </Box>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          justifyContent="space-between"
          spacing={1}
          sx={{ mb: 1.5 }}
        >
          <Box>
            <Typography variant="h6" fontWeight={700}>
              Services
              {selectedZone ? ` in ${selectedZone.zone_name}` : ''}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {zoneServices.length} service{zoneServices.length === 1 ? '' : 's'} found
              {selectedZone ? ` for ${selectedZone.zone_name}` : ' across all zones'}
            </Typography>
          </Box>
        </Stack>

        <Box sx={{ width: '100%', overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 760 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell>Zone</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Title</TableCell>
                <TableCell align="right">Price</TableCell>
                <TableCell align="right">Duration</TableCell>
                <TableCell align="center">Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {paginatedServices.map((service) => {
                const isActive = service.is_active ?? true;

                return (
                  <TableRow key={service.id} hover>
                    <TableCell>{service.zone_name || selectedZone?.zone_name || '-'}</TableCell>
                    <TableCell>{service.category}</TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {service.title}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      ₹{Number(service.base_price || 0).toFixed(2)}
                    </TableCell>
                    <TableCell align="right">
                      {service.duration_mins} mins
                    </TableCell>
                    <TableCell align="center">
                      <Chip
                        label={isActive ? 'ACTIVE' : 'INACTIVE'}
                        color={isActive ? 'success' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell align="right">
  <Stack
    direction="row"
    spacing={0.75}
    justifyContent="flex-end"
    flexWrap="wrap"
  >
    <Button
      size="small"
      variant="outlined"
      startIcon={<EditIcon />}
      onClick={() => openEditService(service)}
    >
      Edit
    </Button>

    <Button
      size="small"
      variant="contained"
      startIcon={<SettingsOutlinedIcon />}
      onClick={() => setConfigService(service)}
      sx={{
        bgcolor: '#4338CA',
        textTransform: 'none',
        '&:hover': { bgcolor: '#3730A3' },
      }}
    >
      Configure
    </Button>

    <Button
      size="small"
      variant="outlined"
      color={isActive ? 'warning' : 'success'}
      onClick={() => handleToggleServiceActive(service)}
    >
      {isActive ? 'Disable' : 'Enable'}
    </Button>
  </Stack>
</TableCell>
                  </TableRow>
                );
              })}

              {zoneServices.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 5 }}>
                    <Typography color="text.secondary">
                      {selectedZone
                        ? `No services have been added to ${selectedZone.zone_name} yet.`
                        : 'No services found.'}
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>

        <TablePagination
          component="div"
          count={zoneServices.length}
          page={page}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(event) => {
            setRowsPerPage(Number(event.target.value));
            setPage(0);
          }}
          rowsPerPageOptions={[5, 10, 25, 50]}
        />
      </Paper>
      {configService && (
  <ServiceConfigurationDialog
    open={Boolean(configService)}
    service={configService}
    onClose={() => setConfigService(null)}
  />
)}
    </Stack>
  );
}

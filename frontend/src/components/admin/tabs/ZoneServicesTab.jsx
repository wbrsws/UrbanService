
import React, { useEffect, useMemo, useState } from 'react';

import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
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
  InputAdornment,
  IconButton,
} from '@mui/material';

import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import EditIcon from '@mui/icons-material/Edit';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';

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
  const [searchTerm, setSearchTerm] = useState('');

  const selectedZone = useMemo(
    () => zones.find(
      (zone) => String(zone.id) === String(srvZoneId)
    ),
    [zones, srvZoneId]
  );

  // Filter services by selected zone.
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

  // Search by service title, category or zone.
  const filteredServices = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    if (!search) return zoneServices;

    return zoneServices.filter((service) => {
      const searchableText = [
        service.title,
        service.category,
        service.zone_name,
        service.description,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return searchableText.includes(search);
    });
  }, [zoneServices, searchTerm]);

  // Reset pagination when filters change.
  useEffect(() => {
    setPage(0);
  }, [srvZoneId, searchTerm]);

  const paginatedServices = useMemo(() => {
    const start = page * rowsPerPage;

    return filteredServices.slice(
      start,
      start + rowsPerPage
    );
  }, [filteredServices, page, rowsPerPage]);

  const handleZoneChange = (event) => {
    setSrvZoneId(event.target.value);
    setPage(0);
  };

  const clearSearch = () => {
    setSearchTerm('');
    setPage(0);
  };

  return (
    <Stack spacing={2.5}>

      {/* ADD SERVICE FORM */}
      <Paper
        variant="outlined"
        sx={{
          borderRadius: 3,
          overflow: 'hidden',
        }}
      >
        <Accordion
          defaultExpanded={false}
          disableGutters
          elevation={0}
          sx={{
            '&::before': { display: 'none' },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            sx={{
              px: 2.5,
              py: 0.5,
              minHeight: 58,
              '& .MuiAccordionSummary-content': {
                my: 1.25,
              },
            }}
          >
            <Box>
              <Typography variant="h6" fontWeight={700}>
                Add Service to Zone
              </Typography>

              <Typography
                variant="caption"
                color="text.secondary"
              >
                Create a new service for a selected service zone
              </Typography>
            </Box>
          </AccordionSummary>

          <AccordionDetails sx={{ px: 2.5, pb: 2.5, pt: 0 }}>
            <Box
              component="form"
              onSubmit={handleCreateService}
            >
              <Stack spacing={2}>

                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={2}
                >
                  <TextField
                    select
                    label="Target Service Zone"
                    size="small"
                    value={srvZoneId || ''}
                    onChange={handleZoneChange}
                    required
                    fullWidth
                    helperText={
                      srvZoneId
                        ? `Selected zone: ${selectedZone?.zone_name || ''}`
                        : 'Please select a zone before creating a service.'
                    }
                  >
                    <MenuItem value="" disabled>
                      Select a service zone
                    </MenuItem>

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
                    onChange={(event) =>
                      setSrvCategory(event.target.value)
                    }
                    fullWidth
                    disabled={!srvZoneId}
                  >
                    {categories.map((category) => (
                      <MenuItem key={category} value={category}>
                        {category}
                      </MenuItem>
                    ))}
                  </TextField>
                </Stack>

                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={2}
                >
                  <TextField
                    label="Service Title"
                    size="small"
                    value={srvTitle}
                    onChange={(event) =>
                      setSrvTitle(event.target.value)
                    }
                    required
                    fullWidth
                  />

                  <TextField
                    label="Base Price (₹)"
                    type="number"
                    size="small"
                    value={srvPrice}
                    onChange={(event) =>
                      setSrvPrice(event.target.value)
                    }
                    slotProps={{
                      htmlInput: { min: 0, step: '0.01' },
                    }}
                    required
                    sx={{ minWidth: { sm: 150 } }}
                  />

                  <TextField
                    label="Duration (mins)"
                    type="number"
                    size="small"
                    value={srvDuration}
                    onChange={(event) =>
                      setSrvDuration(event.target.value)
                    }
                    slotProps={{
                      htmlInput: { min: 15 },
                    }}
                    required
                    sx={{ minWidth: { sm: 150 } }}
                  />
                </Stack>

                <TextField
                  label="Service Description"
                  size="small"
                  value={srvDesc}
                  onChange={(event) =>
                    setSrvDesc(event.target.value)
                  }
                  fullWidth
                  multiline
                  minRows={2}
                />

                <Box>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={!srvZoneId}
                    sx={{
                      px: 3,
                      textTransform: 'none',
                      fontWeight: 600,
                    }}
                  >
                    Add Service
                  </Button>
                </Box>

              </Stack>
            </Box>
          </AccordionDetails>
        </Accordion>
      </Paper>

      {/* EXISTING SERVICES */}
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 1.5, sm: 2.5 },
          borderRadius: 3,
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          alignItems={{ xs: 'stretch', md: 'center' }}
          justifyContent="space-between"
          spacing={2}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography variant="h6" fontWeight={700}>
              Services
              {selectedZone ? ` in ${selectedZone.zone_name}` : ''}
            </Typography>

            <Typography variant="body2" color="text.secondary">
              {filteredServices.length} of {zoneServices.length} services
              {selectedZone
                ? ` in ${selectedZone.zone_name}`
                : ' across all zones'}
            </Typography>
          </Box>

          {/* SEARCH FIELD */}
          <TextField
            size="small"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search title, category or zone"
            sx={{
              width: { xs: '100%', md: 320 },
              '& .MuiOutlinedInput-root': {
                borderRadius: 2,
                bgcolor: 'background.paper',
              },
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon color="action" fontSize="small" />
                  </InputAdornment>
                ),
                endAdornment: searchTerm ? (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      onClick={clearSearch}
                      aria-label="Clear search"
                    >
                      <ClearIcon fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ) : null,
              },
            }}
          />
        </Stack>

        {/* SERVICE TABLE */}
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
                    <TableCell>
                      {service.zone_name ||
                        selectedZone?.zone_name ||
                        '-'}
                    </TableCell>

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
                            '&:hover': {
                              bgcolor: '#3730A3',
                            },
                          }}
                        >
                          Configure
                        </Button>

                        <Button
                          size="small"
                          variant="outlined"
                          color={isActive ? 'warning' : 'success'}
                          onClick={() =>
                            handleToggleServiceActive(service)
                          }
                        >
                          {isActive ? 'Disable' : 'Enable'}
                        </Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}

              {filteredServices.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    align="center"
                    sx={{ py: 5 }}
                  >
                    <SearchIcon
                      sx={{
                        fontSize: 35,
                        color: 'text.disabled',
                        mb: 1,
                      }}
                    />

                    <Typography color="text.secondary">
                      {searchTerm
                        ? `No services found matching "${searchTerm}".`
                        : selectedZone
                          ? `No services have been added to ${selectedZone.zone_name} yet.`
                          : 'No services found.'}
                    </Typography>

                    {searchTerm && (
                      <Button
                        size="small"
                        onClick={clearSearch}
                        sx={{ mt: 1, textTransform: 'none' }}
                      >
                        Clear search
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>

        <TablePagination
          component="div"
          count={filteredServices.length}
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

      {/* SERVICE CONFIGURATION */}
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

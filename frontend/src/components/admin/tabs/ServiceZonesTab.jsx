import React from 'react';
import {
  Alert, Box, Button, Chip, FormControl, InputLabel, MenuItem, OutlinedInput,
  Paper, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow,
  TextField, Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import ZoneDrawerMap from '../ZoneDrawerMap';

export default function ServiceZonesTab({ zones, editingZone, loadOverview, handleZoneUpdated, handleCancelZoneEdit, handleEditZone, handleToggleZone, setArchivingZone }) {
  return (
    <>
<Stack spacing={3}>
  <ZoneDrawerMap
        existingZones={zones}
        onZoneCreated={loadOverview}
        editingZone={editingZone}
        onZoneUpdated={handleZoneUpdated}
        onCancelEdit={handleCancelZoneEdit}
      />

  <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
    <Typography variant="h6" fontWeight={700} mb={2}>
      Configured Zones
    </Typography>
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Zone Name</TableCell>
          <TableCell>City / State</TableCell>
          <TableCell align="center">Services</TableCell>
          <TableCell align="center">Partners</TableCell>
          <TableCell align="center">Status</TableCell>
          <TableCell align="right">Action</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {zones.map((z) => (
          <TableRow key={z.id}>
            <TableCell><strong>{z.zone_name}</strong></TableCell>
            <TableCell>{z.city}, {z.state}</TableCell>
            <TableCell align="center">{z.service_count}</TableCell>
            <TableCell align="center">{z.partner_count}</TableCell>
            <TableCell align="center">
              <Chip
                label={z.is_active ? 'ACTIVE' : 'PAUSED'}
                color={z.is_active ? 'success' : 'default'}
                size="small"
              />
            </TableCell>
            <TableCell align="right">
              <Stack
                direction="row"
                spacing={1}
                justifyContent="flex-end"
              >
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<EditIcon />}
                        onClick={() => handleEditZone(z)}
                        disabled={Boolean(editingZone) || z.is_deleted}
                      >
                        Edit
                      </Button>

                                <Button
                                  size="small"
                                  variant="outlined"
                                  color={z.is_active ? 'warning' : 'success'}
                                  onClick={() => handleToggleZone(z.id)}
                                  disabled={Boolean(editingZone) || z.is_deleted}
                                >
                                  {z.is_active ? 'Pause' : 'Activate'}
                                </Button>

                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        startIcon={<DeleteIcon />}
                        onClick={() => setArchivingZone(z)}
                        disabled={Boolean(editingZone) || z.is_deleted}
                      >
                        Delete
                      </Button>
              </Stack>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </Paper>
</Stack>
    </>
  );
}

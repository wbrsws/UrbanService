import React from 'react';
import {
  Alert, Box, Button, Chip, FormControl, InputLabel, MenuItem, OutlinedInput,
  Paper, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow,
  TextField, Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';

export default function PartnersKycTab({ partners, zones, handlePartnerUpdate, openKycModal }) {
  return (
    <>
<Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
  <Table size="small">
    <TableHead>
      <TableRow>
        <TableCell>Partner</TableCell>
        <TableCell>Skills</TableCell>
        <TableCell>Assigned Zones</TableCell>
        <TableCell>ID &amp; Verification</TableCell>
        <TableCell>KYC Status</TableCell>
        <TableCell align="right">Wallet</TableCell>
      </TableRow>
    </TableHead>
    <TableBody>
      {partners.map((p) => (
        <TableRow key={p.id}>
          <TableCell>
            <Typography variant="body2" fontWeight={700}>{p.full_name}</Typography>
            <Typography variant="caption" color="text.secondary">{p.phone}</Typography>
          </TableCell>
          <TableCell>{(p.skills || []).join(', ') || '—'}</TableCell>
          <TableCell sx={{ minWidth: 220 }}>
            <FormControl size="small" fullWidth>
              <InputLabel>Zones</InputLabel>
              <Select
                multiple
                value={p.zone_ids || []}
                input={<OutlinedInput label="Zones" />}
                onChange={(e) =>
                  handlePartnerUpdate(p.id, { zone_ids: e.target.value })
                }
                renderValue={(selected) =>
                  zones
                    .filter((z) => selected.includes(z.id))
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
          </TableCell>
          <TableCell sx={{ minWidth: 165 }}>
            <Stack spacing={0.25}>
              <Typography variant="caption" fontWeight={600}>
                {p.pan_number ? `PAN: ${p.pan_number}` : 'PAN: —'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {p.aadhaar_last4
                  ? `Aadhaar ending: ${p.aadhaar_last4}`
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
                onClick={() => openKycModal(p)}
              >
                {p.kyc_status === 'VERIFIED' ? 'Edit IDs' : 'Verify IDs'}
              </Button>
            </Stack>
          </TableCell>
          <TableCell>
            <TextField
              select
              size="small"
              value={p.kyc_status}
              onChange={(e) =>
                handlePartnerUpdate(p.id, { kyc_status: e.target.value })
              }
              sx={{ minWidth: 130 }}
            >
              <MenuItem value="PENDING">PENDING</MenuItem>
              <MenuItem value="VERIFIED">VERIFIED</MenuItem>
              <MenuItem value="REJECTED">REJECTED</MenuItem>
            </TextField>
          </TableCell>
          <TableCell align="right">₹{Number(p.wallet_balance).toFixed(2)}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
</Paper>
    </>
  );
}

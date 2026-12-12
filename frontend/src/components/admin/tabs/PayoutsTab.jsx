import React from 'react';
import {
  Alert, Box, Button, Chip, FormControl, InputLabel, MenuItem, OutlinedInput,
  Paper, Select, Stack, Table, TableBody, TableCell, TableHead, TableRow,
  TextField, Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';

export default function PayoutsTab({ payouts, handlePayoutAction }) {
  return (
    <>
<Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
  <Table size="small">
    <TableHead>
      <TableRow>
        <TableCell>Partner</TableCell>
        <TableCell>Account / UPI</TableCell>
        <TableCell align="right">Amount</TableCell>
        <TableCell align="center">Status</TableCell>
        <TableCell align="right">Action</TableCell>
      </TableRow>
    </TableHead>
    <TableBody>
      {payouts.length === 0 ? (
        <TableRow>
          <TableCell colSpan={5} align="center">
            No payout requests yet
          </TableCell>
        </TableRow>
      ) : (
        payouts.map((pr) => (
          <TableRow key={pr.id}>
            <TableCell>
              <strong>{pr.partner_name}</strong> ({pr.partner_phone})
            </TableCell>
            <TableCell>{pr.account_reference}</TableCell>
            <TableCell align="right">₹{Number(pr.amount).toFixed(2)}</TableCell>
            <TableCell align="center">
              <Chip
                label={pr.status}
                color={pr.status === 'PAID' ? 'success' : pr.status === 'REJECTED' ? 'error' : 'warning'}
                size="small"
              />
            </TableCell>
            <TableCell align="right">
              {pr.status === 'REQUESTED' && (
                <Stack direction="row" spacing={1} justifyContent="flex-end">
                  <Button
                    size="small"
                    variant="contained"
                    color="success"
                    onClick={() => handlePayoutAction(pr.id, 'PAID')}
                  >
                    Mark Paid
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    onClick={() => handlePayoutAction(pr.id, 'REJECTED')}
                  >
                    Reject
                  </Button>
                </Stack>
              )}
            </TableCell>
          </TableRow>
        ))
      )}
    </TableBody>
  </Table>
</Paper>
    </>
  );
}

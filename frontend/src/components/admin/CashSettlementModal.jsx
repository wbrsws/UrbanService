
import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Alert,
  Stack,
  Typography,
  InputAdornment,
} from '@mui/material';

import axiosClient from '../../api/axiosClient';

export default function CashSettlementModal({
  open,
  onClose,
  partner,
  onSettled,
}) {
  const currentBalance = Number(partner?.wallet_balance ?? 0);

  const outstandingDue =
    currentBalance < 0 ? Math.abs(currentBalance) : 0;

  const [amount, setAmount] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && partner) {
      setAmount(
        outstandingDue > 0
          ? outstandingDue.toFixed(2)
          : ''
      );

      setReferenceCode('');
      setRemarks('');
      setError('');
    }
  }, [open, partner, outstandingDue]);

  if (!partner) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid positive cash amount.');
      return;
    }

    if (numericAmount > 999999999999) {
      setError('Entered amount is too large.');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        amount: Number(numericAmount.toFixed(2)),
        reference_code: referenceCode.trim() || null,
        remarks: remarks.trim() || null,
      };

      const { data } = await axiosClient.post(
        `/admin/partners/${partner.id}/cash-settlement`,
        payload
      );

      onSettled?.(data);
      onClose();

    } catch (err) {
      console.error(
        'Cash settlement error:',
        err.response?.data || err
      );

      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Failed to record cash fee settlement.'
      );

    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="xs"
      fullWidth
    >
      <form onSubmit={handleSubmit}>

        <DialogTitle fontWeight={700}>
          Record Cash Fee Settlement
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ mt: 0.5 }}>

            <Typography variant="body2" color="text.secondary">
              Partner: <strong>{partner.full_name}</strong>
              {' • '}
              Current Wallet:{' '}
              <strong
                style={{
                  color:
                    currentBalance < 0
                      ? '#d32f2f'
                      : '#2e7d32',
                }}
              >
                ₹{currentBalance.toFixed(2)}
              </strong>
            </Typography>

            {outstandingDue > 0 && (
              <Alert severity="info">
                Outstanding platform fee due:{' '}
                <strong>
                  ₹{outstandingDue.toFixed(2)}
                </strong>
              </Alert>
            )}

            {error && (
              <Alert severity="error">
                {error}
              </Alert>
            )}

            <TextField
              label="Cash Amount Received"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              slotProps={{
                htmlInput: {
                  step: '0.01',
                  min: '0.01',
                },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      ₹
                    </InputAdornment>
                  ),
                },
              }}
              required
              fullWidth
            />

            <TextField
              label="Receipt / Reference Code (Optional)"
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              placeholder="e.g. CASH-RCPT-104"
              fullWidth
            />

            <TextField
              label="Remarks (Optional)"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Cash payment received for platform fee / dues"
              multiline
              rows={2}
              fullWidth
            />

          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5 }}>

          <Button
            onClick={onClose}
            disabled={submitting}
            color="inherit"
          >
            Cancel
          </Button>

          <Button
            type="submit"
            variant="contained"
            disabled={submitting}
            sx={{
              bgcolor: '#1d2731',
              '&:hover': {
                bgcolor: '#131a21',
              },
            }}
          >
            {submitting
              ? 'Recording...'
              : 'Record Settlement'}
          </Button>

        </DialogActions>
      </form>
    </Dialog>
  );
}

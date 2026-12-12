
import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Typography,
  Alert,
  Stack,
  Box,
} from '@mui/material';

import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';

import axiosClient from '../../api/axiosClient';

const COLORS = {
  primary: '#4338CA',
  primaryDark: '#3730A3',
  purple: '#8B5CF6',
  soft: '#F5F3FF',
  text: '#17172F',
  muted: '#69677D',
  border: '#E7E3F2',
};

export default function JobExecutionModal({
  job,
  partnerId,
  open,
  onClose,
  onCompleted,
}) {
  const [otp, setOtp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!job) return null;

  const handleClose = () => {
    if (submitting) return;

    setOtp('');
    setError('');
    onClose();
  };

  const handleVerifyAndComplete = async (e) => {
    e.preventDefault();

    if (otp.length !== 4) {
      setError('Please enter the complete 4-digit OTP.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const { data } = await axiosClient.post(
        `/partners/jobs/${job.id}/complete`,
        {
          partnerId,
          otp: otp.trim(),
        }
      );

      setOtp('');
      onCompleted(data.settlement);
      onClose();

    } catch (err) {
      setError(
        err.response?.data?.error ||
        'Failed to verify OTP and complete job.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOtpChange = (e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 4);
    setOtp(value);
    if (error) setError('');
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="xs"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: 3,
            mx: 1.5,
            width: '100%',
            maxWidth: 390,
            overflow: 'hidden',
            border: `1px solid ${COLORS.border}`,
            boxShadow: '0 16px 45px rgba(38,32,111,0.16)',
          },
        },
      }}
    >
      <Box
        sx={{
          height: 4,
          background: `linear-gradient(90deg, ${COLORS.primary}, ${COLORS.purple})`,
        }}
      />

      <form onSubmit={handleVerifyAndComplete}>
        <DialogTitle
          sx={{
            px: 2,
            pt: 2,
            pb: 1,
            color: COLORS.text,
            fontSize: 16,
            fontWeight: 800,
          }}
        >
          Complete Job
          <Typography
            sx={{
              fontSize: 10,
              fontWeight: 600,
              color: COLORS.muted,
              mt: 0.4,
            }}
          >
            Booking ID: {job.booking_code}
          </Typography>
        </DialogTitle>

        <DialogContent
          dividers
          sx={{
            px: 2,
            py: 1.8,
            borderColor: COLORS.border,
          }}
        >
          <Stack spacing={1.5}>
            <Box
              sx={{
                p: 1.3,
                bgcolor: COLORS.soft,
                borderRadius: 2,
                border: `1px solid ${COLORS.border}`,
              }}
            >
              <Typography
                sx={{
                  fontSize: 10,
                  color: COLORS.muted,
                  fontWeight: 700,
                  mb: 0.4,
                }}
              >
                SERVICE
              </Typography>

              <Typography
                sx={{
                  fontSize: 12,
                  fontWeight: 800,
                  color: COLORS.text,
                  overflowWrap: 'anywhere',
                }}
              >
                {job.service_title}
              </Typography>

              {job.zone_name && (
                <Typography
                  sx={{
                    fontSize: 10,
                    color: COLORS.muted,
                    mt: 0.3,
                  }}
                >
                  {job.zone_name}
                </Typography>
              )}
            </Box>

            <Box>
              <Typography
                sx={{
                  fontSize: 10,
                  color: COLORS.muted,
                  fontWeight: 700,
                  mb: 0.3,
                }}
              >
                CUSTOMER
              </Typography>

              <Typography
                sx={{
                  fontSize: 12,
                  color: COLORS.text,
                  fontWeight: 750,
                }}
              >
                {job.customer_name || 'Customer'}
              </Typography>
            </Box>

            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 1,
              }}
            >
              <Typography sx={{ fontSize: 11, color: COLORS.muted }}>
                Gross booking amount
              </Typography>

              <Typography
                sx={{
                  fontSize: 14,
                  color: COLORS.primaryDark,
                  fontWeight: 850,
                }}
              >
                ₹{Number(job.gross_amount || 0).toFixed(2)}
              </Typography>
            </Box>

            <Box
              sx={{
                p: 1.5,
                bgcolor: '#FAF9FF',
                border: `1px solid ${COLORS.border}`,
                borderRadius: 2,
                textAlign: 'center',
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'center',
                  mb: 0.6,
                  color: COLORS.primary,
                }}
              >
                <LockOutlinedIcon sx={{ fontSize: 21 }} />
              </Box>

              <Typography
                sx={{
                  fontSize: 12,
                  fontWeight: 800,
                  color: COLORS.text,
                }}
              >
                Customer Completion OTP
              </Typography>

              <Typography
                sx={{
                  fontSize: 10,
                  color: COLORS.muted,
                  mt: 0.3,
                  mb: 1.2,
                }}
              >
                Enter the 4-digit OTP provided by the customer
              </Typography>

              <TextField
                value={otp}
                onChange={handleOtpChange}
                placeholder="••••"
                required
                autoFocus
                fullWidth
                inputProps={undefined}
                slotProps={{
                  htmlInput: {
                    maxLength: 4,
                    inputMode: 'numeric',
                    pattern: '[0-9]{4}',
                    autoComplete: 'one-time-code',
                    style: {
                      textAlign: 'center',
                      letterSpacing: '12px',
                      fontSize: '21px',
                      fontWeight: 800,
                      padding: '11px',
                    },
                  },
                }}
                sx={{
                  maxWidth: 210,
                  mx: 'auto',
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 2,
                    bgcolor: '#FFFFFF',
                    '&.Mui-focused fieldset': {
                      borderColor: COLORS.primary,
                      borderWidth: 2,
                    },
                  },
                }}
              />
            </Box>

            {error && (
              <Alert
                severity="error"
                sx={{
                  borderRadius: 2,
                  py: 0,
                  fontSize: 11,
                  '& .MuiAlert-message': {
                    fontSize: 11,
                  },
                }}
              >
                {error}
              </Alert>
            )}
          </Stack>
        </DialogContent>

        <DialogActions
          sx={{
            px: 2,
            py: 1.5,
            gap: 1,
          }}
        >
          <Button
            onClick={handleClose}
            color="inherit"
            disabled={submitting}
            sx={{
              minHeight: 38,
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'none',
              color: COLORS.muted,
            }}
          >
            Cancel
          </Button>

          <Button
            type="submit"
            variant="contained"
            disabled={submitting || otp.length !== 4}
            startIcon={
              submitting ? null : <VerifiedRoundedIcon />
            }
            sx={{
              minHeight: 38,
              px: 2,
              borderRadius: 2,
              bgcolor: COLORS.primary,
              fontSize: 11,
              fontWeight: 800,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': {
                bgcolor: COLORS.primaryDark,
                boxShadow: 'none',
              },
            }}
          >
            {submitting ? 'Verifying...' : 'Verify & Complete'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

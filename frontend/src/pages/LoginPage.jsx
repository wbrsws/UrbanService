import React, { useEffect, useState } from 'react';
import {
  Container,
  Paper,
  Typography,
  TextField,
  Button,
  Stack,
  Tabs,
  Tab,
  Alert,
  MenuItem,
  Box,
  Link,
  Dialog,
  IconButton,
} from '@mui/material';

import CloseIcon from '@mui/icons-material/Close';
import axiosClient from '../api/axiosClient';

const PARTNER_CATEGORIES = [
  'Appliance Servicing',
  'Electrical',
  'Carpentry',
  'Home Cleaning',
  'Plumbing',
  'Beauty & Skincare',
  'Hair & Makeup',
];

export default function LoginPage({
  onAuthSuccess,
  open = true,
  onClose,
        }) {
  const handleClose = () => {
  if (typeof onClose === 'function') {
    onClose();
  }
};
  const [tab, setTab] = useState(0); // 0 = Login, 1 = Register
  const [authMode, setAuthMode] = useState('LOGIN'); // 'LOGIN' | 'FORGOT_REQUEST' | 'FORGOT_RESET'

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Forgot password fields
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('CUSTOMER');
  const [skill, setSkill] = useState('Appliance Servicing');
  const [experienceYears, setExperienceYears] = useState(2);
  const [zones, setZones] = useState([]);
  const [zoneId, setZoneId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (tab !== 1 || role !== 'PARTNER') return;
    let active = true;
    axiosClient
      .get('/services/zones')
      .then(({ data }) => {
        if (!active) return;
        const list = Array.isArray(data.zones) ? data.zones : [];
        setZones(list);
        if (list.length > 0 && !zoneId) {
          setZoneId(list[0].id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tab, role, zoneId]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const { data } = await axiosClient.post('/auth/login', {
        identifier: identifier.trim(),
        password,
      });
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      onAuthSuccess?.(data.user);
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const target = resetIdentifier.trim();
    if (!target) {
      setError('Please enter your registered email or phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await axiosClient.post('/auth/forgot-password', {
        identifier: target,
      });
      setSuccessMsg(
        data.message ||
          'If an account exists for that email or phone number, a reset code has been sent.'
      );
      setAuthMode('FORGOT_RESET');
    } catch (err) {
      setError(
        err.response?.data?.error || 'Unable to process password reset request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await axiosClient.post('/auth/reset-password', {
        identifier: resetIdentifier.trim(),
        otp: resetOtp.trim(),
        new_password: newPassword,
      });
      setSuccessMsg(
        data.message || 'Password updated successfully. You can now sign in.'
      );
      setIdentifier(resetIdentifier.trim());
      setPassword('');
      setResetOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setAuthMode('LOGIN');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (role === 'PARTNER' && !zoneId) {
      setError('Please select a service zone for your partner profile.');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role,
        ...(role === 'PARTNER'
          ? {
              zone_id: Number(zoneId),
              service_category: skill,
              skills: [skill],
              experience_years: Number(experienceYears) || 1,
            }
          : {}),
      };

      const { data } = await axiosClient.post('/auth/register', payload);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      onAuthSuccess?.(data.user);
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  const fieldSx = {
    '& .MuiOutlinedInput-root': { borderRadius: 2.25, bgcolor: '#fff' },
    '& .MuiInputLabel-root': { color: '#64748b' },
  };
  const primaryButtonSx = {
    minHeight: 48, borderRadius: 2.25, textTransform: 'none', fontWeight: 800,
    fontSize: 15, bgcolor: '#56006b', boxShadow: 'none',
    '&:hover': { bgcolor: '#56006b', boxShadow: '0 6px 16px rgba(249,115,22,0.2)' },
  };
  const secondaryButtonSx = { textTransform: 'none', fontWeight: 700, color: '#64748b' };
  const dialogHeight =
  tab === 1
    ? role === 'PARTNER'
      ? 760
      : 620
    : authMode === 'FORGOT_RESET'
      ? 570
      : authMode === 'FORGOT_REQUEST'
        ? 400
        : 440;
  return (
  <Dialog
  open={open}
  onClose={handleClose}
  fullWidth
  maxWidth="sm"
  scroll="paper"
  PaperProps={{
    sx: {
      width: '100%',
      height: {
        xs: 'auto',
        sm: `min(${dialogHeight}px, 90vh)`,
      },
      maxHeight: {
        xs: 'calc(100dvh - 16px)',
        sm: '90vh',
      },
      minHeight: 0,
      m: { xs: 1, sm: 2 },
      borderRadius: { xs: 3, sm: 4 },
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      transition: 'height 0.3s ease',
      boxShadow: '0 24px 80px rgba(0,0,0,0.25)',
    },
  }}
  sx={{
    '& .MuiDialog-container': {
      alignItems: 'center',
    },
    '& .MuiBackdrop-root': {
      backgroundColor: 'rgba(15, 23, 42, 0.68)',
      backdropFilter: 'blur(4px)',
    },
  }}
>
   <Box
  sx={{
    position: 'relative',
    width: '100%',
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    px: { xs: 1.5, sm: 2 },
    py: { xs: 2, sm: 3 },
    scrollbarWidth: 'thin',
    '&::-webkit-scrollbar': {
      width: '5px',
    },
    '&::-webkit-scrollbar-thumb': {
      backgroundColor: '#cbd5e1',
      borderRadius: 5,
    },
  }}
>
      {/* Close button */}
      <IconButton
        onClick={handleClose}
        aria-label="Close login popup"
        sx={{
          position: 'absolute',
          top: 12,
          right: 12,
          zIndex: 10,
          bgcolor: '#f1f5f9',
          color: '#475569',
          width: 36,
          height: 36,
          '&:hover': {
            bgcolor: '#fee2e2',
            color: '#dc2626',
          },
        }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>

      <Container maxWidth="sm" disableGutters>
        <Box sx={{ textAlign: 'center', mb: { xs: 2.5, sm: 3.5 } }}>
          {/*<Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 52,
              height: 52,
              borderRadius: 3,
              bgcolor: '#f97316',
              color: '#fff',
              fontSize: 25,
              fontWeight: 900,
              boxShadow: '0 8px 22px rgba(249,115,22,0.24)',
              mb: 1.5,
            }}
          >
            U
          </Box>*/}
          <Typography
            variant="h4"
            sx={{
              color: '#17212b',
              fontWeight: 850,
              letterSpacing: '-0.8px',
              fontSize: { xs: '1.7rem', sm: '2rem' },
            }}
          >
            UrbanService
          </Typography>
          <Typography variant="body2" sx={{ color: '#64748b', mt: 0.75 }}>
            Reliable services. Right where you need them.
          </Typography>
        </Box>

        <Paper
          elevation={0}
          sx={{
            overflow: 'hidden',
            border: '1px solid #e8edf3',
            borderRadius: { xs: 3, sm: 4 },
            bgcolor: '#fff',
            boxShadow: '0 18px 55px rgba(31, 41, 55, 0.09)',
          }}
        >
          <Box sx={{ px: { xs: 2.5, sm: 4 }, pt: { xs: 3, sm: 4 }, pb: 2 }}>
            <Typography
              variant="h5"
              sx={{ color: '#17212b', fontWeight: 800, letterSpacing: '-0.4px' }}
            >
              {tab === 1
                ? 'Create your account'
                : authMode === 'LOGIN'
                  ? 'Welcome back'
                  : authMode === 'FORGOT_REQUEST'
                    ? 'Reset your password'
                    : 'Create a new password'}
            </Typography>
            <Typography variant="body2" sx={{ color: '#64748b', mt: 0.75 }}>
              {tab === 1
                ? 'Join UrbanService as a customer or service partner.'
                : authMode === 'LOGIN'
                  ? 'Sign in to continue to your UrbanService account.'
                  : authMode === 'FORGOT_REQUEST'
                    ? 'We will send a reset code to your registered contact.'
                    : 'Enter the reset code and choose a new password.'}
            </Typography>
          </Box>

          <Tabs
            value={tab}
            variant="fullWidth"
            onChange={(_, v) => {
              setTab(v);
              setError('');
              setSuccessMsg('');
              if (v === 0) setAuthMode('LOGIN');
            }}
            sx={{
              px: { xs: 2.5, sm: 4 },
              borderBottom: '1px solid #edf0f4',
              '& .MuiTab-root': {
                minHeight: 48,
                textTransform: 'none',
                fontWeight: 700,
                color: '#64748b',
              },
              '& .Mui-selected': { color: '#bb0fa4' },
              '& .MuiTabs-indicator': {
                height: 3,
                borderRadius: '3px 3px 0 0',
                bgcolor: '#e00dcf',
              },
            }}
          >
            <Tab label="Sign in" />
            <Tab label="Create account" />
          </Tabs>

          <Box sx={{ px: { xs: 2.5, sm: 4 }, py: { xs: 2.5, sm: 3.5 } }}>
            {error && (
              <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2 }}>
                {error}
              </Alert>
            )}
            {successMsg && (
              <Alert severity="success" sx={{ mb: 2.5, borderRadius: 2 }}>
                {successMsg}
              </Alert>
            )}

            {tab === 0 && authMode === 'LOGIN' && (
              <Box component="form" onSubmit={handleLogin}>
                <Stack spacing={2.25}>
                  <TextField
                    label="Email or phone number"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                    fullWidth
                    autoComplete="username"
                    sx={fieldSx}
                  />
                  <TextField
                    label="Password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    fullWidth
                    autoComplete="current-password"
                    sx={fieldSx}
                  />
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: -0.5 }}>
                    <Link
                      component="button"
                      type="button"
                      underline="hover"
                      onClick={() => {
                        setError('');
                        setSuccessMsg('');
                        setResetIdentifier(identifier);
                        setAuthMode('FORGOT_REQUEST');
                      }}
                      sx={{ color: '#9e0f63', fontSize: 13, fontWeight: 700 }}
                    >
                      Forgot password?
                    </Link>
                  </Box>
                  <Button type="submit" variant="contained" size="large" disabled={submitting} sx={primaryButtonSx}>
                    {submitting ? 'Signing in...' : 'Sign in'}
                  </Button>
                </Stack>
              </Box>
            )}

            {tab === 0 && authMode === 'FORGOT_REQUEST' && (
              <Box component="form" onSubmit={handleRequestReset}>
                <Stack spacing={2.25}>
                  <Typography variant="body2" color="text.secondary">
                    Enter your registered email address or phone number to receive a reset code.
                  </Typography>
                  <TextField
                    label="Registered email or phone number"
                    value={resetIdentifier}
                    onChange={(e) => setResetIdentifier(e.target.value)}
                    required
                    fullWidth
                    sx={fieldSx}
                  />
                  <Button type="submit" variant="contained" size="large" disabled={submitting} sx={primaryButtonSx}>
                    {submitting ? 'Sending code...' : 'Send reset code'}
                  </Button>
                  <Button type="button" color="inherit" onClick={() => { setError(''); setSuccessMsg(''); setAuthMode('LOGIN'); }} sx={secondaryButtonSx}>
                    Back to sign in
                  </Button>
                </Stack>
              </Box>
            )}

            {tab === 0 && authMode === 'FORGOT_RESET' && (
              <Box component="form" onSubmit={handleResetPassword}>
                <Stack spacing={2}>
                  <TextField
                    label="Registered email or phone number"
                    value={resetIdentifier}
                    onChange={(e) => setResetIdentifier(e.target.value)}
                    required
                    fullWidth
                    sx={fieldSx}
                  />
                  <TextField
                    label="Reset code / OTP"
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value)}
                    required
                    fullWidth
                    sx={fieldSx}
                  />
                  <TextField
                    label="New password (minimum 6 characters)"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    fullWidth
                    autoComplete="new-password"
                    sx={fieldSx}
                  />
                  <TextField
                    label="Confirm new password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    fullWidth
                    autoComplete="new-password"
                    sx={fieldSx}
                  />
                  <Button type="submit" variant="contained" size="large" disabled={submitting} sx={primaryButtonSx}>
                    {submitting ? 'Resetting password...' : 'Reset password'}
                  </Button>
                  <Button type="button" color="inherit" onClick={() => { setError(''); setSuccessMsg(''); setAuthMode('LOGIN'); }} sx={secondaryButtonSx}>
                    Back to sign in
                  </Button>
                </Stack>
              </Box>
            )}

            {tab === 1 && (
              <Box component="form" onSubmit={handleRegister}>
                <Stack spacing={2}>
                  <TextField
                    label="Full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    fullWidth
                    autoComplete="name"
                    sx={fieldSx}
                  />
                  <TextField
                    label="Email address"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    fullWidth
                    autoComplete="email"
                    sx={fieldSx}
                  />
                  <TextField
                    label="Phone number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    fullWidth
                    autoComplete="tel"
                    sx={fieldSx}
                  />
                  <TextField
                    label="Password (minimum 6 characters)"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    fullWidth
                    autoComplete="new-password"
                    sx={fieldSx}
                  />
                  <TextField
                    select
                    label="Account type"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    fullWidth
                    sx={fieldSx}
                  >
                    <MenuItem value="CUSTOMER">Customer</MenuItem>
                    <MenuItem value="PARTNER">Service partner</MenuItem>
                  </TextField>

                  {role === 'PARTNER' && (
                    <>
                      <Box sx={{ pt: 0.5 }}>
                        <Typography variant="subtitle2" sx={{ color: '#334155', fontWeight: 800, mb: 0.5 }}>
                          Partner details
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Tell us which service you provide and where you operate.
                        </Typography>
                      </Box>
                      <TextField
                        select
                        label="Primary service category"
                        value={skill}
                        onChange={(e) => setSkill(e.target.value)}
                        required
                        fullWidth
                        sx={fieldSx}
                      >
                        {PARTNER_CATEGORIES.map((cat) => (
                          <MenuItem key={cat} value={cat}>{cat}</MenuItem>
                        ))}
                      </TextField>
                      <TextField
                        select
                        label="Service zone"
                        value={zoneId}
                        onChange={(e) => setZoneId(e.target.value)}
                        required
                        fullWidth
                        helperText={zones.length === 0 ? 'No active zones loaded yet' : 'Select your operating zone'}
                        sx={fieldSx}
                      >
                        {zones.map((z) => (
                          <MenuItem key={z.id} value={z.id}>
                            {z.zone_name} ({z.city})
                          </MenuItem>
                        ))}
                      </TextField>
                      <TextField
                        label="Experience (years)"
                        type="number"
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                        inputProps={{ min: 0, max: 50 }}
                        fullWidth
                        sx={fieldSx}
                      />
                    </>
                  )}

                  <Button type="submit" variant="contained" size="large" disabled={submitting} sx={{ ...primaryButtonSx, mt: 1 }}>
                    {submitting ? 'Creating account...' : 'Create account'}
                  </Button>
                </Stack>
              </Box>
            )}
          </Box>
        </Paper>
        <Typography
          variant="caption"
          sx={{ display: 'block', textAlign: 'center', color: '#94a3b8', mt: 2.5, px: 1 }}
        >
          By continuing, you agree to use UrbanService responsibly.
        </Typography>
       </Container>
    </Box>
  </Dialog>
  );

}

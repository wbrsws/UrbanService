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
} from '@mui/material';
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

export default function LoginPage({ onAuthSuccess }) {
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

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Paper variant="outlined" sx={{ p: 4, borderRadius: 2 }}>
        <Typography variant="h5" fontWeight={700} gutterBottom>
          UrbanService Account
        </Typography>
        <Typography variant="body2" color="text.secondary" mb={3}>
          Sign in as a Customer, Service Partner, or Admin.
        </Typography>

        <Tabs
          value={tab}
          onChange={(_, v) => {
            setTab(v);
            setError('');
            setSuccessMsg('');
            if (v === 0) setAuthMode('LOGIN');
          }}
          sx={{ mb: 3 }}
        >
          <Tab label="Login" />
          <Tab label="Create Account" />
        </Tabs>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {successMsg && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {successMsg}
          </Alert>
        )}

        {tab === 0 && authMode === 'LOGIN' && (
          <Box component="form" onSubmit={handleLogin}>
            <Stack spacing={2}>
              <TextField
                label="Email or Phone Number"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                fullWidth
              />
              <TextField
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                fullWidth
              />

              <Box display="flex" justifyContent="flex-end">
                <Link
                  component="button"
                  type="button"
                  variant="body2"
                  underline="hover"
                  onClick={() => {
                    setError('');
                    setSuccessMsg('');
                    setResetIdentifier(identifier);
                    setAuthMode('FORGOT_REQUEST');
                  }}
                >
                  Forgot password?
                </Link>
              </Box>

              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={submitting}
              >
                {submitting ? 'Signing in...' : 'Login'}
              </Button>
            </Stack>
          </Box>
        )}

        {tab === 0 && authMode === 'FORGOT_REQUEST' && (
          <Box component="form" onSubmit={handleRequestReset}>
            <Stack spacing={2}>
              <Typography variant="body2" color="text.secondary">
                Enter your registered email or phone number to receive a reset
                code.
              </Typography>
              <TextField
                label="Registered Email or Phone Number"
                value={resetIdentifier}
                onChange={(e) => setResetIdentifier(e.target.value)}
                required
                fullWidth
              />
              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={submitting}
              >
                {submitting ? 'Sending code...' : 'Send Reset Code'}
              </Button>
              <Button
                type="button"
                variant="text"
                onClick={() => {
                  setError('');
                  setSuccessMsg('');
                  setAuthMode('LOGIN');
                }}
              >
                Back to Login
              </Button>
            </Stack>
          </Box>
        )}

        {tab === 0 && authMode === 'FORGOT_RESET' && (
          <Box component="form" onSubmit={handleResetPassword}>
            <Stack spacing={2}>
              <TextField
                label="Registered Email or Phone Number"
                value={resetIdentifier}
                onChange={(e) => setResetIdentifier(e.target.value)}
                required
                fullWidth
              />
              <TextField
                label="Reset Code / OTP"
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value)}
                required
                fullWidth
              />
              <TextField
                label="New Password (min 6 characters)"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                fullWidth
              />
              <TextField
                label="Confirm New Password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                fullWidth
              />
              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={submitting}
              >
                {submitting ? 'Resetting password...' : 'Reset Password'}
              </Button>
              <Button
                type="button"
                variant="text"
                onClick={() => {
                  setError('');
                  setSuccessMsg('');
                  setAuthMode('LOGIN');
                }}
              >
                Back to Login
              </Button>
            </Stack>
          </Box>
        )}

        {tab === 1 && (
          <Box component="form" onSubmit={handleRegister}>
            <Stack spacing={2}>
              <TextField
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                fullWidth
              />
              <TextField
                label="Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                fullWidth
              />
              <TextField
                label="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                fullWidth
              />
              <TextField
                label="Password (min 6 characters)"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                fullWidth
              />
              <TextField
                select
                label="Account Role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                fullWidth
              >
                <MenuItem value="CUSTOMER">Customer</MenuItem>
                <MenuItem value="PARTNER">Service Partner</MenuItem>
              </TextField>

              {role === 'PARTNER' && (
                <>
                  <TextField
                    select
                    label="Primary Service Category"
                    value={skill}
                    onChange={(e) => setSkill(e.target.value)}
                    required
                    fullWidth
                  >
                    {PARTNER_CATEGORIES.map((cat) => (
                      <MenuItem key={cat} value={cat}>
                        {cat}
                      </MenuItem>
                    ))}
                  </TextField>

                  <TextField
                    select
                    label="Service Zone"
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                    required
                    fullWidth
                    helperText={
                      zones.length === 0
                        ? 'No active zones loaded yet'
                        : 'Select your operating zone'
                    }
                  >
                    {zones.map((z) => (
                      <MenuItem key={z.id} value={z.id}>
                        {z.zone_name} ({z.city})
                      </MenuItem>
                    ))}
                  </TextField>

                  <TextField
                    label="Experience (Years)"
                    type="number"
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    inputProps={{ min: 0, max: 50 }}
                    fullWidth
                  />
                </>
              )}

              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={submitting}
              >
                {submitting ? 'Creating Account...' : 'Register'}
              </Button>
            </Stack>
          </Box>
        )}
      </Paper>
    </Container>
  );
}
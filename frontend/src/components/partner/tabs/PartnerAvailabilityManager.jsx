import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import EditCalendarRoundedIcon from '@mui/icons-material/EditCalendarRounded';
import FreeBreakfastRoundedIcon from '@mui/icons-material/FreeBreakfastRounded';
import axiosClient from '../../../api/axiosClient';

const WEEKDAYS = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
  { value: 0, label: 'Sunday', short: 'Sun' },
];


const COLORS = {
  // Indigo + Purple theme aligned with the Partner Dashboard.
  navy: '#17172F',
  blue: '#4338CA',
  blueSoft: '#F1EDFF',
  purple: '#8B5CF6',
  purpleSoft: '#F5F3FF',
  green: '#15803D',
  greenSoft: '#ECFDF3',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  amber: '#B45309',
  amberSoft: '#FFF7ED',
  border: '#E7E3F2',
  muted: '#69677D',
  surface: '#FAF9FF',
};


const cardSx = {
  border: `1px solid ${COLORS.border}`,
  borderRadius: 3,
  boxShadow: '0 8px 28px rgba(38,32,111,0.07)',
  bgcolor: '#fff',
};

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatTimeLabel(value) {
  if (!value) return '';
  const [hours, minutes] = value.split(':').map(Number);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

function getTimeOptions(currentValue) {
  const values = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += 30) {
    values.push(
      `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
    );
  }
  if (currentValue && !values.includes(currentValue)) {
    values.push(currentValue);
    values.sort((a, b) => a.localeCompare(b));
  }
  return values;
}

function TimeSelect({ label, value, onChange, disabled = false }) {
  return (
    <FormControl fullWidth size="small" disabled={disabled}>
      <InputLabel>{label}</InputLabel>
      <Select
        label={label}
        value={value || ''}
        onChange={(event) => onChange(event.target.value)}
        sx={{
          borderRadius: 2,
          bgcolor: disabled ? '#F1F4F8' : '#fff',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.border },
        }}
      >
        {getTimeOptions(value).map((time) => (
          <MenuItem key={time} value={time}>
            {formatTimeLabel(time)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

function SectionHeading({ eyebrow, title, description, action }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="space-between"
      spacing={{ xs: 0.5, sm: 1.5 }}
      sx={{
        width: '100%',
        minWidth: 0,
        flexWrap: 'nowrap',
      }}
    >
      {/* LEFT: Heading */}
      <Box sx={{ flex: '1 1 auto', minWidth: 0 }}>
        {eyebrow && (
          <Typography
            sx={{
              color: COLORS.blue,
              fontSize: { xs: 8, sm: 11 },
              fontWeight: 800,
              letterSpacing: { xs: 0.5, sm: 1.1 },
              textTransform: 'uppercase',
              mb: 0.35,
              whiteSpace: 'nowrap',
            }}
          >
            {eyebrow}
          </Typography>
        )}

        <Typography
          sx={{
            color: COLORS.navy,
            fontWeight: 800,
            fontSize: { xs: 13, sm: 20 },
            lineHeight: 1.25,
            whiteSpace: 'nowrap',
          }}
        >
          {title}
        </Typography>

        {description && (
          <Typography
            sx={{
              color: COLORS.muted,
              fontSize: 11,
              mt: 0.3,
              lineHeight: 1.45,
            }}
          >
            {description}
          </Typography>
        )}
      </Box>

      {/* RIGHT: Saved Status */}
      {action && (
        <Box
          sx={{
            flex: '0 0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
          }}
        >
          {action}
        </Box>
      )}
    </Stack>
  );
}

function StatCard({ icon, label, value, mobileValue, caption, mobileCaption, tone = 'blue', sx: cardOverrideSx = {}, valueSx = {} }) {
  const tones = {
    blue: { bg: COLORS.blueSoft, color: COLORS.blue },
    green: { bg: COLORS.greenSoft, color: COLORS.green },
    amber: { bg: COLORS.amberSoft, color: COLORS.amber },
  };
  const selected = tones[tone];
  return (
    <Paper
      elevation={0}
      sx={{
        ...cardSx,
        p: { xs: 0.9, sm: 2 },
        height: '100%',
        minWidth: 0,
        ...cardOverrideSx,
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 0.8, sm: 1.4 }}
        sx={{
          alignItems: { xs: 'flex-start', sm: 'center' },
          minWidth: 0,
        }}
      >
        <Box
          sx={{
            width: { xs: 30, sm: 42 },
            height: { xs: 30, sm: 42 },
            borderRadius: 2.2,
            bgcolor: selected.bg,
            color: selected.color,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          {icon}
        </Box>
        <Box sx={{ minWidth: 0, width: '100%' }}>
          <Typography sx={{ color: COLORS.muted, fontSize: { xs: 8.5, sm: 12 }, fontWeight: 600 }}>
            {label}
          </Typography>
          <Typography
            sx={{
              color: COLORS.navy,
              fontSize: { xs: '10px', sm: '14px' },
              fontWeight: 800,
              lineHeight: 1.3,
              whiteSpace: 'nowrap',
              overflowWrap: 'normal',
              ...valueSx,
            }}
          >
            {mobileValue ? (
            <>
              <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                {mobileValue}
              </Box>
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                {value}
              </Box>
            </>
          ) : (
            value
          )}
          </Typography>
          <Typography
            sx={{
              color: COLORS.muted,
              fontSize: { xs: 8.5, sm: 11.5 },
              lineHeight: 1.35,
              whiteSpace: { xs: 'nowrap', sm: 'normal' },
              letterSpacing: { xs: -0.15, sm: 'normal' },
              overflow: 'hidden',
              textOverflow: 'clip',
            }}
          >
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
              {caption}
            </Box>
            <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
              {mobileCaption ?? caption}
            </Box>
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
}

export default function PartnerAvailabilityManager({ partnerId }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const [schedule, setSchedule] = useState(
    WEEKDAYS.map((day) => ({
      day_of_week: day.value,
      is_working: day.value >= 1 && day.value <= 6,
      start_time: '09:00',
      end_time: '18:00',
    }))
  );
  const [exceptions, setExceptions] = useState([]);
  const [loadingSchedule, setLoadingSchedule] = useState(true);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [scheduleSaved, setScheduleSaved] = useState(false);
  const [scheduleDirty, setScheduleDirty] = useState(false);
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [exceptionsDialogOpen, setExceptionsDialogOpen] = useState(false);
  const [savingException, setSavingException] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');
  const [availabilityMessage, setAvailabilityMessage] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deletingExceptionId, setDeletingExceptionId] = useState(null);
  const [exceptionForm, setExceptionForm] = useState({
    exception_date: localDateString(new Date()),
    exception_type: 'BLOCK',
    is_full_day: false,
    start_time: '14:00',
    end_time: '18:00',
    reason: '',
  });

  const loadAvailability = useCallback(async () => {
    setLoadingSchedule(true);
    setAvailabilityError('');
    try {
      const today = new Date();
      const until = new Date();
      until.setDate(until.getDate() + 90);

      const [scheduleResponse, exceptionResponse] = await Promise.all([
        axiosClient.get('/partners/me/weekly-schedule', { params: { partnerId } }),
        axiosClient.get('/partners/me/date-overrides', {
          params: {
            partnerId,
            from: localDateString(today),
            to: localDateString(until),
          },
        }),
      ]);

      const savedRows = scheduleResponse.data?.schedule || [];
      setScheduleSaved(savedRows.length > 0);
      setScheduleDirty(false);

      if (savedRows.length) {
        const byDay = new Map(savedRows.map((row) => [Number(row.day_of_week), row]));
        setSchedule(
          WEEKDAYS.map((day) => {
            const saved = byDay.get(day.value);
            return saved
              ? {
                  day_of_week: day.value,
                  is_working: Boolean(saved.is_working),
                  start_time: saved.start_time || '09:00',
                  end_time: saved.end_time || '18:00',
                }
              : {
                  day_of_week: day.value,
                  is_working: false,
                  start_time: '09:00',
                  end_time: '18:00',
                };
          })
        );
      }
      setExceptions(exceptionResponse.data?.exceptions || []);
    } catch (err) {
      setAvailabilityError(
        err.response?.data?.error || 'Unable to load your availability schedule.'
      );
    } finally {
      setLoadingSchedule(false);
    }
  }, [partnerId]);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  const workingDays = useMemo(
    () => schedule.filter((day) => day.is_working),
    [schedule]
  );

  const commonHours = useMemo(() => {
    if (!workingDays.length) return 'Not configured';
    const first = workingDays[0];
    const same = workingDays.every(
      (day) => day.start_time === first.start_time && day.end_time === first.end_time
    );
    return same
      ? `${formatTimeLabel(first.start_time)} – ${formatTimeLabel(first.end_time)}`
      : 'Varies by day';
  }, [workingDays]);

  const commonHoursCompact = useMemo(() => {
    if (!workingDays.length) return 'Not set';
    const first = workingDays[0];
    const same = workingDays.every(
      (day) => day.start_time === first.start_time && day.end_time === first.end_time
    );
    if (!same) return 'Varies';
    const compactTime = (time) =>
      formatTimeLabel(time).replace(':00', '').replace(/\\s+/g, '');
    return `${compactTime(first.start_time)}–${compactTime(first.end_time)}`;
  }, [workingDays]);

  const workingDayNames = workingDays
    .map((day) => WEEKDAYS.find((item) => item.value === day.day_of_week)?.short)
    .filter(Boolean);

  const updateDay = (dayOfWeek, field, value) => {
    setScheduleDirty(true);
    setSchedule((current) =>
      current.map((day) =>
        day.day_of_week === dayOfWeek ? { ...day, [field]: value } : day
      )
    );
  };

  const saveSchedule = async () => {
    setSavingSchedule(true);
    setAvailabilityError('');
    setAvailabilityMessage('');
    try {
      await axiosClient.put('/partners/me/weekly-schedule', { partnerId, schedule });
      setScheduleSaved(true);
      setScheduleDirty(false);
      setAvailabilityMessage('Your weekly working schedule has been saved.');
      setScheduleDialogOpen(false);
      await loadAvailability();
      return true;
    } catch (err) {
      setAvailabilityError(err.response?.data?.error || 'Unable to save weekly schedule.');

      // Close the editor on a booking conflict so the error is visible
      // in the main availability panel, outside the dialog.
      if (err.response?.status === 409) {
        setScheduleDialogOpen(false);
      }

      return false;
    } finally {
      setSavingSchedule(false);
    }
  };

  const createException = async () => {
    setSavingException(true);
    setAvailabilityError('');
    setAvailabilityMessage('');
    try {
      await axiosClient.post('/partners/me/date-overrides', {
        partnerId,
        ...exceptionForm,
      });
      setDialogOpen(false);
      setExceptionForm({
        exception_date: localDateString(new Date()),
        exception_type: 'BLOCK',
        is_full_day: false,
        start_time: '14:00',
        end_time: '18:00',
        reason: '',
      });
      setAvailabilityMessage(
        exceptionForm.exception_type === 'BLOCK'
          ? 'Unavailable time saved.'
          : 'Additional working time saved.'
      );
      await loadAvailability();
    } catch (err) {
      setAvailabilityError(
        err.response?.data?.error || 'Unable to save date-specific availability.'
      );

      // Close the Add Date Override dialog on a booking conflict.
      // The conflict message remains visible in the main availability panel.
      if (err.response?.status === 409) {
        setDialogOpen(false);
      }
    } finally {
      setSavingException(false);
    }
  };

  const deleteException = async (id) => {
    setDeletingExceptionId(id);
    setAvailabilityError('');
    setAvailabilityMessage('');
    try {
      await axiosClient.delete(`/partners/me/date-overrides/${id}`, {
        params: { partnerId },
      });
      setAvailabilityMessage('Date-specific availability removed.');
      await loadAvailability();
    } catch (err) {
      setAvailabilityError(
        err.response?.data?.error || 'Unable to remove this availability entry.'
      );
    } finally {
      setDeletingExceptionId(null);
    }
  };

  const formatExceptionDate = (value) => {
    if (!value) return '';
    const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const openAddOverride = () => {
    setExceptionsDialogOpen(false);
    setDialogOpen(true);
  };

  const overrideIsValid =
    Boolean(exceptionForm.exception_date) &&
    (exceptionForm.is_full_day ||
      (Boolean(exceptionForm.start_time) &&
        Boolean(exceptionForm.end_time) &&
        exceptionForm.start_time < exceptionForm.end_time));

  return (
    <Box
      sx={{
        width: '100%',
        minWidth: 0,
        pb: { xs: 'env(safe-area-inset-bottom, 0px)', sm: 0 },
      }}
    >
      <Paper
        elevation={0}
        sx={{
          ...cardSx,
          p: { xs: 1.2, sm: 3 },
          overflow: 'hidden',
          position: 'relative',
          '&::before': {
            content: '""',
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 4,
            background: 'linear-gradient(90deg, #4338CA 0%, #8B5CF6 55%, #C4B5FD 100%)',
          },
        }}
      >
        <Stack spacing={{ xs: 1.7, sm: 2.5 }}>
          <SectionHeading
            eyebrow="Partner workspace / Availability"
            title="My Working Schedule"
            //description="Set your regular working hours and manage exceptions for specific dates."
            action={
              <Chip
                icon={
                  loadingSchedule ? (
                    <CircularProgress size={13} />
                  ) : scheduleSaved ? (
                    <CheckCircleRoundedIcon />
                  ) : undefined
                }
                label={
                  loadingSchedule
                    ? 'Checking schedule'
                    : scheduleSaved
                      ? 'Schedule saved'
                      : 'Setup required'
                }
                color={loadingSchedule ? 'default' : scheduleSaved ? 'success' : 'warning'}
                variant="outlined"
               sx={{
  height: { xs: 24, sm: 30 },
  flexShrink: 0,
  fontWeight: 700,
  fontSize: { xs: 9, sm: 12 },
  '& .MuiChip-label': {
    px: { xs: 0.7, sm: 1.2 },
  },
  '& .MuiChip-icon': {
    fontSize: { xs: 13, sm: 17 },
    ml: { xs: 0.5, sm: 0.75 },
  },
}}
              />
            }
          />

          {availabilityError && (
            <Alert severity="error" onClose={() => setAvailabilityError('')} sx={{ borderRadius: 2 }}>
              {availabilityError}
            </Alert>
          )}
          {availabilityMessage && (
            <Alert severity="success" onClose={() => setAvailabilityMessage('')} sx={{ borderRadius: 2 }}>
              {availabilityMessage}
            </Alert>
          )}

          {loadingSchedule ? (
            <Box sx={{ py: 7, display: 'grid', placeItems: 'center', gap: 1 }}>
              <CircularProgress size={30} />
              <Typography variant="body2" color="text.secondary">
                Loading your availability…
              </Typography>
            </Box>
          ) : (
            <>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: { xs: 0.65, sm: 1.5 },
                }}
              >
                <StatCard
                  icon={<CalendarMonthRoundedIcon />}
                  label="Working days"
                  value={`${workingDays.length} of 7`}
                  //caption={workingDayNames.length ? workingDayNames.join(' · ') : 'No days selected'}
                  //mobileCaption={workingDays.length === 7 ? 'Mon–Sun' : workingDays.length ? `${workingDays.length} selected` : 'None selected'}
                  tone="blue"
                />
                <StatCard
                  icon={<AccessTimeRoundedIcon />}
                  label="Regular hours"
                  value={commonHours}
                  mobileValue={commonHoursCompact}
                  tone="green"
                  valueSx={{
                    fontSize: { xs: '10px', sm: '14px' },
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                    letterSpacing: { xs: '-0.45px', sm: 'normal' },
                    lineHeight: 1.2,
                  }}
                />
                <StatCard
                  icon={<EditCalendarRoundedIcon />}
                  label="Date overrides"
                  value={exceptions.length}
                  //caption="Changes in the next 90 days"
                  tone="amber"
                  sx={{
                    gridColumn: { xs: '2', sm: 'auto' },
                    gridRow: { xs: '1', sm: 'auto' },
                  }}
                />
              </Box>

              <Paper
                elevation={0}
                sx={{
                  p: { xs: 1.2, sm: 2.2 },
                  borderRadius: 2.5,
                  bgcolor: COLORS.surface,
                  border: `1px solid ${COLORS.border}`,
                }}
              >
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1.5}
                  sx={{
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    justifyContent: 'space-between',
                    minWidth: 0,
                  }}
                >
                  <Box>
                    <Typography sx={{ fontSize: 12, fontWeight: 800, color: COLORS.navy }}>
                      Weekly availability overview
                    </Typography>
                    <Typography sx={{ color: COLORS.muted, fontSize: 11, mt: 0.3 }}>
                      {workingDays.length
                        ? 'These are the days customers can request your services.'
                        : 'Configure your working days to start receiving booking requests.'}
                    </Typography>
                  </Box>
                  {scheduleDirty && (
                    <Chip
                      size="small"
                      color="warning"
                      label="Unsaved changes"
                      sx={{ fontWeight: 700 }}
                    />
                  )}
                </Stack>
                <Box
                  sx={{
                    display: 'flex',
                    flexWrap: 'nowrap',
                    gap: { xs: 0.3, sm: 0.8 },
                    mt: 1.2,
                    width: '100%',
                    minWidth: 0,
                    overflow: 'visible',
                    pb: 0.5,
                  }}
                >
                  {WEEKDAYS.map((weekday) => {
                    const day = schedule.find((item) => item.day_of_week === weekday.value);
                    return (
                      <Chip
                        key={weekday.value}
                        label={weekday.short}
                        size="small"
                        icon={day?.is_working ? <CheckCircleRoundedIcon /> : <FreeBreakfastRoundedIcon />}
                        sx={{
                          height: 26,
                          flex: { xs: '1 1 0', sm: '0 0 auto' },
                          minWidth: 0,
                          maxWidth: { xs: 'none', sm: 'unset' },
                          justifyContent: 'center',
                          px: { xs: 0, sm: 0.4 },
                          fontWeight: 700,
                          fontSize: { xs: 8.5, sm: 12 },
                          bgcolor: day?.is_working ? COLORS.greenSoft : '#EEF1F5',
                          color: day?.is_working ? COLORS.green : '#718096',
                          '& .MuiChip-label': {
                            px: { xs: 0.2, sm: 1 },
                            overflow: 'visible',
                          },
                          '& .MuiChip-icon': {
                            display: { xs: 'none', sm: 'inline-flex' },
                            color: day?.is_working ? COLORS.green : '#94A3B8',
                            fontSize: 16,
                            ml: 0.6,
                          },
                        }}
                      />
                    );
                  })}
                </Box>
                {scheduleDirty && (
                  <Typography sx={{ color: COLORS.amber, fontSize: 12, fontWeight: 600, mt: 1 }}>
                    Remember to save your changes before leaving this page.
                  </Typography>
                )}
              </Paper>

              <Divider sx={{ borderColor: COLORS.border }} />

              <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: { xs: 0.7, sm: 1.2 },
                    width: '100%',
                    mt: 1,
                  }}
                >
                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  startIcon={<EventAvailableOutlinedIcon />}
                  onClick={() => setScheduleDialogOpen(true)}
                  sx={{
                    width: '100%',
                    minWidth: 0,
                    minHeight: { xs: 42, sm: 44 },
                    px: { xs: 0.5, sm: 1.5 },
                    borderRadius: 2,
                    fontSize: { xs: 9, sm: 12 },
                    fontWeight: 800,
                    whiteSpace: 'normal',
                    lineHeight: 1.2,
                    bgcolor: COLORS.blue,
                    color: '#FFFFFF',
                    boxShadow: '0 3px 8px rgba(67,56,202,0.22)',
                    '&:hover': {
                      bgcolor: '#3730A3',
                      boxShadow: '0 5px 12px rgba(67,56,202,0.28)',
                    },
                  }}
                >
                  View / Edit 
                </Button>
                <Button
                  fullWidth
                  variant="outlined"
                  size="large"
                  startIcon={<VisibilityOutlinedIcon />}
                  onClick={() => setExceptionsDialogOpen(true)}
                  sx={{
                    width: '100%',
                    minWidth: 0,
                    minHeight: { xs: 42, sm: 44 },
                    px: { xs: 0.5, sm: 1.5 },
                    borderRadius: 2,
                    fontSize: { xs: 9, sm: 12 },
                    fontWeight: 800,
                    whiteSpace: 'normal',
                    lineHeight: 1.2,
                    bgcolor: COLORS.purple,
                    color: '#FFFFFF',
                    boxShadow: '0 3px 8px rgba(139,92,246,0.22)',
                    '&:hover': {
                      bgcolor: '#7C3AED',
                      boxShadow: '0 5px 12px rgba(139,92,246,0.28)',
                    },
                  }}
                >
                  View Overrides
                </Button>
            <Button
  fullWidth
  // variant="outlined"
  size="large"
  startIcon={<AddRoundedIcon />}
  onClick={() => setDialogOpen(true)}
  sx={{
    width: '100%',
    minWidth: 0,
    minHeight: { xs: 42, sm: 44 },
    px: { xs: 0.5, sm: 1.5 },
    borderRadius: 2,
    fontSize: { xs: 9, sm: 12 },
    fontWeight: 800,
    whiteSpace: 'normal',
    lineHeight: 1.2,
    bgcolor: COLORS.blue,
    color: '#FFFFFF',
    boxShadow: '0 3px 8px rgba(67,56,202,0.22)',
    '&:hover': {
      bgcolor: '#3730A3',
      boxShadow: '0 5px 12px rgba(67,56,202,0.28)',
    },
  }}
>
                  Add Override
                </Button>
              </Box>
            </>
          )}
        </Stack>
      </Paper>

      {/* Weekly schedule editor */}
      <Dialog
        open={scheduleDialogOpen}
        onClose={() => !savingSchedule && setScheduleDialogOpen(false)}
        fullWidth
        maxWidth="md"
        fullScreen={isMobile}
        PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}
      >
        <DialogTitle
          sx={{
            px: { xs: 2, sm: 3 },
            pt: { xs: 'calc(16px + env(safe-area-inset-top, 0px))', sm: 2.2 },
            pb: 2,
          }}
        >
          <Stack direction="row" spacing={1.2} sx={{ alignItems: "center", minWidth: 0 }}>
            <Box sx={{ bgcolor: COLORS.blueSoft, color: COLORS.blue, p: 1, borderRadius: 2, display: 'grid' }}>
              <EventAvailableOutlinedIcon />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, color: COLORS.navy, fontSize: 16 }}>
                Weekly working schedule
              </Typography>
              <Typography sx={{ color: COLORS.muted, fontSize: 12, fontWeight: 400 }}>
                Your selected hours repeat every week.
              </Typography>
            </Box>
          </Stack>
        </DialogTitle>
        <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: 1.5, bgcolor: '#FAF9FF' }}>
          <Stack spacing={1.5}>
            <Alert severity={scheduleDirty ? 'warning' : scheduleSaved ? 'success' : 'info'} sx={{ borderRadius: 2 }}>
              {scheduleDirty
                ? 'You have unsaved changes. Save your schedule to apply them.'
                : scheduleSaved
                  ? 'Your schedule is saved and repeats every week.'
                  : 'No weekly schedule has been saved yet. Select your working days and hours.'}
            </Alert>

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: 0.8,
              }}
            >
              {WEEKDAYS.map((weekday) => {
                const day = schedule.find((item) => item.day_of_week === weekday.value);
                const isWorking = Boolean(day?.is_working);
                return (
                  <Paper
                    key={weekday.value}
                    elevation={0}
                    sx={{
                      p: { xs: 1.2, sm: 1.7 },
                      borderRadius: 2.5,
                      border: `1px solid ${isWorking ? '#C7EAD5' : COLORS.border}`,
                      bgcolor: isWorking ? '#FBFFFC' : '#fff',
                      transition: 'all .2s ease',
                    }}
                  >
                    <Stack
                      direction="row"
                      sx={{
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        mb: 1,
                      }}
                    >
                      <Stack
                        direction="row"
                        spacing={1}
                        sx={{ alignItems: 'center', minWidth: 0 }}
                      >
                        <Box
                          sx={{
                            width: 30,
                            height: 30,
                            display: 'grid',
                            placeItems: 'center',
                            borderRadius: 2,
                            bgcolor: isWorking ? COLORS.greenSoft : '#F1F4F8',
                            color: isWorking ? COLORS.green : COLORS.muted,
                          }}
                        >
                          {isWorking ? <CheckCircleRoundedIcon fontSize="small" /> : <FreeBreakfastRoundedIcon fontSize="small" />}
                        </Box>
                        <Box>
                          <Typography sx={{ fontWeight: 800, color: COLORS.navy, fontSize: 13 }}>
                            {weekday.label}
                          </Typography>
                          <Typography sx={{ color: isWorking ? COLORS.green : COLORS.muted, fontSize: 10 }}>
                            {isWorking ? 'Working day' : 'Day off'}
                          </Typography>
                        </Box>
                      </Stack>
                      <FormControlLabel
                        sx={{ m: 0 }}
                        control={
                          <Switch
                            size="small"
                            checked={isWorking}
                            onChange={(event) =>
                              updateDay(weekday.value, 'is_working', event.target.checked)
                            }
                          />
                        }
                        label=""
                      />
                    </Stack>

                    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                      <TimeSelect
                        label="Start time"
                        value={day?.start_time || '09:00'}
                        disabled={!isWorking}
                        onChange={(value) => updateDay(weekday.value, 'start_time', value)}
                      />
                      <TimeSelect
                        label="End time"
                        value={day?.end_time || '18:00'}
                        disabled={!isWorking}
                        onChange={(value) => updateDay(weekday.value, 'end_time', value)}
                      />
                    </Box>
                  </Paper>
                );
              })}
            </Box>
            {/*<Typography sx={{ color: COLORS.muted, fontSize: 11 }}>
              Your online/offline status is managed separately. These settings define your regular working hours only.
            </Typography>*/}
          </Stack>
        </DialogContent>
        <DialogActions
          sx={{
            px: { xs: 2, sm: 3 },
            py: 2,
            pb: 'calc(16px + env(safe-area-inset-bottom, 0px))',
            bgcolor: '#fff',
            flexDirection: { xs: 'column-reverse', sm: 'row' },
            gap: 1,
            '& > :not(style) ~ :not(style)': { ml: 0 },
          }}
        >
          <Button
            fullWidth={isMobile}
            onClick={() => setScheduleDialogOpen(false)}
            disabled={savingSchedule}
            sx={{ textTransform: 'none', fontWeight: 700, color: COLORS.muted }}
          >
            Close
          </Button>
          <Button
            fullWidth={isMobile}
            variant="contained"
            onClick={saveSchedule}
            disabled={savingSchedule || !scheduleDirty}
            sx={{ minHeight: 42, px: 3, borderRadius: 2, textTransform: 'none', fontWeight: 700, boxShadow: 'none', bgcolor: COLORS.blue, '&:hover': { bgcolor: '#3730A3' } }}
          >
            {savingSchedule ? <CircularProgress size={19} color="inherit" /> : 'Save weekly schedule'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Saved date overrides */}
      <Dialog
        open={exceptionsDialogOpen}
        onClose={() => setExceptionsDialogOpen(false)}
        fullWidth
        maxWidth="sm"
        fullScreen={isMobile}
        PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}
      >
        <DialogTitle
          sx={{
            px: { xs: 2, sm: 3 },
            pt: { xs: 'calc(16px + env(safe-area-inset-top, 0px))', sm: 2.2 },
            pb: 2,
          }}
        >
          <Stack direction="row" spacing={1.2} sx={{ alignItems: "center", minWidth: 0 }}>
            <Box sx={{ bgcolor: COLORS.amberSoft, color: COLORS.amber, p: 1, borderRadius: 2, display: 'grid' }}>
              <CalendarMonthRoundedIcon />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, color: COLORS.navy, fontSize: 16 }}>
                Date-specific availability
              </Typography>
              <Typography sx={{ color: COLORS.muted, fontSize: 11 }}>
                Your saved changes for the next 90 days
              </Typography>
            </Box>
          </Stack>
        </DialogTitle>
        <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: 2, bgcolor: '#FAF9FF' }}>
          {exceptions.length === 0 ? (
            <Box sx={{ py: 5, textAlign: 'center' }}>
              <Box sx={{ width: 58, height: 58, borderRadius: 3, bgcolor: '#F1F5F9', color: '#64748B', display: 'grid', placeItems: 'center', mx: 'auto', mb: 1.5 }}>
                <CalendarMonthRoundedIcon sx={{ fontSize: 28 }} />
              </Box>
              <Typography sx={{ fontWeight: 800, color: COLORS.navy }}>
                No date overrides yet
              </Typography>
              <Typography sx={{ color: COLORS.muted, fontSize: 13, mt: 0.5 }}>
                Add a date-specific change when you need time off or extra working hours.
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1.2}>
              {exceptions.map((item) => {
                const blocked = item.exception_type === 'BLOCK';
                return (
                  <Paper
                    key={item.id}
                    elevation={0}
                    sx={{ p: { xs: 1.1, sm: 1.6 }, border: `1px solid ${COLORS.border}`, borderRadius: 2.5, bgcolor: '#fff' }}
                  >
                    <Stack
                      direction="row"
                      spacing={0.7}
                      sx={{
                        alignItems: 'center',
                        minWidth: 0,
                        width: '100%',
                      }}
                    >
                      <Typography
                        sx={{
                          color: COLORS.navy,
                          fontWeight: 800,
                          fontSize: { xs: 11, sm: 13 },
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {formatExceptionDate(item.exception_date)}
                      </Typography>
                      <Typography
                        sx={{
                          color: COLORS.muted,
                          fontSize: { xs: 8.5, sm: 12 },
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          minWidth: 0,
                          flex: 1,
                        }}
                      >
                        {item.is_full_day
                          ? 'Full day'
                          : `${formatTimeLabel(item.start_time)} – ${formatTimeLabel(item.end_time)}`}
                      </Typography>
                      <Chip
                        size="small"
                        label={blocked ? 'Unavailable' : 'Extra hours'}
                        sx={{
                          height: 20,
                          flexShrink: 0,
                          '& .MuiChip-label': { px: 0.7 },
                          fontSize: { xs: 9, sm: 10 },
                          fontWeight: 700,
                          bgcolor: blocked ? COLORS.redSoft : COLORS.greenSoft,
                          color: blocked ? COLORS.red : COLORS.green,
                        }}
                      />
                      <Tooltip title="Remove override">
                        <span>
                          <IconButton
                            color="error"
                            size="small"
                            disabled={deletingExceptionId === item.id}
                            onClick={() => deleteException(item.id)}
                            sx={{ bgcolor: COLORS.redSoft, '&:hover': { bgcolor: '#FEE2E2' } }}
                          >
                            {deletingExceptionId === item.id
                              ? <CircularProgress size={17} />
                              : <DeleteOutlineRoundedIcon fontSize="small" />}
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                    {item.reason && (
                      <Typography sx={{ color: '#475569', fontSize: 11, mt: 0.7 }}>
                        {item.reason}
                      </Typography>
                    )}
                  </Paper>
                );
              })}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 2, pb: 'calc(16px + env(safe-area-inset-bottom, 0px))', flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1, '& > :not(style) ~ :not(style)': { ml: 0 } }}>
          <Button fullWidth={isMobile} onClick={() => setExceptionsDialogOpen(false)} sx={{ textTransform: 'none', fontWeight: 700 }}>
            Close
          </Button>
          <Button
            fullWidth={isMobile}
            variant="contained"
            startIcon={<AddRoundedIcon />}
            onClick={openAddOverride}
            sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, boxShadow: 'none', bgcolor: COLORS.blue, '&:hover': { bgcolor: '#3730A3' } }}
          >
            Add date override
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add date override */}
      <Dialog
        open={dialogOpen}
        onClose={() => !savingException && setDialogOpen(false)}
        fullWidth
        maxWidth="xs"
        fullScreen={isMobile}
        PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}
      >
        <DialogTitle
          sx={{
            px: { xs: 2, sm: 3 },
            pt: { xs: 'calc(16px + env(safe-area-inset-top, 0px))', sm: 2.2 },
            pb: 2,
          }}
        >
          <Typography sx={{ fontWeight: 800, color: COLORS.navy, fontSize: 16 }}>
            Add date override
          </Typography>
          <Typography sx={{ color: COLORS.muted, fontSize: 12, mt: 0.4, fontWeight: 400 }}>
            Change your availability for a particular date.
          </Typography>
        </DialogTitle>
        <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2, sm: 2.5 }, overflowY: 'auto' }}>
          <Stack spacing={1.5}>
            <TextField
              fullWidth
              type="date"
              label="Select date"
              value={exceptionForm.exception_date}
              onChange={(event) =>
                setExceptionForm((current) => ({
                  ...current,
                  exception_date: event.target.value,
                }))
              }
              InputLabelProps={{ shrink: true }}
              inputProps={{ min: localDateString(new Date()) }}
              size="small"
            />
            <FormControl fullWidth size="small">
              <InputLabel id="exception-type-label">Change type</InputLabel>
              <Select
                labelId="exception-type-label"
                label="Change type"
                value={exceptionForm.exception_type}
                onChange={(event) =>
                  setExceptionForm((current) => ({
                    ...current,
                    exception_type: event.target.value,
                  }))
                }
              >
                <MenuItem value="BLOCK">Mark as unavailable</MenuItem>
                <MenuItem value="EXTRA">Add extra working hours</MenuItem>
              </Select>
            </FormControl>

            <Paper elevation={0} sx={{ p: 1.2, bgcolor: COLORS.surface, borderRadius: 2, border: `1px solid ${COLORS.border}` }}>
              <FormControlLabel
                sx={{ m: 0 }}
                control={
                  <Switch
                    checked={exceptionForm.is_full_day}
                    onChange={(event) =>
                      setExceptionForm((current) => ({
                        ...current,
                        is_full_day: event.target.checked,
                      }))
                    }
                  />
                }
                label={
                  <Box>
                    <Typography sx={{ fontSize: 12, fontWeight: 700, color: COLORS.navy }}>
                      Apply to the full day
                    </Typography>
                    <Typography sx={{ fontSize: 10, color: COLORS.muted }}>
                      Otherwise, specify a time range below.
                    </Typography>
                  </Box>
                }
              />
            </Paper>

            {!exceptionForm.is_full_day && (
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                <TimeSelect
                  label="From"
                  value={exceptionForm.start_time}
                  onChange={(value) =>
                    setExceptionForm((current) => ({ ...current, start_time: value }))
                  }
                />
                <TimeSelect
                  label="To"
                  value={exceptionForm.end_time}
                  onChange={(value) =>
                    setExceptionForm((current) => ({ ...current, end_time: value }))
                  }
                />
              </Box>
            )}
            {!overrideIsValid && (
              <Typography sx={{ color: COLORS.red, fontSize: 11.5 }}>
                Please select a valid date and ensure the end time is later than the start time.
              </Typography>
            )}
            <TextField
              fullWidth
              size="small"
              label="Reason (optional)"
              placeholder="e.g. Personal commitment"
              value={exceptionForm.reason}
              onChange={(event) =>
                setExceptionForm((current) => ({
                  ...current,
                  reason: event.target.value,
                }))
              }
              inputProps={{ maxLength: 250 }}
              multiline
              minRows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 2, pb: 'calc(16px + env(safe-area-inset-bottom, 0px))', flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1, '& > :not(style) ~ :not(style)': { ml: 0 } }}>
          <Button
            fullWidth={isMobile}
            onClick={() => setDialogOpen(false)}
            disabled={savingException}
            sx={{ textTransform: 'none', fontWeight: 700 }}
          >
            Cancel
          </Button>
          <Button
            fullWidth={isMobile}
            variant="contained"
            onClick={createException}
            disabled={savingException || !overrideIsValid}
            sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, boxShadow: 'none', bgcolor: COLORS.blue, '&:hover': { bgcolor: '#3730A3' } }}
          >
            {savingException ? <CircularProgress size={19} color="inherit" /> : 'Save availability'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

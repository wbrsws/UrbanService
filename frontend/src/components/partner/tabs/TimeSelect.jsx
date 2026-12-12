
import React, { useMemo } from 'react';
import {
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  ListSubheader,
  Box,
  Typography,
} from '@mui/material';
import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded';

const toMinutes = (time) => {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return -1;

  const [hours, minutes] = time.split(':').map(Number);

  if (hours > 23 || minutes > 59) return -1;

  return hours * 60 + minutes;
};

const formatTime = (time) => {
  const totalMinutes = toMinutes(time);

  if (totalMinutes < 0) return time || '';

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 || 12;

  return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
};

const buildOptions = () => {
  const options = [];

  for (let minutes = 0; minutes < 24 * 60; minutes += 30) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    const value =
      `${String(hours).padStart(2, '0')}:` +
      `${String(mins).padStart(2, '0')}`;

    options.push({
      value,
      label: formatTime(value),
      minutes,
    });
  }

  return options;
};

const OPTIONS = buildOptions();

export default function TimeSelect({
  label,
  value,
  onChange,
  disabled = false,
  fullWidth = true,
  size = 'small',
}) {
  const options = useMemo(() => {
    const current = OPTIONS.some((item) => item.value === value);

    if (current || !value) return OPTIONS;

    const minutes = toMinutes(value);

    if (minutes < 0) return OPTIONS;

    return [
      ...OPTIONS,
      {
        value,
        label: formatTime(value),
        minutes,
      },
    ].sort((a, b) => a.minutes - b.minutes);
  }, [value]);

  return (
    <FormControl
      fullWidth={fullWidth}
      size={size}
      disabled={disabled}
      sx={{
        minWidth: 0,
        width: '100%',

        '& .MuiOutlinedInput-root': {
          borderRadius: 2,
          bgcolor: disabled ? 'action.hover' : '#fff',
          minHeight: { xs: 44, sm: 42 },

          transition: 'background-color 0.2s ease, box-shadow 0.2s ease',

          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: 'primary.main',
          },

          '&.Mui-focused': {
            boxShadow: '0 0 0 3px rgba(25, 118, 210, 0.10)',
          },
        },

        '& .MuiSelect-select': {
          display: 'flex',
          alignItems: 'center',
          minWidth: 0,
          gap: 1,
          py: { xs: 1.15, sm: 1 },
          pr: '32px !important',
          fontWeight: 650,
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        },

        '& .MuiInputLabel-root': {
          fontSize: { xs: '0.85rem', sm: '0.9rem' },
        },
      }}
    >
      <InputLabel>{label}</InputLabel>

      <Select
        value={value || ''}
        label={label}
        onChange={(event) => onChange(event.target.value)}
        displayEmpty
        MenuProps={{
          PaperProps: {
            sx: {
              maxHeight: 320,
              minWidth: 150,
              borderRadius: 2,
              mt: 0.5,

              '& .MuiMenuItem-root': {
                minHeight: 46,
                borderRadius: 1,
                mx: 0.6,
                my: 0.2,
                px: 1.5,
                fontSize: { xs: '0.9rem', sm: '0.9rem' },
              },
            },
          },
          MenuListProps: {
            dense: false,
            sx: {
              py: 0.5,
            },
          },
        }}
        renderValue={(selected) => (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              minWidth: 0,
              overflow: 'hidden',
              whiteSpace: 'nowrap',
            }}
          >
            <AccessTimeRoundedIcon
              sx={{
                fontSize: 18,
                flexShrink: 0,
                color: disabled ? 'text.disabled' : 'text.secondary',
              }}
            />

            <Typography
              component="span"
              variant="body2"
              fontWeight={700}
              noWrap
              sx={{
                fontSize: { xs: '0.85rem', sm: '0.875rem' },
                color: disabled ? 'text.disabled' : 'text.primary',
              }}
            >
              {selected ? formatTime(selected) : `Select ${label}`}
            </Typography>
          </Box>
        )}
      >
        <ListSubheader
          sx={{
            bgcolor: 'background.paper',
            color: 'text.secondary',
            fontSize: 11,
            fontWeight: 800,
            lineHeight: '36px',
            textTransform: 'uppercase',
            letterSpacing: 0.6,
          }}
        >
          Select time
        </ListSubheader>

        {options.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            <Typography
              variant="body2"
              sx={{
                fontWeight: value === option.value ? 700 : 500,
                fontSize: { xs: '0.9rem', sm: '0.9rem' },
              }}
            >
              {option.label}
            </Typography>
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}

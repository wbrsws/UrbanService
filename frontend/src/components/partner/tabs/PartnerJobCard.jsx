import React from 'react';

import {
  Paper,
  Stack,
  Box,
  Typography,
  Chip,
  Divider,
  Button,
  CircularProgress,
} from '@mui/material';

import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import WorkOutlineRoundedIcon from '@mui/icons-material/WorkOutlineRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import DirectionsCarOutlinedIcon from '@mui/icons-material/DirectionsCarOutlined';
import NavigationRoundedIcon from '@mui/icons-material/NavigationRounded';

const COLORS = {
  navy: '#17172F',
  blue: '#4338CA',
  blueDark: '#3730A3',
  blueSoft: '#F1EDFF',
  purple: '#8B5CF6',
  purpleSoft: '#F5F3FF',
  green: '#15803D',
  greenSoft: '#ECFDF3',
  amber: '#B45309',
  amberSoft: '#FFF7ED',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  border: '#E7E3F2',
  muted: '#69677D',
  background: '#FAF9FF',
};

const formatMoney = (value) => {
  const amount = Number(value);

  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString(
    'en-IN',
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  )}`;
};

const getStatusDetails = (status) => {
  const statuses = {
    ASSIGNED: {
      label: 'Assigned',
      color: COLORS.blue,
      bg: COLORS.blueSoft,
    },
    EN_ROUTE: {
      label: 'En Route',
      color: '#6D28D9',
      bg: '#E0F2FE',
    },
    IN_PROGRESS: {
      label: 'In Progress',
      color: COLORS.amber,
      bg: COLORS.amberSoft,
    },
    COMPLETED: {
      label: 'Completed',
      color: COLORS.green,
      bg: COLORS.greenSoft,
    },
    CANCELLED: {
      label: 'Cancelled',
      color: COLORS.red,
      bg: COLORS.redSoft,
    },
  };

  return statuses[status] || {
    label: String(status || 'UNKNOWN')
      .replaceAll('_', ' ')
      .toLowerCase()
      .replace(/\b\w/g, (char) => char.toUpperCase()),
    color: COLORS.muted,
    bg: '#F1F5F9',
  };
};

function DetailRow({ icon, label, children, action }) {
  return (
    <Stack
      direction="row"
      spacing={1}
      alignItems="flex-start"
      sx={{ minWidth: 0 }}
    >
      <Box
        sx={{
          width: 32,
          height: 32,
          flexShrink: 0,
          display: 'grid',
          placeItems: 'center',
          borderRadius: 2,
          bgcolor: COLORS.blueSoft,
          color: COLORS.muted,
        }}
      >
        {icon}
      </Box>

      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography
          sx={{
            color: COLORS.muted,
            fontSize: 10,
            fontWeight: 700,
            mb: 0.35,
          }}
        >
          {label}
        </Typography>

        {children}
      </Box>

      {action}
    </Stack>
  );
}

function InfoCard({ icon, label, value }) {
  return (
    <Box
      sx={{
        p: { xs: 1, sm: 1.4 },
        minWidth: 0,
        borderRadius: 2.5,
        border: `1px solid ${COLORS.border}`,
        bgcolor: COLORS.background,
      }}
    >
      <Stack direction="row" spacing={0.7} alignItems="center">
        {icon}

        <Typography
          sx={{
            color: COLORS.muted,
            fontSize: 10,
            fontWeight: 700,
          }}
        >
          {label}
        </Typography>
      </Stack>

      <Typography
        sx={{
          color: COLORS.navy,
          fontSize: { xs: 11, sm: 13 },
          fontWeight: 800,
          mt: 0.8,
          lineHeight: 1.4,
          overflowWrap: 'anywhere',
        }}
      >
        {value || 'Not specified'}
      </Typography>
    </Box>
  );
}

function SectionHeading({ children }) {
  return (
    <Typography
      sx={{
        color: COLORS.muted,
        fontSize: 10.5,
        fontWeight: 800,
        letterSpacing: 0.9,
        textTransform: 'uppercase',
        mb: 1.2,
      }}
    >
      {children}
    </Typography>
  );
}

export default function PartnerJobCard({
  job,
  jobs = [],
  updatingJobId,
  onAdvanceStatus,
  onComplete,
  onSelectJob,
}) {
  const qty = Number(job.quantity) || 1;

  const isCompleted = job.status === 'COMPLETED';
  const isCancelled = job.status === 'CANCELLED';
  const isUpdating = updatingJobId === job.id;

  const status = getStatusDetails(job.status);

  const canMarkEnRoute = job.status === 'ASSIGNED';
  const canStartJob = job.status === 'EN_ROUTE';
  const canComplete = job.status === 'IN_PROGRESS';

  const otherActiveJobs = (Array.isArray(jobs) ? jobs : []).filter(
    (item) =>
      item &&
      item.id !== job.id &&
      item.status !== 'COMPLETED' &&
      item.status !== 'CANCELLED'
  );

  const hasCoordinates =
    job.customer_lat != null &&
    job.customer_lng != null &&
    Number.isFinite(Number(job.customer_lat)) &&
    Number.isFinite(Number(job.customer_lng));

  const mapsUrl = hasCoordinates
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
        `${job.customer_lat},${job.customer_lng}`
      )}&travelmode=driving`
    : null;

  return (
    <Paper
      variant="outlined"
      sx={{
        width: '100%',
        minWidth: 0,
        overflow: 'hidden',
        borderRadius: { xs: 3, sm: 3.5 },
        border: `1px solid ${COLORS.border}`,
        borderTop: `4px solid ${status.color}`,
        bgcolor: '#FFFFFF',
        boxShadow: '0 6px 22px rgba(38,32,111,0.07)',
        transition: 'box-shadow .2s ease, transform .2s ease',

        '&:hover': {
          boxShadow: '0 10px 28px rgba(38,32,111,0.12)',
          transform: { xs: 'none', sm: 'translateY(-2px)' },
        },
      }}
    >
      <Stack spacing={0}>
        {/* CURRENT BOOKING HEADER */}
        <Box
          sx={{
            px: { xs: 1.3, sm: 2.3 },
            py: { xs: 1.3, sm: 2 },
            bgcolor: '#FFFFFF',
          }}
        >
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="flex-start"
            spacing={1.2}
          >
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Stack
                direction="row"
                alignItems="center"
                spacing={0.8}
                sx={{ mb: 0.8 }}
              >
                <Box
                  sx={{
                    width: 28,
                    height: 28,
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: 2,
                    bgcolor: COLORS.blueSoft,
                    color: COLORS.blue,
                  }}
                >
                  <WorkOutlineRoundedIcon fontSize="small" />
                </Box>

                <Typography
                  sx={{
                    color: COLORS.muted,
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: 0.9,
                    textTransform: 'uppercase',
                  }}
                >
                  Service Booking
                </Typography>
              </Stack>

              <Typography
                sx={{
                  color: COLORS.navy,
                  fontSize: { xs: 14, sm: 19 },
                  fontWeight: 850,
                  lineHeight: 1.35,
                  overflowWrap: 'anywhere',
                }}
              >
                {job.service_title}
                {qty > 1 ? ` × ${qty}` : ''}
              </Typography>

              <Typography
                sx={{
                  color: COLORS.muted,
                  fontSize: 10,
                  mt: 0.5,
                  fontWeight: 600,
                }}
              >
                Booking ID: {job.booking_code}
              </Typography>
            </Box>

            <Chip
              label={status.label}
              size="small"
              sx={{
                flexShrink: 0,
                height: 24,
                borderRadius: 2,
                bgcolor: status.bg,
                color: status.color,
                fontSize: 9.5,
                fontWeight: 800,
                border: `1px solid ${status.color}25`,
                '& .MuiChip-label': {
                  px: 1.2,
                },
              }}
            />
          </Stack>
        </Box>

        <Divider sx={{ borderColor: COLORS.border }} />

        {/* CUSTOMER INFORMATION */}
        <Box sx={{ px: { xs: 1.3, sm: 2.3 }, py: 1.5 }}>
          <SectionHeading>Customer information</SectionHeading>

          <Stack spacing={1.5}>
            <DetailRow
              icon={<PersonOutlineRoundedIcon fontSize="small" />}
              label="Customer name"
            >
              <Typography
                sx={{
                  color: COLORS.navy,
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                {job.customer_name || 'Customer'}
              </Typography>
            </DetailRow>

            {job.customer_phone && (
              <DetailRow
                icon={<PhoneOutlinedIcon fontSize="small" />}
                label="Contact number"
              >
                <Typography
                  component="a"
                  href={`tel:${job.customer_phone}`}
                  sx={{
                    color: COLORS.blue,
                    fontSize: 12,
                    fontWeight: 800,
                    textDecoration: 'none',
                    '&:hover': {
                      textDecoration: 'underline',
                    },
                  }}
                >
                  {job.customer_phone}
                </Typography>
              </DetailRow>
            )}

            <DetailRow
              icon={<LocationOnOutlinedIcon fontSize="small" />}
              label="Service address"
            >
              <Typography
                sx={{
                  color: COLORS.navy,
                  fontSize: 10.5,
                  fontWeight: 650,
                  lineHeight: 1.45,
                  overflowWrap: 'anywhere',
                }}
              >
                {job.address_line || 'Address unavailable'}
              </Typography>

              {job.zone_name && (
                <Typography
                  sx={{
                    color: COLORS.muted,
                    fontSize: 11,
                    mt: 0.4,
                  }}
                >
                  {job.zone_name}
                </Typography>
              )}
            </DetailRow>
          </Stack>
        </Box>

        <Divider sx={{ borderColor: COLORS.border }} />

        {/* SERVICE SCHEDULE */}
        <Box sx={{ px: { xs: 1.3, sm: 2.3 }, py: 1.5 }}>
          <SectionHeading>Service schedule</SectionHeading>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 0.8,
            }}
          >
            <InfoCard
              icon={
                <CalendarMonthOutlinedIcon
                  sx={{ color: COLORS.blue, fontSize: 17 }}
                />
              }
              label="Service date"
              value={job.scheduled_date}
            />

            <InfoCard
              icon={
                <AccessTimeOutlinedIcon
                  sx={{ color: COLORS.blue, fontSize: 17 }}
                />
              }
              label="Time slot"
              value={job.scheduled_slot}
            />
          </Box>
        </Box>

        <Divider sx={{ borderColor: COLORS.border }} />

        {/* PAYMENT SUMMARY */}
        <Box sx={{ px: { xs: 1.3, sm: 2.3 }, py: 1.5 }}>
          <Box
            sx={{
              p: { xs: 1.2, sm: 1.8 },
              borderRadius: 2.8,
              border: `1px solid ${COLORS.border}`,
              bgcolor: COLORS.background,
            }}
          >
            <Stack
              direction="row"
              alignItems="center"
              spacing={0.8}
              sx={{ mb: 1 }}
            >
              <PaymentsOutlinedIcon
                sx={{ color: COLORS.blue, fontSize: 19 }}
              />

              <Typography
                sx={{
                  color: COLORS.navy,
                  fontSize: 10.5,
                  fontWeight: 850,
                  letterSpacing: 0.8,
                }}
              >
                PAYMENT SUMMARY
              </Typography>
            </Stack>

            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              spacing={1}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  sx={{
                    color: COLORS.muted,
                    fontSize: 10.5,
                    fontWeight: 600,
                  }}
                >
                  Gross booking amount
                </Typography>

                <Typography
                  sx={{
                    color: COLORS.navy,
                    fontSize: { xs: 18, sm: 23 },
                    fontWeight: 900,
                    mt: 0.4,
                    letterSpacing: -0.5,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {formatMoney(job.gross_amount)}
                </Typography>
              </Box>

              <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                <Typography
                  sx={{
                    color: COLORS.muted,
                    fontSize: 10,
                    fontWeight: 600,
                  }}
                >
                  Payment method
                </Typography>

                <Typography
                  sx={{
                    color: COLORS.navy,
                    fontSize: 12,
                    fontWeight: 800,
                    mt: 0.5,
                  }}
                >
                  {job.payment_method || 'N/A'}
                </Typography>

                <Typography
                  sx={{
                    color: COLORS.muted,
                    fontSize: 10.5,
                    mt: 0.3,
                  }}
                >
                  {qty} {qty === 1 ? 'unit' : 'units'}
                </Typography>
              </Box>
            </Stack>
          </Box>
        </Box>

        {/* JOB ACTIONS */}
        {!isCompleted && !isCancelled && (
          <>
            <Divider sx={{ borderColor: COLORS.border }} />

            <Box
              sx={{
                px: { xs: 1.3, sm: 2.3 },
                py: 1.5,
                bgcolor: '#FAF9FF',
              }}
            >
              <SectionHeading>Next action</SectionHeading>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr 1fr',
                    sm: 'repeat(2, minmax(0, 1fr))',
                  },
                  gap: 1,
                }}
              >
                {mapsUrl && (
                  <Button
                    fullWidth
                    component="a"
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="outlined"
                    startIcon={<NavigationRoundedIcon />}
                    sx={{
                      minHeight: 40,
                      borderRadius: 2.2,
                      borderColor: '#C7C1E8',
                      color: COLORS.navy,
                      fontSize: 10.5,
                      fontWeight: 800,
                      textTransform: 'none',
                      '&:hover': {
                        borderColor: COLORS.blue,
                        bgcolor: COLORS.blueSoft,
                      },
                    }}
                  >
                    Navigate
                  </Button>
                )}

                {canMarkEnRoute && (
                  <Button
                    fullWidth
                    variant="contained"
                    disabled={isUpdating}
                    onClick={() => onAdvanceStatus(job.id, 'EN_ROUTE')}
                    startIcon={
                      isUpdating ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <DirectionsCarOutlinedIcon />
                      )
                    }
                    sx={{
                      minHeight: 40,
                      borderRadius: 2.2,
                      bgcolor: COLORS.blue,
                      fontSize: 10.5,
                      fontWeight: 800,
                      textTransform: 'none',
                      boxShadow: 'none',
                      '&:hover': {
                        bgcolor: COLORS.blueDark,
                        boxShadow: 'none',
                      },
                    }}
                  >
                    Mark En Route
                  </Button>
                )}

                {canStartJob && (
                  <Button
                    fullWidth
                    variant="contained"
                    disabled={isUpdating}
                    onClick={() => onAdvanceStatus(job.id, 'IN_PROGRESS')}
                    startIcon={
                      isUpdating ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <WorkOutlineRoundedIcon />
                      )
                    }
                    sx={{
                      minHeight: 40,
                      borderRadius: 2.2,
                      bgcolor: COLORS.amber,
                      fontSize: 10.5,
                      fontWeight: 800,
                      textTransform: 'none',
                      boxShadow: 'none',
                      '&:hover': {
                        bgcolor: '#92400E',
                        boxShadow: 'none',
                      },
                    }}
                  >
                    Start Job
                  </Button>
                )}

                {canComplete && (
                  <Button
                    fullWidth
                    variant="contained"
                    color="success"
                    disabled={isUpdating}
                    onClick={() => onComplete(job)}
                    endIcon={
                      isUpdating ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <ArrowForwardRoundedIcon />
                      )
                    }
                    sx={{
                      minHeight: 40,
                      borderRadius: 2.2,
                      fontSize: 10.5,
                      fontWeight: 800,
                      textTransform: 'none',
                      boxShadow: 'none',
                    }}
                  >
                    Complete Job
                  </Button>
                )}
              </Box>
            </Box>
          </>
        )}

        {/* FINAL STATUS */}
        {(isCompleted || isCancelled) && (
          <Box
            sx={{
              mx: { xs: 1.3, sm: 2.3 },
              mb: 1.6,
              p: 1.5,
              borderRadius: 2.5,
              bgcolor: isCompleted ? COLORS.greenSoft : COLORS.redSoft,
              border: `1px solid ${isCompleted ? '#BBF7D0' : '#FECACA'}`,
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <CheckCircleRoundedIcon
                sx={{
                  color: isCompleted ? COLORS.green : COLORS.red,
                  fontSize: 20,
                }}
              />

              <Typography
                sx={{
                  color: isCompleted ? COLORS.green : COLORS.red,
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                {isCompleted
                  ? 'This service has been completed.'
                  : 'This booking has been cancelled.'}
              </Typography>
            </Stack>
          </Box>
        )}

        {/* OTHER ACTIVE ASSIGNED BOOKINGS ONLY */}
        {otherActiveJobs.length > 0 && (
          <>
            <Divider sx={{ borderColor: COLORS.border }} />

            <Box
              sx={{
                px: { xs: 1.3, sm: 2.3 },
                py: 1.5,
                bgcolor: COLORS.background,
              }}
            >
              <SectionHeading>
                Other active bookings ({otherActiveJobs.length})
              </SectionHeading>

              <Stack spacing={1}>
                {otherActiveJobs.map((other) => {
                  const otherStatus = getStatusDetails(other.status);
                  const otherQty = Number(other.quantity) || 1;
                  return (
                    <Box
                      key={other.id}
                      onClick={
                        typeof onSelectJob === 'function'
                          ? () => onSelectJob(other)
                          : undefined
                      }
                      sx={{
                        p: 1.2,
                        borderRadius: 2.2,
                        border: `1px solid ${COLORS.border}`,
                        bgcolor: '#FFFFFF',
                        cursor:
                          typeof onSelectJob === 'function'
                            ? 'pointer'
                            : 'default',
                        '&:hover':
                          typeof onSelectJob === 'function'
                            ? { borderColor: COLORS.blue }
                            : undefined,
                      }}
                    >
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="flex-start"
                        spacing={1}
                      >
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography
                            sx={{
                              color: COLORS.navy,
                              fontSize: 11.5,
                              fontWeight: 800,
                              lineHeight: 1.35,
                            }}
                          >
                            {other.service_title}
                            {otherQty > 1 ? ` × ${otherQty}` : ''}
                          </Typography>
                          <Typography
                            sx={{
                              color: COLORS.muted,
                              fontSize: 10,
                              mt: 0.25,
                            }}
                          >
                            {other.booking_code} • {other.scheduled_date} (
                            {other.scheduled_slot})
                          </Typography>
                          {other.customer_name && (
                            <Typography
                              sx={{
                                color: COLORS.muted,
                                fontSize: 10,
                              }}
                            >
                              {other.customer_name}
                              {other.zone_name ? ` • ${other.zone_name}` : ''}
                            </Typography>
                          )}
                        </Box>

                        <Stack alignItems="flex-end" spacing={0.4}>
                          <Chip
                            label={otherStatus.label}
                            size="small"
                            sx={{
                              height: 20,
                              borderRadius: 1.5,
                              bgcolor: otherStatus.bg,
                              color: otherStatus.color,
                              fontSize: 9,
                              fontWeight: 800,
                            }}
                          />
                          <Typography
                            sx={{
                              color: COLORS.navy,
                              fontSize: 11,
                              fontWeight: 800,
                            }}
                          >
                            {formatMoney(other.gross_amount)}
                          </Typography>
                        </Stack>
                      </Stack>
                    </Box>
                  );
                })}
              </Stack>
            </Box>
          </>
        )}
      </Stack>
    </Paper>
  );
}
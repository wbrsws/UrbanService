
import React, { useState } from 'react';

import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Stack,
  Box,
  IconButton,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Divider,
  Avatar,
  Chip,
  Collapse,
  useMediaQuery,
  useTheme,
} from '@mui/material';

// Icons
import HomeIcon from '@mui/icons-material/Home';
import EventNoteIcon from '@mui/icons-material/EventNote';
import DashboardIcon from '@mui/icons-material/Dashboard';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import LogoutIcon from '@mui/icons-material/Logout';
import LoginIcon from '@mui/icons-material/Login';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import PaymentsIcon from '@mui/icons-material/Payments';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import SupportAgentRoundedIcon from '@mui/icons-material/SupportAgentRounded';

import { useLocation } from '../../context/LocationContext';
//import InstallAppButton from '../AppButton/InstallAppButton';

export default function Navbar({
  user,
  activeView,
  onNavigate,
  onLogout,
}) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState('jobs');

  const {
    zone,
    serviceable,
    setPickerOpen,
    loading,
  } = useLocation();

  // --------------------------------------------------
  // User roles
  // --------------------------------------------------

  const isCustomerOrGuest =
    !user || user.role === 'CUSTOMER';

  const isPartner = user?.role === 'PARTNER';

  const isAdmin = [
    'ADMIN',
    'ZONAL_ADMIN',
  ].includes(user?.role);

  // --------------------------------------------------
  // Location
  // --------------------------------------------------

  const locationLabel = loading
    ? 'Locating...'
    : serviceable && zone
      ? `${zone.zone_name}, ${zone.city}`
      : 'Outside Service Zone';

  // --------------------------------------------------
  // Partner menu configuration
  // --------------------------------------------------

  const partnerMenuGroups = [
    {
      id: 'jobs',
      label: 'JOB MANAGEMENT',
      icon: <AssignmentOutlinedIcon />,
      items: [
        {
          label: 'Current Booking',
          description: 'See current assigned service requests',
          target: 'partner-jobs',
        },
        {
          label: 'Other Bookings',
          description: 'View additional booking requests',
          target: 'partner-other-bookings',
        },
        {
          label: "Today's Dashboard",
          description: 'Track your daily work activities',
          target: 'partner-today-stats',
        },
      ],
    },
    {
      id: 'availability',
      label: 'AVAILABILITY & SCHEDULE',
      icon: <CalendarTodayIcon />,
      items: [
        {
          label: 'Weekly Schedule',
          description: 'Manage your working days and hours',
          target: 'partner-availability',
        },
      ],
    },
    {
      id: 'earnings',
      label: 'SETTLEMENT',
      icon: <PaymentsIcon />,
      items: [
        {
          label: 'Settlement Wallet',
          description: 'View transactions',
          target: 'partner-earnings',
        },
      ],
    },
    {
      id: 'account',
      label: 'ACCOUNT & SETTINGS',
      icon: <SettingsOutlinedIcon />,
      items: [
        {
          label: 'My Profile',
          description: 'Manage your information',
          target: 'partner-account',
        },
      ],
    },
  ];

  // --------------------------------------------------
  // Navigation handlers
  // --------------------------------------------------

  const navigate = (view) => {
    onNavigate?.(view);
    setDrawerOpen(false);
  };

  const navigatePartnerSection = (target) => {
    setDrawerOpen(false);

    const scrollToSection = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const element = document.getElementById(target);

          if (element) {
            element.scrollIntoView({
              behavior: 'smooth',
              block: 'start',
            });
          } else {
            console.warn(
              `[Navbar] Partner section not found: ${target}`
            );
          }
        });
      });
    };

    if (activeView !== 'PARTNER') {
      onNavigate?.('PARTNER');
      window.setTimeout(scrollToSection, 150);
      return;
    }

    scrollToSection();
  };

  const handleBrandClick = () => {
    if (isAdmin) {
      navigate('ADMIN');
    } else if (isPartner) {
      navigate('PARTNER');
    } else {
      navigate('HOME');
    }
  };

  const handleLogout = () => {
    setDrawerOpen(false);
    onLogout?.();
  };

  // --------------------------------------------------
  // Desktop navigation items
  // --------------------------------------------------

  const navItems = isCustomerOrGuest
    ? [
        {
          label: 'Services',
          view: 'HOME',
        },
        {
          label: 'My Bookings',
          view: 'MY_BOOKINGS',
        },
      ]
    : isPartner
      ? [
          {
            label: 'Partner Dashboard',
            view: 'PARTNER',
          },
        ]
      : isAdmin
        ? [
            {
              label: 'Admin Console',
              view: 'ADMIN',
            },
          ]
        : [];

  // --------------------------------------------------
  // Shared location button
  // --------------------------------------------------

  const LocationButton = () => (
    <Button
      onClick={() => setPickerOpen(true)}
      startIcon={<LocationOnIcon />}
      sx={{
        color: 'inherit',
        borderRadius: 2,
        textTransform: 'none',
        minWidth: 0,
        px: 1.2,
        maxWidth: { xs: 155, sm: 220 },
        bgcolor: 'rgba(255,255,255,0.10)',
        '&:hover': {
          bgcolor: 'rgba(255,255,255,0.18)',
        },
      }}
    >
      <Box sx={{ minWidth: 0, textAlign: 'left' }}>
        <Typography
          variant="caption"
          sx={{
            display: 'block',
            opacity: 0.75,
            lineHeight: 1.2,
          }}
        >
          Delivering to
        </Typography>

        <Typography
          variant="body2"
          fontWeight={600}
          noWrap
          sx={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {locationLabel}
        </Typography>
      </Box>
    </Button>
  );

  // --------------------------------------------------
  // Desktop navigation
  // --------------------------------------------------

  const DesktopNavigation = () => (
    <Stack
      direction="row"
      alignItems="center"
      spacing={1}
    >
      {navItems.map((item) => (
        <Button
          key={item.view}
          color="inherit"
          onClick={() => navigate(item.view)}
          variant={
            activeView === item.view
              ? 'outlined'
              : 'text'
          }
          sx={{
            textTransform: 'none',
            fontWeight: activeView === item.view ? 700 : 500,
            borderRadius: 2,
            px: 1.5,
          }}
        >
          {item.label}
        </Button>
      ))}
    </Stack>
  );

  // --------------------------------------------------
  // Drawer section heading
  // --------------------------------------------------

  const SectionHeading = ({ children }) => (
    <Typography
      sx={{
        px: 1.5,
        py: 1,
        fontSize: 10,
        fontWeight: 800,
        color: '#94A3B8',
        letterSpacing: 1,
      }}
    >
      {children}
    </Typography>
  );

  // --------------------------------------------------
  // Mobile drawer
  // --------------------------------------------------

  const MobileDrawer = () => (
    <Drawer
      anchor="right"
      open={drawerOpen}
      onClose={() => setDrawerOpen(false)}
      slotProps={{
        paper: {
          sx: {
            width: { xs: '85%', sm: 340 },
            maxWidth: 340,
            borderRadius: '18px 0 0 18px',
            overflow: 'hidden',
          },
        },
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          bgcolor: '#FFFFFF',
        }}
      >
        {/* Drawer header */}

        <Box
          sx={{
            p: 2.5,
            bgcolor: '#1D2731',
            color: '#FFFFFF',
            flexShrink: 0,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Typography
              variant="h6"
              fontWeight={800}
              sx={{ letterSpacing: '-0.4px' }}
            >
              UrbaneX
            </Typography>

            <IconButton
              onClick={() => setDrawerOpen(false)}
              sx={{ color: '#FFFFFF' }}
              aria-label="Close menu"
            >
              <CloseIcon />
            </IconButton>
          </Box>

          {user && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                mt: 2,
                minWidth: 0,
              }}
            >
              <Avatar
                sx={{
                  bgcolor: '#159B83',
                  color: '#FFFFFF',
                  width: 42,
                  height: 42,
                  fontWeight: 700,
                }}
              >
                {user.full_name?.charAt(0)?.toUpperCase() || 'U'}
              </Avatar>

              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography
                  fontWeight={700}
                  noWrap
                  fontSize={13}
                >
                  {user.full_name || 'User'}
                </Typography>

                <Typography
                  variant="caption"
                  sx={{
                    opacity: 0.75,
                    fontSize: 10,
                    textTransform: 'uppercase',
                  }}
                >
                  {user.role?.replace('_', ' ') || 'CUSTOMER'}
                </Typography>
              </Box>

              {isPartner && (
                <Chip
                  label="Partner"
                  size="small"
                  sx={{
                    color: '#D1FAE5',
                    bgcolor: 'rgba(16,185,129,0.18)',
                    fontSize: 10,
                    height: 23,
                  }}
                />
              )}
            </Box>
          )}
        </Box>

        {/* Customer location */}

        {isCustomerOrGuest && (
          <Box sx={{ p: 2, flexShrink: 0 }}>
            <SectionHeading>
              YOUR LOCATION
            </SectionHeading>

            <Button
              fullWidth
              variant="outlined"
              onClick={() => {
                setDrawerOpen(false);
                setPickerOpen(true);
              }}
              sx={{
                mt: 0.5,
                p: 1.3,
                justifyContent: 'flex-start',
                textAlign: 'left',
                textTransform: 'none',
                borderRadius: 2.5,
                borderColor: '#DCE4EF',
                color: '#334155',
                bgcolor: '#F8FAFC',
                '&:hover': {
                  bgcolor: '#EFF6FF',
                  borderColor: '#93B4E8',
                },
              }}
            >
              <LocationOnIcon
                sx={{
                  mr: 1.3,
                  color: '#2563EB',
                }}
              />

              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography
                  fontSize={12}
                  fontWeight={700}
                  noWrap
                >
                  {locationLabel}
                </Typography>

                <Typography
                  fontSize={10}
                  color="text.secondary"
                >
                  Change delivery location
                </Typography>
              </Box>

              <ChevronRightIcon fontSize="small" />
            </Button>
          </Box>
        )}

        {isCustomerOrGuest && <Divider />}

        {/* Scrollable navigation area */}

        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            overscrollBehavior: 'contain',
          }}
        >
          <List sx={{ px: 1.5, py: 1.5 }}>

            {/* CUSTOMER NAVIGATION */}

            {isCustomerOrGuest && (
              <>
                <SectionHeading>
                  EXPLORE
                </SectionHeading>

                <ListItemButton
                  selected={activeView === 'HOME'}
                  onClick={() => navigate('HOME')}
                  sx={{
                    minHeight: 55,
                    borderRadius: 2.5,
                    mb: 1,
                    '&.Mui-selected': {
                      bgcolor: '#EAF1FC',
                      color: '#2455A4',
                    },
                    '&.Mui-selected:hover': {
                      bgcolor: '#DFEAFE',
                    },
                  }}
                >
                  <HomeIcon sx={{ mr: 1.5 }} />

                  <ListItemText
                    primary="Browse Services"
                    secondary="Discover services near you"
                    slotProps={{
                      primary: {
                        sx: {
                          fontSize: 13,
                          fontWeight: 750,
                        },
                      },
                      secondary: {
                        sx: { fontSize: 10.5 },
                      },
                    }}
                  />

                  <ChevronRightIcon fontSize="small" />
                </ListItemButton>

                <SectionHeading>
                  MY ACTIVITY
                </SectionHeading>

                <ListItemButton
                  selected={activeView === 'MY_BOOKINGS'}
                  onClick={() => navigate('MY_BOOKINGS')}
                  sx={{
                    minHeight: 55,
                    borderRadius: 2,
                    '&.Mui-selected': {
                      bgcolor: '#EAF1FC',
                      color: '#2455A4',
                    },
                    '&.Mui-selected:hover': {
                      bgcolor: '#DFEAFE',
                    },
                  }}
                >
                  <EventNoteIcon sx={{ mr: 1.5 }} />

                  <ListItemText
                    primary="My Bookings"
                    secondary="View and manage your bookings"
                    slotProps={{
                      primary: {
                        sx: {
                          fontSize: 13,
                          fontWeight: 700,
                        },
                      },
                      secondary: {
                        sx: { fontSize: 10.5 },
                      },
                    }}
                  />

                  <ChevronRightIcon fontSize="small" />
                </ListItemButton>
              </>
            )}

            {/* PARTNER NAVIGATION */}

            {isPartner && (
              <>
                <ListItemButton
                  onClick={() =>
                    navigatePartnerSection('partner-home')
                  }
                  sx={{
                    minHeight: 58,
                    borderRadius: 2.5,
                    mb: 1.5,
                    px: 1.5,
                    bgcolor: '#EAF1FC',
                    color: '#2455A4',
                    '&:hover': {
                      bgcolor: '#DFEAFE',
                    },
                  }}
                >
                  <DashboardIcon sx={{ mr: 1.5 }} />

                  <ListItemText
                    primary="Dashboard"
                    secondary="Overview of your partner activities"
                    slotProps={{
                      primary: {
                        sx: {
                          fontSize: 13,
                          fontWeight: 800,
                        },
                      },
                      secondary: {
                        sx: {
                          fontSize: 10,
                          color: '#64748B',
                        },
                      },
                    }}
                  />

                  <ChevronRightIcon />
                </ListItemButton>

                {partnerMenuGroups.map((group) => {
                  const expanded =
                    expandedGroup === group.id;

                  return (
                    <Box
                      key={group.id}
                      sx={{ mb: 0.7 }}
                    >
                      <ListItemButton
                        onClick={() =>
                          setExpandedGroup(
                            expanded ? null : group.id
                          )
                        }
                        sx={{
                          minHeight: 49,
                          borderRadius: 2,
                          px: 1.5,
                          color: '#344054',
                          '&:hover': {
                            bgcolor: '#F1F5F9',
                          },
                        }}
                      >
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            mr: 1.5,
                            color: '#64748B',
                          }}
                        >
                          {group.icon}
                        </Box>

                        <ListItemText
                          primary={group.label}
                          slotProps={{
                            primary: {
                              sx: {
                                fontSize: 10.5,
                                fontWeight: 800,
                                letterSpacing: 0.35,
                                color: '#64748B',
                              },
                            },
                          }}
                        />

                        {expanded ? (
                          <ExpandLessIcon
                            sx={{ color: '#2455A4' }}
                          />
                        ) : (
                          <ExpandMoreIcon
                            sx={{ color: '#64748B' }}
                          />
                        )}
                      </ListItemButton>

                      <Collapse
                        in={expanded}
                        timeout="auto"
                        unmountOnExit
                      >
                        <Box
                          sx={{
                            ml: 2.5,
                            pl: 1.5,
                            borderLeft: '2px solid #E2E8F0',
                            mt: 0.5,
                            mb: 1,
                          }}
                        >
                          {group.items.map((item) => (
                            <ListItemButton
                              key={item.target}
                              onClick={() =>
                                navigatePartnerSection(item.target)
                              }
                              sx={{
                                minHeight: 55,
                                borderRadius: 2,
                                px: 1.5,
                                py: 0.8,
                                mb: 0.4,
                                '&:hover': {
                                  bgcolor: '#F1F5F9',
                                },
                              }}
                            >
                              <Box
                                sx={{
                                  width: 6,
                                  height: 6,
                                  borderRadius: '50%',
                                  bgcolor: '#94A3B8',
                                  mr: 1.5,
                                  flexShrink: 0,
                                }}
                              />

                              <ListItemText
                                primary={item.label}
                                secondary={item.description}
                                slotProps={{
                                  primary: {
                                    sx: {
                                      fontSize: 12.5,
                                      fontWeight: 700,
                                      color: '#344054',
                                      lineHeight: 1.5,
                                    },
                                  },
                                  secondary: {
                                    sx: {
                                      fontSize: 10,
                                      color: '#94A3B8',
                                      lineHeight: 1.4,
                                      mt: 0.2,
                                    },
                                  },
                                }}
                              />

                              <ChevronRightIcon
                                sx={{
                                  fontSize: 17,
                                  color: '#94A3B8',
                                }}
                              />
                            </ListItemButton>
                          ))}
                        </Box>
                      </Collapse>
                    </Box>
                  );
                })}
              </>
            )}

            {/* ADMIN NAVIGATION */}

            {isAdmin && (
              <>
                <SectionHeading>
                  ADMINISTRATION
                </SectionHeading>

                <ListItemButton
                  selected={activeView === 'ADMIN'}
                  onClick={() => navigate('ADMIN')}
                  sx={{
                    minHeight: 55,
                    borderRadius: 2.5,
                    '&.Mui-selected': {
                      bgcolor: '#EAF1FC',
                      color: '#2455A4',
                    },
                    '&.Mui-selected:hover': {
                      bgcolor: '#DFEAFE',
                    },
                  }}
                >
                  <DashboardIcon sx={{ mr: 1.5 }} />

                  <ListItemText
                    primary="Admin Dashboard"
                    secondary={
                      user?.role === 'ZONAL_ADMIN'
                        ? 'Manage zonal operations'
                        : 'Manage platform operations'
                    }
                    slotProps={{
                      primary: {
                        sx: {
                          fontSize: 13,
                          fontWeight: 750,
                        },
                      },
                      secondary: {
                        sx: { fontSize: 10.5 },
                      },
                    }}
                  />

                  <ChevronRightIcon fontSize="small" />
                </ListItemButton>
              </>
            )}

            {/* GUEST LOGIN */}

            {!user && (
              <ListItemButton
                onClick={() => navigate('LOGIN')}
                sx={{
                  borderRadius: 2,
                  mt: 1.5,
                  minHeight: 48,
                  bgcolor: '#F8FAFC',
                  '&:hover': {
                    bgcolor: '#EFF6FF',
                  },
                }}
              >
                <LoginIcon sx={{ mr: 1.5 }} />

                <ListItemText
                  primary="Login / Register"
                  slotProps={{
                    primary: {
                      sx: {
                        fontSize: 13,
                        fontWeight: 700,
                      },
                    },
                  }}
                />
              </ListItemButton>
            )}

          </List>
        </Box>

        {/* Fixed bottom area */}

        
{/* CUSTOMER / PARTNER SUPPORT */}
{(isCustomerOrGuest || isPartner) && (
  <>
    <Divider sx={{ borderColor: '#E8EAF0' }} />

    <Box
      sx={{
        px: 2,
        pt: 1.8,
        pb: 2,
        flexShrink: 0,
        bgcolor: '#1D2731',
        color: '#FFFFFF',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          mb: 1.3,
        }}
      >
        <SupportAgentRoundedIcon
          sx={{ color: '#A78BFA', fontSize: 21 }}
        />

        <Typography
          sx={{
            fontSize: 12.5,
            fontWeight: 800,
            letterSpacing: 0.3,
          }}
        >
          Customer Support
        </Typography>
      </Box>

      <Stack spacing={1}>
        <Box
          component="a"
          href="tel:+913340001234"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.2,
            color: '#C5C5D8',
            textDecoration: 'none',
            fontSize: 12,
            minHeight: 27,
            '&:hover': { color: '#A78BFA' },
          }}
        >
          <PhoneOutlinedIcon
            sx={{ color: '#A78BFA', fontSize: 18 }}
          />
          +91 33 4000 1234
        </Box>

        <Box
          component="a"
          href="mailto:support@urbanex.in"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.2,
            color: '#C5C5D8',
            textDecoration: 'none',
            fontSize: 12,
            minHeight: 27,
            overflowWrap: 'anywhere',
            '&:hover': { color: '#A78BFA' },
          }}
        >
          <EmailOutlinedIcon
            sx={{ color: '#A78BFA', fontSize: 18 }}
          />
          support@urbanex.in
        </Box>
      </Stack>
    </Box>
  </>
)}


        {user && (
          <>
            <Divider />

            <Box
              sx={{
                p: 2,
                flexShrink: 0,
                bgcolor: '#FFFFFF',
              }}
            >
              <Button
                fullWidth
                color="error"
                variant="contained"
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
                sx={{
                  borderRadius: 2.5,
                  py: 1.2,
                  textTransform: 'none',
                  fontWeight: 700,
                  borderColor: '#E8B9BD',
                  '&:hover': {
                    bgcolor: '#FFF5F5',
                    borderColor: '#DC2626',
                  },
                }}
              >
                Logout
              </Button>
            </Box>
          </>
        )}
      </Box>
    </Drawer>
  );

  // --------------------------------------------------
  // Main Navbar
  // --------------------------------------------------

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          flexShrink: 0,
          bgcolor: '#1D2731',
          borderBottom: '1px solid rgba(255,255,255,0.12)',
        }}
      >
        <Toolbar
          sx={{
            minHeight: { xs: 60, md: 72 },
            px: { xs: 1.5, sm: 3 },
            gap: 1,
          }}
        >
          {/* Brand */}

          <Typography
            variant="h5"
            fontWeight={800}
            onClick={handleBrandClick}
            sx={{
              cursor: 'pointer',
              letterSpacing: '-0.7px',
              whiteSpace: 'nowrap',
              fontSize: { xs: '1.2rem', md: '1.5rem' },
              mr: { md: 2 },
            }}
          >
            UrbaneX
          </Typography>

          {/* Desktop navigation */}

          {!isMobile && <DesktopNavigation />}

          <Box sx={{ flexGrow: 1 }} />

          {/* Location */}

          {isCustomerOrGuest &&
            activeView === 'HOME' && (
              <LocationButton />
            )}

          {/* Desktop actions */}

          {!isMobile && (
            <Stack
              direction="row"
              alignItems="center"
              spacing={1.2}
              sx={{ ml: 1 }}
            >
           

              {user ? (
                <Box
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 1.5,
                    flexShrink: 0,
                  }}
                >
                  <Box
                    component="span"
                    sx={{
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      color: '#FFFFFF',
                      whiteSpace: 'nowrap',
                      lineHeight: 1,
                    }}
                  >
                    {user.full_name}
                  </Box>

                  <Button
                    color="inherit"
                    variant="outlined"
                    size="small"
                    onClick={handleLogout}
                    sx={{
                      textTransform: 'none',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      lineHeight: 1.2,
                      minHeight: 32,
                      py: 0.5,
                      px: 1.5,
                      borderRadius: 2,
                      borderColor: 'rgba(255,255,255,0.35)',
                      '&:hover': {
                        borderColor: 'rgba(255,255,255,0.7)',
                        bgcolor: 'rgba(255,255,255,0.1)',
                      },
                    }}
                  >
                    Logout
                  </Button>
                </Box>
              ) : (
                <Button
                  color="inherit"
                  variant="outlined"
                  onClick={() => navigate('LOGIN')}
                  sx={{
                    borderRadius: 2,
                    textTransform: 'none',
                    fontWeight: 700,
                  }}
                >
                  Login / Register
                </Button>
              )}
            </Stack>
          )}

          {/* Mobile menu button */}

          {isMobile && (
            <IconButton
              color="inherit"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              sx={{
                ml: 0.5,
                border: '1px solid rgba(255,255,255,0.3)',
                borderRadius: 2,
              }}
            >
              <MenuIcon />
            </IconButton>
          )}
        </Toolbar>
      </AppBar>

      {/* Mobile drawer */}

      {isMobile && <MobileDrawer />}
    </>
  );
}

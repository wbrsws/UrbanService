
import React, { useState } from "react";

import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Chip,
  Stack,
  Box,
  IconButton,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Divider,
  Avatar,
  useMediaQuery,
  useTheme,
} from "@mui/material";

import LocationOnIcon from "@mui/icons-material/LocationOn";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import LogoutIcon from "@mui/icons-material/Logout";
import LoginIcon from "@mui/icons-material/Login";
import HomeIcon from "@mui/icons-material/Home";
import EventNoteIcon from "@mui/icons-material/EventNote";
import DashboardIcon from "@mui/icons-material/Dashboard";

import { useLocation } from "../../context/LocationContext";
import InstallAppButton from "../AppButton/InstallAppButton";


export default function Navbar({
  user,
  activeView,
  onNavigate,
  onLogout,
}) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));

  const [drawerOpen, setDrawerOpen] = useState(false);

  const {
    zone,
    serviceable,
    setPickerOpen,
    loading,
  } = useLocation();

  const isCustomerOrGuest =
    !user || user.role === "CUSTOMER";

  const isPartner = user?.role === "PARTNER";
  const isAdmin = user?.role === "ADMIN";

  const locationLabel = loading
    ? "Locating..."
    : serviceable && zone
    ? `${zone.zone_name}, ${zone.city}`
    : "Outside Service Zone";


  // --------------------------------------------------
  // Navigation handlers
  // --------------------------------------------------

  const navigate = (view) => {
    onNavigate?.(view);
    setDrawerOpen(false);
  };

  const handleBrandClick = () => {
    if (isAdmin) {
      navigate("ADMIN");
    } else if (isPartner) {
      navigate("PARTNER");
    } else {
      navigate("HOME");
    }
  };

  const handleLogout = () => {
    setDrawerOpen(false);
    onLogout?.();
  };


  // --------------------------------------------------
  // Navigation items
  // --------------------------------------------------

  const navItems = isCustomerOrGuest
    ? [
        {
          label: "Services",
          view: "HOME",
          icon: <HomeIcon />,
        },
        {
          label: "My Bookings",
          view: "MY_BOOKINGS",
          icon: <EventNoteIcon />,
        },
      ]
    : isPartner
    ? [
        {
          label: "Partner Dashboard",
          view: "PARTNER",
          icon: <DashboardIcon />,
        },
      ]
    : isAdmin
    ? [
        {
          label: "Admin Console",
          view: "ADMIN",
          icon: <DashboardIcon />,
        },
      ]
    : [];


  // --------------------------------------------------
  // Shared location component
  // --------------------------------------------------

  const LocationButton = () => (
    <Button
      onClick={() => setPickerOpen(true)}
      startIcon={<LocationOnIcon />}
      sx={{
        color: "inherit",
        borderRadius: 2,
        textTransform: "none",
        minWidth: 0,
        px: 1.2,
        maxWidth: { xs: 155, sm: 220 },
        bgcolor: "rgba(255,255,255,0.10)",
        "&:hover": {
          bgcolor: "rgba(255,255,255,0.18)",
        },
      }}
    >
      <Box sx={{ minWidth: 0, textAlign: "left" }}>
        <Typography
          variant="caption"
          sx={{
            display: "block",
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
          sx={{ overflow: "hidden", textOverflow: "ellipsis" }}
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
              ? "outlined"
              : "text"
          }
          sx={{
            textTransform: "none",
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
      },
    },
  }}
>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
        }}
      >
        {/* Drawer header */}

        <Box
          sx={{
            p: 2.5,
            bgcolor: "#1d2731",
            color: "white",
          }}
        >
          <Box
  sx={{
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  }}
>
            <Typography variant="h6" fontWeight={800}>
              UrbanService
            </Typography>

            <IconButton
              onClick={() => setDrawerOpen(false)}
              sx={{ color: "white" }}
              aria-label="Close menu"
            >
              <CloseIcon />
            </IconButton>
          </Box>

          {user && (
            <Box
  sx={{
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1.5,
    mt: 2,
  }}
>
              <Avatar
                sx={{
                  bgcolor: "secondary.main",
                  color: "white",
                }}
              >
                {user.full_name?.charAt(0)?.toUpperCase() || "U"}
              </Avatar>

              <Box sx={{ minWidth: 0 }}>
                <Typography fontWeight={700} noWrap>
                  {user.full_name}
                </Typography>

                <Typography
                  variant="caption"
                  sx={{ opacity: 0.8 }}
                >
                  {user.role}
                </Typography>
              </Box>
            </Box>
          )}
        </Box>


        {/* Location */}

        {isCustomerOrGuest && (
          <Box sx={{ p: 2 }}>
            <Typography
              variant="caption"
              color="text.secondary"
              fontWeight={600}
            >
              YOUR LOCATION
            </Typography>

            <Button
              fullWidth
              variant="outlined"
              startIcon={<LocationOnIcon />}
              onClick={() => {
                setDrawerOpen(false);
                setPickerOpen(true);
              }}
              sx={{
                mt: 1,
                justifyContent: "flex-start",
                textTransform: "none",
                borderRadius: 2,
                py: 1.2,
              }}
            >
              <Typography variant="body2" noWrap>
                {locationLabel}
              </Typography>
            </Button>
          </Box>
        )}

        <Divider />

        {/* Navigation */}

        <List sx={{ px: 1.5, py: 1 }}>
          {navItems.map((item) => (
            <ListItemButton
              key={item.view}
              selected={activeView === item.view}
              onClick={() => navigate(item.view)}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                py: 1.3,
                "&.Mui-selected": {
                  bgcolor: "#1d2731",
                  color: "white",
                  "& .MuiListItemIcon-root": {
                    color: "white",
                  },
                },
              }}
            >
              <Box
                sx={{
                  mr: 1.5,
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {item.icon}
              </Box>

              
<ListItemText
  primary={item.label}
  slotProps={{
    primary: {
      sx: {
        fontWeight: 600,
      },
    },
  }}
/>

            </ListItemButton>
          ))}

          {!user && (
            <ListItemButton
              onClick={() => navigate("LOGIN")}
              sx={{ borderRadius: 2, py: 1.3 }}
            >
              <LoginIcon sx={{ mr: 1.5 }} />
              <ListItemText
                primary="Login / Register"
                primaryTypographyProps={{
                  fontWeight: 600,
                }}
              />
            </ListItemButton>
          )}
        </List>

        <Box sx={{ flexGrow: 1 }} />

        {/* Install app */}

        {isCustomerOrGuest && activeView === "HOME" && (
          <Box sx={{ px: 2, pb: 2 }}>
            <InstallAppButton />
          </Box>
        )}

        {/* Logout */}

        {user && (
          <>
            <Divider />

            <Box sx={{ p: 2 }}>
              <Button
                fullWidth
                color="error"
                variant="outlined"
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
                sx={{
                  borderRadius: 2,
                  py: 1.2,
                  textTransform: "none",
                  fontWeight: 700,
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
    bgcolor: '#1d2731',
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
              cursor: "pointer",
              letterSpacing: "-0.7px",
              whiteSpace: "nowrap",
              fontSize: { xs: "1.2rem", md: "1.5rem" },
              mr: { md: 2 },
            }}
          >
            UrbanService
          </Typography>


          {/* Desktop navigation */}

          {!isMobile && <DesktopNavigation />}

          <Box sx={{ flexGrow: 1 }} />


          {/* Location */}

          {isCustomerOrGuest && activeView === "HOME" && (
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
              {isCustomerOrGuest && activeView === "HOME" && (
                <InstallAppButton />
              )}

              {user ? (
                    <Box
                      sx={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 1.5,
                        flexShrink: 0,
                      }}
                    >
                      <Box
                        component="span"
                        sx={{
                          fontSize: "0.875rem",
                          fontWeight: 600,
                          color: "#ffffff",
                          whiteSpace: "nowrap",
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
                          textTransform: "none",
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                          lineHeight: 1.2,
                          minHeight: 32,
                          py: 0.5,
                          px: 1.5,
                          borderRadius: 2,
                          borderColor: "rgba(255,255,255,0.35)",
                          "&:hover": {
                            borderColor: "rgba(255,255,255,0.7)",
                            bgcolor: "rgba(255,255,255,0.1)",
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
                  onClick={() => navigate("LOGIN")}
                  sx={{
                    borderRadius: 2,
                    textTransform: "none",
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
                border: "1px solid rgba(255,255,255,0.3)",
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

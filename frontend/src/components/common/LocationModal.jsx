import React, { useEffect, useState } from 'react';

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Stack,
  Alert,
  CircularProgress,
  useMediaQuery,
  useTheme,
  IconButton,
  Chip,
} from '@mui/material';

import MyLocationRoundedIcon from '@mui/icons-material/MyLocationRounded';
import PlaceRoundedIcon from '@mui/icons-material/PlaceRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';

import {
  MapContainer,
  TileLayer,
  Marker,
  Polygon,
  useMapEvents,
  useMap,
} from 'react-leaflet';

import L from 'leaflet';
import axiosClient from '../../api/axiosClient';
import { useLocation } from '../../context/LocationContext';

// Make sure Leaflet CSS is imported once in the application entry point:
// import 'leaflet/dist/leaflet.css';

// Fix default Leaflet marker icon paths when using Vite.
delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:
    'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:
    'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const COLORS = {
  primary: '#4338CA',
  primaryDark: '#3730A3',
  purple: '#8B5CF6',
  page: '#F5F3FF',
  text: '#17172F',
  muted: '#686782',
  border: '#E7E3F2',
  surface: '#FFFFFF',
  mapZone: '#0F9D8A',
};

const dialogPaperSx = {
  borderRadius: { xs: 0, sm: 3 },
  height: { xs: '100%', sm: 'auto' },
  maxHeight: { xs: '100%', sm: '92vh' },
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
  bgcolor: COLORS.surface,
};

function PinClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      onSelect({
        lat: event.latlng.lat,
        lng: event.latlng.lng,
      });
    },
  });

  return null;
}

function RecenterMap({ center }) {
  const map = useMap();

  useEffect(() => {
    if (
      Number.isFinite(center?.lat) &&
      Number.isFinite(center?.lng)
    ) {
      map.setView([center.lat, center.lng], 14, {
        animate: true,
      });
    }
  }, [center?.lat, center?.lng, map]);

  return null;
}

function MapResizeHandler() {
  const map = useMap();

  useEffect(() => {
    let frameId;

    const refreshMap = () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
      }

      frameId = requestAnimationFrame(() => {
        map.invalidateSize({
          pan: false,
          animate: false,
        });
      });
    };

    refreshMap();

    const container = map.getContainer();
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(refreshMap)
        : null;

    observer?.observe(container);
    window.addEventListener('resize', refreshMap);
    window.addEventListener('orientationchange', refreshMap);

    return () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
      }

      observer?.disconnect();
      window.removeEventListener('resize', refreshMap);
      window.removeEventListener('orientationchange', refreshMap);
    };
  }, [map]);

  return null;
}

function geoJsonPolygonToLatLngs(geojson) {
  let parsed = geojson;

  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return [];
    }
  }

  if (
    !parsed ||
    parsed.type !== 'Polygon' ||
    !Array.isArray(parsed.coordinates)
  ) {
    return [];
  }

  return parsed.coordinates.map((ring) =>
    Array.isArray(ring)
      ? ring
          .filter(
            (coordinate) =>
              Array.isArray(coordinate) &&
              Number.isFinite(Number(coordinate[0])) &&
              Number.isFinite(Number(coordinate[1]))
          )
          .map(([lng, lat]) => [Number(lat), Number(lng)])
      : []
  );
}

function isPartnerOrAdmin() {
  try {
    const saved = JSON.parse(localStorage.getItem('user'));
    return ['PARTNER', 'ADMIN'].includes(saved?.role);
  } catch {
    return false;
  }
}

export default function LocationModal() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const {
    coords,
    pickerOpen,
    setPickerOpen,
    checkAvailabilityAt,
    detectCurrentLocation,
    loading,
    error,
  } = useLocation();

  const restrictedRole = isPartnerOrAdmin();

  const [draftPin, setDraftPin] = useState(coords);
  const [zones, setZones] = useState([]);

  // Close the location picker for partner and admin accounts.
  useEffect(() => {
    if (restrictedRole && pickerOpen) {
      setPickerOpen(false);
    }
  }, [restrictedRole, pickerOpen, setPickerOpen]);

  // Keep the draft pin in sync with the saved location when the dialog opens.
  useEffect(() => {
    if (coords) {
      setDraftPin(coords);
    }
  }, [coords, pickerOpen]);

  // Load active service-zone boundaries while the picker is open.
  useEffect(() => {
    if (!pickerOpen || restrictedRole) return undefined;

    let active = true;

    axiosClient
      .get('/services/zones')
      .then(({ data }) => {
        if (active) {
          setZones(Array.isArray(data?.zones) ? data.zones : []);
        }
      })
      .catch(() => {
        // The zone overlay is optional. Pin selection remains available.
      });

    return () => {
      active = false;
    };
  }, [pickerOpen, restrictedRole]);

  if (restrictedRole || !draftPin) {
    return null;
  }

  const handleConfirmPin = async () => {
    if (
      !Number.isFinite(draftPin?.lat) ||
      !Number.isFinite(draftPin?.lng)
    ) {
      return;
    }

    await checkAvailabilityAt(draftPin.lat, draftPin.lng);
    setPickerOpen(false);
  };

  return (
    <Dialog
      open={pickerOpen}
      onClose={() => setPickerOpen(false)}
      maxWidth="md"
      fullWidth
      fullScreen={isMobile}
      scroll="paper"
      slotProps={{
        paper: {
          sx: dialogPaperSx,
        },
      }}
    >
      <DialogTitle
        sx={{
          px: { xs: 2, sm: 3 },
          py: { xs: 1.5, sm: 2 },
          borderBottom: `1px solid ${COLORS.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          flexShrink: 0,
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1.25}
          sx={{ minWidth: 0 }}
        >
          <Box
            sx={{
              width: 40,
              height: 40,
              flexShrink: 0,
              display: 'grid',
              placeItems: 'center',
              borderRadius: 2,
              color: COLORS.primary,
              bgcolor: COLORS.page,
            }}
          >
            <MapRoundedIcon />
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{
                color: COLORS.text,
                fontSize: { xs: 16, sm: 19 },
                fontWeight: 800,
                lineHeight: 1.25,
              }}
            >
              Select Your Service Location
            </Typography>
            <Typography
              sx={{
                color: COLORS.muted,
                fontSize: 11.5,
                mt: 0.35,
                lineHeight: 1.4,
              }}
            >
              Choose where you need the service
            </Typography>
          </Box>
        </Stack>

        <IconButton
          onClick={() => setPickerOpen(false)}
          aria-label="Close location picker"
          size="small"
          sx={{
            width: 36,
            height: 36,
            flexShrink: 0,
            color: COLORS.muted,
            bgcolor: '#F7F6FB',
            '&:hover': {
              bgcolor: COLORS.page,
              color: COLORS.primary,
            },
          }}
        >
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent
        dividers
        sx={{
          p: { xs: 1.5, sm: 2.5 },
          display: 'flex',
          flexDirection: 'column',
          gap: { xs: 1.4, sm: 1.8 },
          overflowY: 'auto',
          minHeight: 0,
          flex: '1 1 auto',
          borderColor: COLORS.border,
        }}
      >
        {/* Map instructions and current-location action */}
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1.1}
          sx={{
            justifyContent: 'space-between',
            alignItems: { xs: 'stretch', sm: 'center' },
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{
                color: COLORS.text,
                fontSize: { xs: 12, sm: 13 },
                fontWeight: 700,
                lineHeight: 1.45,
              }}
            >
              Move the pin to your service address
            </Typography>
            <Typography
              sx={{
                color: COLORS.muted,
                fontSize: 11.5,
                lineHeight: 1.5,
                mt: 0.25,
              }}
            >
              Tap anywhere on the map to select a location. Shaded areas show
              active service zones.
            </Typography>
          </Box>

          <Button
            size="small"
            variant="outlined"
            startIcon={
              loading ? (
                <CircularProgress size={15} />
              ) : (
                <MyLocationRoundedIcon />
              )
            }
            onClick={detectCurrentLocation}
            disabled={loading}
            sx={{
              minHeight: 36,
              px: 1.5,
              alignSelf: { xs: 'flex-start', sm: 'center' },
              flexShrink: 0,
              whiteSpace: 'nowrap',
              borderColor: '#C7C1E8',
              color: COLORS.primary,
              fontSize: 11.5,
              fontWeight: 700,
              textTransform: 'none',
              borderRadius: 2,
              '&:hover': {
                borderColor: COLORS.primary,
                bgcolor: COLORS.page,
              },
            }}
          >
            Use Current GPS
          </Button>
        </Stack>

        {error && (
          <Alert
            severity="warning"
            sx={{
              borderRadius: 2,
              py: 0.2,
              '& .MuiAlert-message': {
                fontSize: 12,
              },
            }}
          >
            {error}
          </Alert>
        )}

        {/* Interactive map */}
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            height: {
              xs: 'min(48vh, 430px)',
              sm: 380,
              md: 420,
            },
            minHeight: { xs: 270, sm: 360 },
            flexShrink: 0,
            borderRadius: 2.5,
            overflow: 'hidden',
            border: `1px solid ${COLORS.border}`,
            bgcolor: '#E9EAF0',
            boxShadow: '0 3px 12px rgba(23, 23, 47, 0.06)',
            '& .leaflet-container': {
              height: '100%',
              width: '100%',
              zIndex: 1,
              fontFamily: 'inherit',
            },
            '& .leaflet-control-attribution': {
              fontSize: '9px',
            },
            '& .leaflet-control-zoom': {
              margin: '10px !important',
              border: 'none',
              boxShadow: '0 1px 5px rgba(0,0,0,0.18)',
            },
            '& .leaflet-control-zoom a': {
              color: COLORS.primary,
            },
          }}
        >
          <MapContainer
            center={[draftPin.lat, draftPin.lng]}
            zoom={14}
            scrollWheelZoom={!isMobile}
            zoomControl
            style={{
              height: '100%',
              width: '100%',
            }}
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <MapResizeHandler />
            <RecenterMap center={draftPin} />
            <PinClickHandler onSelect={setDraftPin} />

            {zones.map((zone) => {
              const positions = geoJsonPolygonToLatLngs(
                zone.boundary_geojson
              );

              if (!positions.length) {
                return null;
              }

              return (
                <Polygon
                  key={zone.id}
                  positions={positions}
                  pathOptions={{
                    color: COLORS.mapZone,
                    fillColor: COLORS.mapZone,
                    fillOpacity: 0.14,
                    weight: 2,
                  }}
                />
              );
            })}

            <Marker position={[draftPin.lat, draftPin.lng]} />
          </MapContainer>

          <Chip
            icon={<VerifiedUserOutlinedIcon sx={{ fontSize: '15px !important' }} />}
            label="Tap map to move pin"
            size="small"
            sx={{
              position: 'absolute',
              zIndex: 500,
              top: 10,
              right: 10,
              height: 27,
              bgcolor: 'rgba(255,255,255,0.94)',
              color: COLORS.text,
              fontSize: 10,
              fontWeight: 700,
              boxShadow: '0 1px 5px rgba(0,0,0,0.12)',
              '& .MuiChip-icon': {
                color: COLORS.primary,
                ml: 0.8,
              },
            }}
          />
        </Box>

        {/* Selected coordinates */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.2,
            p: 1.25,
            borderRadius: 2,
            bgcolor: COLORS.page,
            border: `1px solid ${COLORS.border}`,
          }}
        >
          <Box
            sx={{
              width: 34,
              height: 34,
              flexShrink: 0,
              display: 'grid',
              placeItems: 'center',
              borderRadius: 1.7,
              bgcolor: '#E9E5FF',
              color: COLORS.primary,
            }}
          >
            <PlaceRoundedIcon fontSize="small" />
          </Box>

          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              sx={{
                fontSize: 10.5,
                color: COLORS.muted,
                fontWeight: 600,
              }}
            >
              Selected Coordinates
            </Typography>
            <Typography
              sx={{
                fontSize: { xs: 11.5, sm: 12.5 },
                fontWeight: 800,
                color: COLORS.text,
                overflowWrap: 'anywhere',
                mt: 0.2,
              }}
            >
              {draftPin.lat.toFixed(5)}, {draftPin.lng.toFixed(5)}
            </Typography>
          </Box>

          <Chip
            label="Selected"
            size="small"
            sx={{
              height: 23,
              flexShrink: 0,
              bgcolor: '#E5F5EF',
              color: '#13795B',
              fontSize: 10,
              fontWeight: 750,
            }}
          />
        </Box>
      </DialogContent>

      <DialogActions
        sx={{
          px: { xs: 2, sm: 3 },
          py: { xs: 1.3, sm: 1.8 },
          gap: 1,
          borderTop: `1px solid ${COLORS.border}`,
          bgcolor: COLORS.surface,
          flexShrink: 0,
          pb: {
            xs: 'max(12px, env(safe-area-inset-bottom))',
            sm: 1.8,
          },
          '& > :not(style) ~ :not(style)': {
            ml: 0,
          },
        }}
      >
        <Button
          onClick={() => setPickerOpen(false)}
          color="inherit"
          variant="outlined"
          fullWidth={isMobile}
          sx={{
            minHeight: 43,
            minWidth: { sm: 110 },
            borderRadius: 2,
            borderColor: COLORS.border,
            color: COLORS.muted,
            fontWeight: 700,
            textTransform: 'none',
          }}
        >
          Cancel
        </Button>

        <Button
          variant="contained"
          onClick={handleConfirmPin}
          disabled={loading}
          fullWidth={isMobile}
          sx={{
            minHeight: 43,
            minWidth: { sm: 175 },
            borderRadius: 2,
            bgcolor: COLORS.primary,
            fontWeight: 750,
            textTransform: 'none',
            boxShadow: 'none',
            '&:hover': {
              bgcolor: COLORS.primaryDark,
              boxShadow: 'none',
            },
          }}
        >
          {loading ? (
            <CircularProgress size={19} color="inherit" />
          ) : (
            'Confirm Location'
          )}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

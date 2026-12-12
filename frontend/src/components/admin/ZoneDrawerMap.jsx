
import React, { useEffect, useMemo, useState } from 'react';

import {
  Paper,
  Typography,
  Stack,
  TextField,
  Button,
  Box,
  Alert,
  IconButton,
  Tooltip,
  Chip,
  Divider,
} from '@mui/material';

import UndoIcon from '@mui/icons-material/Undo';
import ClearIcon from '@mui/icons-material/Clear';
import EditLocationAltIcon from '@mui/icons-material/EditLocationAlt';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import AddLocationAltIcon from '@mui/icons-material/AddLocationAlt';

import {
  MapContainer,
  TileLayer,
  Polygon,
  CircleMarker,
  Marker,
  useMapEvents,
  useMap,
} from 'react-leaflet';

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import axiosClient from '../../api/axiosClient';


// ---------------------------------------------------------
// MAP MARKER ICON
// ---------------------------------------------------------

const vertexIcon = L.divIcon({
  className: 'zone-vertex-marker',
  html: `
    <div style="
      width: 14px;
      height: 14px;
      background: #1565c0;
      border: 3px solid white;
      border-radius: 50%;
      box-shadow: 0 1px 5px rgba(0,0,0,0.5);
    "></div>
  `,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});


// ---------------------------------------------------------
// GEOJSON CONVERSION
// ---------------------------------------------------------

function geoJsonToLatLngs(geojson) {
  if (
    !geojson ||
    geojson.type !== 'Polygon' ||
    !Array.isArray(geojson.coordinates)
  ) {
    return [];
  }

  return geojson.coordinates.map((ring) =>
    ring.map(([lng, lat]) => [lat, lng])
  );
}


// Remove duplicated closing coordinate from polygon ring
function getEditableVertices(geojson) {
  const rings = geoJsonToLatLngs(geojson);

  if (!rings.length || !rings[0].length) {
    return [];
  }

  const ring = [...rings[0]];

  const first = ring[0];
  const last = ring[ring.length - 1];

  if (
    first[0] === last[0] &&
    first[1] === last[1]
  ) {
    ring.pop();
  }

  return ring;
}


// Convert editable vertices into GeoJSON Polygon
function createGeoJsonPolygon(vertices) {
  const ring = vertices.map(([lat, lng]) => [
    lng,
    lat,
  ]);

  ring.push([...ring[0]]);

  return {
    type: 'Polygon',
    coordinates: [ring],
  };
}


// ---------------------------------------------------------
// MAP CLICK HANDLER
// ---------------------------------------------------------

function VertexClickCollector({ onAddPoint, enabled }) {
  useMapEvents({
    click(e) {
      if (enabled) {
        onAddPoint([
          e.latlng.lat,
          e.latlng.lng,
        ]);
      }
    },
  });

  return null;
}


// ---------------------------------------------------------
// MAP VIEW CONTROLLER
// ---------------------------------------------------------

function MapFocus({ zoneId, positions }) {
  const map = useMap();

  useEffect(() => {
    if (positions.length >= 3) {
      const bounds = L.latLngBounds(positions);

      if (bounds.isValid()) {
        map.fitBounds(bounds, {
          padding: [35, 35],
          maxZoom: 15,
        });
      }
    }
  }, [zoneId, map]);

  return null;
}


// ---------------------------------------------------------
// MAIN COMPONENT
// ---------------------------------------------------------

export default function ZoneDrawerMap({
  existingZones = [],
  onZoneCreated,
  editingZone = null,
  onZoneUpdated,
  onCancelEdit,
}) {

  // -------------------------------------------------------
  // STATES
  // -------------------------------------------------------

  const [vertices, setVertices] = useState([]);

  const [zoneName, setZoneName] = useState('');
  const [city, setCity] = useState('Kolkata');
  const [stateName, setStateName] = useState('West Bengal');

  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isEditMode = Boolean(editingZone);


  // -------------------------------------------------------
  // LOAD EXISTING ZONE FOR EDITING
  // -------------------------------------------------------

  useEffect(() => {
    if (editingZone) {
      setZoneName(editingZone.zone_name || '');
      setCity(editingZone.city || '');
      setStateName(editingZone.state || '');

      setVertices(
        getEditableVertices(editingZone.boundary_geojson)
      );

      setError('');
      setSuccess('');
    } else {
      setZoneName('');
      setCity('Kolkata');
      setStateName('West Bengal');
      setVertices([]);

      setError('');
      setSuccess('');
    }
  }, [editingZone]);


  // -------------------------------------------------------
  // MAP VERTEX OPERATIONS
  // -------------------------------------------------------

  const handleAddPoint = (point) => {
    setVertices((prev) => [...prev, point]);

    setError('');
    setSuccess('');
  };


  const handleMovePoint = (index, newPosition) => {
    setVertices((prev) =>
      prev.map((point, i) =>
        i === index ? newPosition : point
      )
    );

    setError('');
  };


  const handleRemovePoint = (index) => {
    setVertices((prev) =>
      prev.filter((_, i) => i !== index)
    );

    setError('');
  };


  const handleUndo = () => {
    setVertices((prev) => prev.slice(0, -1));

    setError('');
  };


  const handleClear = () => {
    setVertices([]);

    setError('');
    setSuccess('');
  };


  // -------------------------------------------------------
  // CANCEL EDITING
  // -------------------------------------------------------

  const handleCancel = () => {
    setError('');
    setSuccess('');

    setVertices([]);
    setZoneName('');
    setCity('Kolkata');
    setStateName('West Bengal');

    onCancelEdit?.();
  };


  // -------------------------------------------------------
  // POLYGON VALIDATION
  // -------------------------------------------------------

  const validatePolygon = () => {

    if (!zoneName.trim()) {
      return 'Please enter a zone name.';
    }

    if (!city.trim() || !stateName.trim()) {
      return 'City and State are required.';
    }

    if (vertices.length < 3) {
      return 'A service zone must contain at least 3 boundary points.';
    }

    const uniquePoints = new Set(
      vertices.map(([lat, lng]) =>
        `${lat.toFixed(8)},${lng.toFixed(8)}`
      )
    );

    if (uniquePoints.size < 3) {
      return 'At least 3 unique boundary points are required.';
    }

    const hasInvalidCoordinates = vertices.some(
      ([lat, lng]) =>
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
    );

    if (hasInvalidCoordinates) {
      return 'Invalid geographical coordinates.';
    }

    return null;
  };


  // -------------------------------------------------------
  // SAVE NEW ZONE OR UPDATE EXISTING ZONE
  // -------------------------------------------------------

  const handleSaveZone = async (e) => {
    e.preventDefault();

    setError('');
    setSuccess('');

    const validationError = validatePolygon();

    if (validationError) {
      setError(validationError);
      return;
    }

    const boundaryGeoJson =
      createGeoJsonPolygon(vertices);

    const payload = {
      zone_name: zoneName.trim(),
      city: city.trim(),
      state: stateName.trim(),
      boundary_geojson: boundaryGeoJson,
    };

    setSubmitting(true);

    try {

      if (isEditMode) {

        // UPDATE EXISTING ZONE
        await axiosClient.put(
          `/admin/zones/${editingZone.id}`,
          payload
        );

        setSuccess('Service zone updated successfully.');

        await onZoneUpdated?.();

      } else {

        // CREATE NEW ZONE
        await axiosClient.post(
          '/admin/zones',
          payload
        );

        setZoneName('');
        setCity('Kolkata');
        setStateName('West Bengal');
        setVertices([]);

        setSuccess(
          'New geofenced service zone created successfully.'
        );

        await onZoneCreated?.();
      }

    } catch (err) {

      setError(
        err.response?.data?.error ||
        (
          isEditMode
            ? 'Failed to update service zone.'
            : 'Failed to create service zone.'
        )
      );

    } finally {
      setSubmitting(false);
    }
  };


  // -------------------------------------------------------
  // EXISTING ZONES FOR MAP DISPLAY
  // -------------------------------------------------------

  const visibleZones = useMemo(
    () =>
      existingZones.filter(
        (z) =>
          !z.is_deleted &&
          z.id !== editingZone?.id
      ),
    [existingZones, editingZone]
  );


  // -------------------------------------------------------
  // RENDER
  // -------------------------------------------------------

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.5, sm: 3 },
        borderRadius: 2,
      }}
    >

      {/* HEADER */}

      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
        mb={1}
      >

        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
        >

          {isEditMode ? (
            <EditLocationAltIcon color="primary" />
          ) : (
            <AddLocationAltIcon color="primary" />
          )}

          <Typography
            variant="h6"
            fontWeight={700}
          >
            {isEditMode
              ? 'Edit Service Zone'
              : 'Draw New Geofenced Service Zone'}
          </Typography>

        </Stack>

        {isEditMode && (
          <Chip
            label="EDIT MODE"
            color="primary"
            size="small"
          />
        )}

      </Stack>


      {/* INSTRUCTIONS */}

      <Typography
        variant="body2"
        color="text.secondary"
        mb={2}
      >
        {isEditMode
          ? 'Drag the blue boundary markers to change the existing zone. Click anywhere inside the map to add a new boundary point.'
          : 'Click on the map to drop boundary corners. A minimum of 3 unique points is required.'}
      </Typography>


      {/* ALERTS */}

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          onClose={() => setError('')}
        >
          {error}
        </Alert>
      )}

      {success && (
        <Alert
          severity="success"
          sx={{ mb: 2 }}
          onClose={() => setSuccess('')}
        >
          {success}
        </Alert>
      )}


      {/* MAP */}

      <Box
        sx={{
          height: { xs: 300, sm: 400 },
          width: '100%',
          borderRadius: 1,
          overflow: 'hidden',
          border: '1px solid #ddd',
          mb: 2,
          position: 'relative',
          zIndex: 0,
        }}
      >

        <MapContainer
          center={[22.5726, 88.3939]}
          zoom={12}
          style={{
            height: '100%',
            width: '100%',
          }}
        >

          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <VertexClickCollector
            enabled={!submitting}
            onAddPoint={handleAddPoint}
          />

          <MapFocus
            zoneId={editingZone?.id}
            positions={vertices}
          />


          {/* OTHER EXISTING ZONES */}

          {visibleZones.map((zone) => {

            const positions = geoJsonToLatLngs(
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
                  color: zone.is_active
                    ? '#00897b'
                    : '#9e9e9e',

                  fillColor: zone.is_active
                    ? '#00897b'
                    : '#9e9e9e',

                  fillOpacity: 0.12,
                  weight: 2,
                }}
              />
            );

          })}


          {/* CURRENT EDITING / NEW POLYGON */}

          {vertices.length >= 3 && (
            <Polygon
              positions={vertices}
              pathOptions={{
                color: isEditMode
                  ? '#1565c0'
                  : '#1976d2',

                fillColor: '#1976d2',
                fillOpacity: 0.20,
                weight: 3,
                dashArray: '6',
              }}
            />
          )}


          {/* DRAGGABLE VERTICES */}

          {vertices.map((point, index) => (

            <Marker
              key={`vertex-${index}`}
              position={point}
              icon={vertexIcon}
              draggable={!submitting}
              eventHandlers={{
                dragend: (e) => {
                  const position =
                    e.target.getLatLng();

                  handleMovePoint(index, [
                    position.lat,
                    position.lng,
                  ]);
                },
              }}
            />

          ))}


          {/* POINTS FOR CREATE MODE */}

          {!isEditMode &&
            vertices.length > 0 &&
            vertices.map((point, index) => (
              <CircleMarker
                key={`point-${index}`}
                center={point}
                radius={3}
                pathOptions={{
                  color: '#1565c0',
                  fillColor: '#1565c0',
                  fillOpacity: 1,
                }}
              />
            ))}

        </MapContainer>

      </Box>


      {/* MAP CONTROLS */}

      <Stack
        direction="row"
        spacing={1}
        flexWrap="wrap"
        useFlexGap
        mb={2}
      >

        <Button
          size="small"
          variant="outlined"
          startIcon={<UndoIcon />}
          disabled={
            vertices.length === 0 || submitting
          }
          onClick={handleUndo}
        >
          Undo Last Point
        </Button>

        <Button
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<ClearIcon />}
          disabled={
            vertices.length === 0 || submitting
          }
          onClick={handleClear}
        >
          Clear ({vertices.length} pts)
        </Button>

        <Chip
          size="small"
          color={
            vertices.length >= 3
              ? 'success'
              : 'default'
          }
          label={`${vertices.length} Boundary Points`}
          sx={{ alignSelf: 'center' }}
        />

      </Stack>


      {/* INDIVIDUAL VERTEX MANAGEMENT */}

      {vertices.length > 0 && (

        <Paper
          variant="outlined"
          sx={{
            p: 1.5,
            mb: 2,
            bgcolor: 'background.default',
          }}
        >

          <Typography
            variant="subtitle2"
            fontWeight={700}
            mb={1}
          >
            Boundary Points
          </Typography>

          <Typography
            variant="caption"
            color="text.secondary"
            display="block"
            mb={1}
          >
            Drag markers on the map or remove individual
            points below.
          </Typography>

          <Stack
            spacing={0.5}
            sx={{
              maxHeight: 160,
              overflowY: 'auto',
            }}
          >

            {vertices.map((point, index) => (

              <Stack
                key={`point-list-${index}`}
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{
                  py: 0.3,
                  px: 1,
                  borderRadius: 1,
                  bgcolor: 'background.paper',
                }}
              >

                <Typography
                  variant="body2"
                  sx={{
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  Point {index + 1}: {point[0].toFixed(6)},
                  {' '}
                  {point[1].toFixed(6)}
                </Typography>

                <Tooltip title="Remove point">

                  <span>
                    <IconButton
                      size="small"
                      color="error"
                      disabled={
                        vertices.length <= 3 ||
                        submitting
                      }
                      onClick={() =>
                        handleRemovePoint(index)
                      }
                    >
                      <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                  </span>

                </Tooltip>

              </Stack>

            ))}

          </Stack>

        </Paper>

      )}


      <Divider sx={{ mb: 2 }} />


      {/* ZONE DETAILS FORM */}

      <Box
        component="form"
        onSubmit={handleSaveZone}
      >

        <Stack
          direction={{
            xs: 'column',
            sm: 'row',
          }}
          spacing={2}
          alignItems="stretch"
        >

          <TextField
            label="Zone Name"
            placeholder="e.g. New Town Action Area I"
            size="small"
            value={zoneName}
            onChange={(e) =>
              setZoneName(e.target.value)
            }
            required
            fullWidth
            disabled={submitting}
          />

          <TextField
            label="City"
            size="small"
            value={city}
            onChange={(e) =>
              setCity(e.target.value)
            }
            required
            sx={{
              minWidth: {
                sm: 130,
              },
            }}
            disabled={submitting}
          />

          <TextField
            label="State"
            size="small"
            value={stateName}
            onChange={(e) =>
              setStateName(e.target.value)
            }
            required
            sx={{
              minWidth: {
                sm: 150,
              },
            }}
            disabled={submitting}
          />

        </Stack>


        {/* ACTION BUTTONS */}

        <Stack
          direction={{
            xs: 'column',
            sm: 'row',
          }}
          spacing={1.5}
          justifyContent="flex-end"
          mt={2}
        >

          {isEditMode && (

            <Button
              variant="outlined"
              color="inherit"
              startIcon={<CancelIcon />}
              disabled={submitting}
              onClick={handleCancel}
            >
              Cancel Editing
            </Button>

          )}

          <Button
            type="submit"
            variant="contained"
            startIcon={<SaveIcon />}
            disabled={
              submitting ||
              vertices.length < 3
            }
            sx={{
              minWidth: 160,
            }}
          >

            {submitting
              ? 'Saving...'
              : isEditMode
                ? 'Update Zone'
                : 'Save Zone'}

          </Button>

        </Stack>

      </Box>

    </Paper>
  );
}

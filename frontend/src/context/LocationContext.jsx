import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import axiosClient from '../api/axiosClient';

const LocationContext = createContext(null);

// Default center around Kolkata when no GPS fix is available yet
const DEFAULT_COORDS = { lat: 22.5726, lng: 88.3639 };

export function LocationProvider({ children }) {
  const [coords, setCoords] = useState(DEFAULT_COORDS);
  const [zone, setZone] = useState(null);
  const [serviceable, setServiceable] = useState(false);
  const [services, setServices] = useState([]);
  const [availabilityMessage, setAvailabilityMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);

  const checkAvailabilityAt = useCallback(async (lat, lng) => {
    setLoading(true);
    setError('');
    setCoords({ lat, lng });

    try {
      const { data } = await axiosClient.get('/services/availability', {
        params: { lat, lng },
      });

      setServiceable(Boolean(data.serviceable));
      setZone(data.zone || null);
      setServices(Array.isArray(data.services) ? data.services : []);
      setAvailabilityMessage(data.message || '');
      return data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Could not verify service availability for this location.';
      setError(msg);
      setServiceable(false);
      setZone(null);
      setServices([]);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const detectCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Please drop a pin on the map.');
      setPickerOpen(true);
      return;
    }

    setLoading(true);
    setError('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        checkAvailabilityAt(latitude, longitude);
      },
      () => {
        setLoading(false);
        setError('Location permission denied or unavailable. Drop a pin on the map to select your spot.');
        setPickerOpen(true);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }, [checkAvailabilityAt]);

  useEffect(() => {
    detectCurrentLocation();
  }, [detectCurrentLocation]);

  return (
    <LocationContext.Provider
      value={{
        coords,
        zone,
        serviceable,
        services,
        availabilityMessage,
        loading,
        error,
        pickerOpen,
        setPickerOpen,
        checkAvailabilityAt,
        detectCurrentLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocation must be used inside a LocationProvider');
  }
  return ctx;
}
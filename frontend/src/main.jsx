
import React from 'react';
import ReactDOM from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import {
  CssBaseline,
  ThemeProvider,
  createTheme,
} from '@mui/material';

import 'leaflet/dist/leaflet.css';

import App from './App';
import { LocationProvider } from './context/LocationContext';

import { registerSW } from 'virtual:pwa-register';

// ============================================
// APPLICATION THEME
// ============================================

const theme = createTheme({
  palette: {
    mode: 'light',

    primary: {
      main: '#2563EB',
      dark: '#1D4ED8',
      light: '#DBEAFE',
    },

    secondary: {
      main: '#0F9D78',
      dark: '#087F60',
      light: '#D1FAE5',
    },

    background: {
      default: '#F8FAFC',
      paper: '#FFFFFF',
    },

    text: {
      primary: '#172B4D',
      secondary: '#64748B',
    },

    divider: '#E7ECF3',
  },

  shape: {
    borderRadius: 10,
  },

  typography: {
    fontFamily: [
      'Roboto',
      '"Helvetica Neue"',
      'Arial',
      'sans-serif',
    ].join(','),

    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },

  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 9,
          boxShadow: 'none',
        },
      },
    },

    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
  },
});

// ============================================
// SERVICE WORKER
// ============================================

const updateSW = registerSW({
  onNeedRefresh() {
    const shouldUpdate = window.confirm(
      'A new version of Holiday Space is available. Update now?'
    );

    if (shouldUpdate) {
      updateSW(true);
    }
  },

  onOfflineReady() {
    console.log('Holiday Space is ready to work offline.');
  },
});

// ============================================
// APPLICATION ENTRY POINT
// ============================================
console.table({
  viewport: window.innerWidth,
  html: document.documentElement.clientWidth,
  body: document.body.clientWidth,
  root: document.getElementById('root').clientWidth,
  appBar: document.querySelector('.MuiAppBar-root')?.clientWidth,
  main: document.querySelector('main')?.clientWidth,
});

ReactDOM.createRoot(
  document.getElementById('root')
).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />

      <LocationProvider>
        <App />
      </LocationProvider>

    </ThemeProvider>
  </React.StrictMode>
);

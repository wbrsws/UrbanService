
import { useEffect, useState } from 'react';

import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
} from '@mui/material';

import DownloadIcon from '@mui/icons-material/Download';
import CloseIcon from '@mui/icons-material/Close';
import PhoneAndroidIcon from '@mui/icons-material/PhoneAndroid';

export default function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [showNotification, setShowNotification] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const checkInstalled = () => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true;

      setInstalled(standalone);
      return standalone;
    };

    if (checkInstalled()) return;

    const ios =
      /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (
        navigator.platform === 'MacIntel' &&
        navigator.maxTouchPoints > 1
      );

    setIsIOS(ios);

    if (
      sessionStorage.getItem('installNoticeDismissed') === 'true'
    ) {
      return;
    }

    const handleBeforeInstall = (event) => {
      event.preventDefault();

      setInstallPrompt(event);
      setShowNotification(true);
    };

    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setShowNotification(false);
    };

    window.addEventListener(
      'beforeinstallprompt',
      handleBeforeInstall
    );

    window.addEventListener(
      'appinstalled',
      handleInstalled
    );

    // iOS requires manual Add to Home Screen instructions.
    if (ios) {
      setShowNotification(true);
    }

    const displayMode = window.matchMedia(
      '(display-mode: standalone)'
    );

    const handleDisplayChange = () => {
      if (checkInstalled()) {
        setShowNotification(false);
      }
    };

    displayMode.addEventListener(
      'change',
      handleDisplayChange
    );

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstall
      );

      window.removeEventListener(
        'appinstalled',
        handleInstalled
      );

      displayMode.removeEventListener(
        'change',
        handleDisplayChange
      );
    };
  }, []);

  const handleInstall = async () => {
    if (isIOS) {
      alert(
        'To install UrbanService:\n\n' +
        '1. Open this website in Safari.\n' +
        '2. Tap the Share button.\n' +
        '3. Select Add to Home Screen.\n' +
        '4. Tap Add.'
      );
      return;
    }

    if (!installPrompt) return;

    try {
      await installPrompt.prompt();

      const result = await installPrompt.userChoice;

      if (result.outcome === 'accepted') {
        setShowNotification(false);
      }

      setInstallPrompt(null);
    } catch (error) {
      console.error('Installation error:', error);
    }
  };

  const handleClose = () => {
    setShowNotification(false);

    sessionStorage.setItem(
      'installNoticeDismissed',
      'true'
    );
  };

  if (installed || !showNotification) {
    return null;
  }

  return (
    <Paper
      elevation={8}
      sx={{
        position: 'fixed',
        left: '50%',
        bottom: {
          xs: 16,
          sm: 24,
        },
        transform: 'translateX(-50%)',
        width: {
          xs: 'calc(100% - 24px)',
          sm: 410,
        },
        maxWidth: 410,
        zIndex: 1500,
        borderRadius: 3,
        overflow: 'hidden',
        border: '1px solid #E2E8F0',
        bgcolor: '#FFFFFF',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          p: 2,
        }}
      >
        <Box
          sx={{
            width: 46,
            height: 46,
            borderRadius: 2.5,
            bgcolor: '#EAF1FC',
            color: '#2455A4',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <PhoneAndroidIcon sx={{ fontSize: 27 }} />
        </Box>

        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            fontSize={13}
            fontWeight={800}
            color="#1D2731"
          >
            Install UrbanService
          </Typography>

          <Typography
            fontSize={11}
            color="text.secondary"
            sx={{ mt: 0.3 }}
          >
            Get quick access to services directly from your device.
          </Typography>
        </Box>

        <IconButton
          size="small"
          onClick={handleClose}
          aria-label="Close installation notification"
          sx={{
            alignSelf: 'flex-start',
            color: '#94A3B8',
          }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <Box sx={{ px: 2, pb: 2 }}>
        <Button
          fullWidth
          variant="contained"
          startIcon={<DownloadIcon />}
          onClick={handleInstall}
          disabled={!isIOS && !installPrompt}
          sx={{
            bgcolor: '#2455A4',
            borderRadius: 2,
            py: 1,
            textTransform: 'none',
            fontSize: 12,
            fontWeight: 750,
            '&:hover': {
              bgcolor: '#194486',
            },
            '&.Mui-disabled': {
              bgcolor: '#CBD5E1',
              color: '#FFFFFF',
            },
          }}
        >
          {isIOS ? 'How to Install' : 'Download App'}
        </Button>
      </Box>
    </Paper>
  );
}

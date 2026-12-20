
import { useEffect, useState } from 'react';

import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
  Stack,
} from '@mui/material';

import CloseIcon from '@mui/icons-material/Close';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import HomeRepairServiceRoundedIcon from '@mui/icons-material/HomeRepairServiceRounded';
import CleaningServicesRoundedIcon from '@mui/icons-material/CleaningServicesRounded';
import ElectricalServicesRoundedIcon from '@mui/icons-material/ElectricalServicesRounded';
import ContentCutRoundedIcon from '@mui/icons-material/ContentCutRounded';
import PlumbingRoundedIcon from '@mui/icons-material/PlumbingRounded';

export default function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [showNotification, setShowNotification] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [localTime, setLocalTime] = useState(() =>
  new Date().toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
);


useEffect(() => {
  const updateTime = () => {
    setLocalTime(
      new Date().toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      })
    );
  };

  updateTime();

  const timer = setInterval(updateTime, 10000);

  return () => clearInterval(timer);
}, []);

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
      (navigator.platform === 'MacIntel' &&
        navigator.maxTouchPoints > 1);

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

    window.addEventListener('appinstalled', handleInstalled);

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

    displayMode.addEventListener('change', handleDisplayChange);

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstall
      );

      window.removeEventListener('appinstalled', handleInstalled);

      displayMode.removeEventListener(
        'change',
        handleDisplayChange
      );
    };
  }, []);

  const handleInstall = async () => {
    if (isIOS) {
      alert(
        'To install UrbaneX:\n\n' +
        '1. Open this website in Safari.\n' +
        '2. Tap the Share button.\n' +
        '3. Select "Add to Home Screen".\n' +
        '4. Tap "Add".'
      );
      return;
    }

    if (!installPrompt) return;

    try {
      const promptEvent = installPrompt;
      setInstallPrompt(null);

      await promptEvent.prompt();

      const result = await promptEvent.userChoice;

      if (result.outcome === 'accepted') {
        setShowNotification(false);
      }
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
    <>
      {/* Background overlay */}
      <Box
        onClick={handleClose}
        sx={{
          position: 'fixed',
          inset: 0,
          bgcolor: 'rgba(0, 0, 0, 0.58)',
          backdropFilter: 'blur(2px)',
          zIndex: 1499,
        }}
      />

      {/* Installation panel */}
      <Paper
        elevation={24}
        sx={{
          position: 'fixed',
          left: '50%',
          bottom: 0,
          transform: 'translateX(-50%)',
          width: '100%',
          maxWidth: 520,
          zIndex: 1500,
          borderRadius: {
            xs: '28px 28px 0 0',
            sm: '28px',
          },
          overflow: 'visible',
          bgcolor: '#FFFFFF',
          boxShadow: '0 -8px 40px rgba(0,0,0,0.18)',
          animation: 'slideUp 0.45s ease-out',

          '@keyframes slideUp': {
            from: {
              transform: 'translate(-50%, 100%)',
              opacity: 0.5,
            },
            to: {
              transform: 'translate(-50%, 0)',
              opacity: 1,
            },
          },

          '@media (min-width:600px)': {
            bottom: '50%',
            transform: 'translate(-50%, 50%)',
            borderRadius: '28px',
            maxHeight: '90vh',
            overflowY: 'auto',
          },
        }}
      >
        {/* Close button */}
        <IconButton
          onClick={handleClose}
          aria-label="Close installation popup"
          sx={{
            position: 'absolute',
            right: 14,
            top: -48,
            bgcolor: '#FFFFFF',
            color: '#333333',
            width: 42,
            height: 42,
            boxShadow: 2,
            '&:hover': {
              bgcolor: '#F1F5F9',
            },
          }}
        >
          <CloseIcon />
        </IconButton>

        {/* Green promotional header */}
        <Box
          sx={{
            background:
              'linear-gradient(140deg, #14D978 0%, #00B85C 55%, #078A49 100%)',
            minHeight: 290,
            px: 3,
            pt: 3,
            pb: 0,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'flex-end',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Decorative circles */}
          <Box
            sx={{
              position: 'absolute',
              width: 220,
              height: 220,
              borderRadius: '50%',
              bgcolor: 'rgba(255,255,255,0.10)',
              top: -90,
              right: -65,
            }}
          />

          <Box
            sx={{
              position: 'absolute',
              width: 150,
              height: 150,
              borderRadius: '50%',
              bgcolor: 'rgba(255,255,255,0.09)',
              bottom: 35,
              left: -75,
            }}
          />

          {/* Phone preview */}
          <Box
            sx={{
              width: '78%',
              maxWidth: 310,
              height: 255,
              borderRadius: '32px 32px 0 0',
              border: '7px solid #172D25',
              borderBottom: 0,
              bgcolor: '#F8FFF9',
              position: 'relative',
              zIndex: 1,
              overflow: 'hidden',
              boxShadow: '0 -8px 30px rgba(0,0,0,0.20)',
            }}
          >
            {/* Phone status bar */}
            <Box
              sx={{
                bgcolor: '#075C36',
                color: '#FFFFFF',
                px: 2,
                pt: 1,
                pb: 1,
              }}
            >
              <Typography fontSize={12} fontWeight={700}>
                {localTime}
              </Typography>

              <Typography
                fontSize={19}
                fontWeight={900}
                mt={1}
                letterSpacing={0.5}
              >
                UrbaneX
              </Typography>

              <Typography fontSize={11} sx={{ opacity: 0.85 }}>
                Your trusted home service partner
              </Typography>
            </Box>

            {/* Search preview */}
            <Box sx={{ p: 1.5 }}>
              <Box
                sx={{
                  bgcolor: '#FFFFFF',
                  borderRadius: 2,
                  p: 1,
                  color: '#64748B',
                  fontSize: 11,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                }}
              >
                Search for a service...
              </Box>

              <Typography
                fontSize={12}
                fontWeight={800}
                color="#1E293B"
                mt={1.5}
                mb={1}
              >
                Explore Services
              </Typography>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 1,
                }}
              >
                {[
                  {
                    label: 'Cleaning',
                    icon: <CleaningServicesRoundedIcon />,
                  },
                  {
                    label: 'Repair',
                    icon: <HomeRepairServiceRoundedIcon />,
                  },
                  {
                    label: 'Electric',
                    icon: <ElectricalServicesRoundedIcon />,
                  },
                  {
                    label: 'Plumbing',
                    icon: <PlumbingRoundedIcon />,
                  },
                  {
                    label: 'Salon',
                    icon: <ContentCutRoundedIcon />,
                  },
                ].map((item) => (
                  <Box
                    key={item.label}
                    sx={{
                      bgcolor: '#E9F8EF',
                      borderRadius: 2,
                      py: 1,
                      display: 'flex',
                      alignItems: 'center',
                      flexDirection: 'column',
                      color: '#078A49',
                    }}
                  >
                    {item.icon}
                    <Typography
                      fontSize={8}
                      fontWeight={700}
                      mt={0.5}
                    >
                      {item.label}
                    </Typography>
                  </Box>
                ))}
              </Box>

              <Box
                sx={{
                  bgcolor: '#E8F7ED',
                  borderRadius: 2,
                  p: 1,
                  mt: 1.5,
                }}
              >
                <Typography
                  fontSize={10}
                  color="#087A45"
                  fontWeight={800}
                >
                  Professional services at your doorstep
                </Typography>
              </Box>
            </Box>
          </Box>
        </Box>

        {/* White content section */}
        <Box
          sx={{
            px: {
              xs: 2.5,
              sm: 4,
            },
            pt: 0,
            pb: {
              xs: 4,
              sm: 3,
            },
            textAlign: 'center',
          }}
        >
          {/* App logo */}
          <Box
            sx={{
              width: 76,
              height: 76,
              borderRadius: 3,
              bgcolor: '#0f0f0f',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              mx: 'auto',
              mt: -4.5,
              position: 'relative',
              zIndex: 2,
              border: '4px solid #FFFFFF',
              boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
            }}
          >
            <Typography
              sx={{
                fontSize: 39,
                fontWeight: 1000,
                color: '#fdfdfd',
                letterSpacing: -3,
              }}
            >
              Ux
            </Typography>
          </Box>

          <Typography
            sx={{
              mt: 2,
              fontSize: 15,
              color: '#64748B',
              fontWeight: 500,
            }}
          >
            Get the UrbaneX app for
          </Typography>

          <Typography
            sx={{
              fontSize: {
                xs: 29,
                sm: 34,
              },
              fontWeight: 850,
              color: '#17212B',
              lineHeight: 1.25,
              mt: 0.5,
            }}
          >
            A better experience
          </Typography>

          <Box
            sx={{
              width: 115,
              height: 3,
              borderRadius: 5,
              bgcolor: '#10B981',
              mx: 'auto',
              mt: 1,
              mb: 1.5,
            }}
          />

          <Typography
            sx={{
              fontSize: 13,
              color: '#64748B',
              lineHeight: 1.7,
              maxWidth: 340,
              mx: 'auto',
              mb: 2.5,
            }}
          >
            Book cleaning, repairs, salon and other
            home services with convenience, directly
            from your mobile device.
          </Typography>

          {/* Install button */}
          <Button
            fullWidth
            variant="contained"
            onClick={handleInstall}
            disabled={!isIOS && !installPrompt}
            startIcon={<DownloadRoundedIcon />}
            sx={{
              minHeight: 56,
              bgcolor: '#078A49',
              color: '#FFFFFF',
              borderRadius: 2,
              textTransform: 'none',
              fontSize: 17,
              fontWeight: 800,
              boxShadow: 'none',
              '&:hover': {
                bgcolor: '#056B39',
                boxShadow: 'none',
              },
              '&.Mui-disabled': {
                bgcolor: '#CBD5E1',
                color: '#FFFFFF',
              },
            }}
          >
            {isIOS ? 'How to Install' : 'Install UrbaneX'}
          </Button>

          {/* Continue with website */}
          <Button
            fullWidth
            onClick={handleClose}
            sx={{
              mt: 1.2,
              minHeight: 48,
              color: '#087A45',
              fontSize: 16,
              fontWeight: 750,
              textTransform: 'none',
              '&:hover': {
                bgcolor: '#F0FDF4',
              },
            }}
          >
            Continue with web
          </Button>

          <Typography
            fontSize={10}
            color="#94A3B8"
            mt={1}
          >
            Fast access • Convenient booking • Easy to use
          </Typography>
        </Box>
      </Paper>
    </>
  );
}

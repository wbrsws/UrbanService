
import { useEffect, useState } from 'react';
import { Button } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';

export default function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (isStandalone) {
      setInstalled(true);
    }

    const handleBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener(
      'beforeinstallprompt',
      handleBeforeInstall
    );

    window.addEventListener(
      'appinstalled',
      handleInstalled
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
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;

    await installPrompt.prompt();

    const result = await installPrompt.userChoice;

    if (result.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  if (installed) return null;

  return (
   <Button
  variant="outlined"
  size="small"
  startIcon={<DownloadIcon />}
  onClick={handleInstall}
  disabled={!installPrompt}
  sx={{
    color: '#ffffff',
    borderColor: 'rgba(255, 255, 255, 0.35)',
    bgcolor: 'rgba(255, 255, 255, 0.08)',
    textTransform: 'none',
    fontWeight: 600,
    '&:hover': {
      borderColor: '#38bdf8',
      bgcolor: 'rgba(56, 189, 248, 0.14)',
      color: '#ffffff',
    },
    '&.Mui-disabled': {
      color: 'rgba(255, 255, 255, 0.45)',
      borderColor: 'rgba(255, 255, 255, 0.18)',
      bgcolor: 'rgba(255, 255, 255, 0.03)',
    },
  }}
>
  Download App
</Button>
  );
}

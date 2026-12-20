import React, { useEffect, useState } from 'react';
import {
  Alert, Box, Card, CardContent, CardMedia, Chip, CircularProgress,
  Dialog, DialogContent, DialogTitle, IconButton, Stack, Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import MovieOutlinedIcon from '@mui/icons-material/MovieOutlined';
import axiosClient from '../../api/axiosClient';

export default function PublicMediaGallery() {
  const [galleries, setGalleries] = useState([]);
  const [selected, setSelected] = useState(null);
  const [assets, setAssets] = useState([]);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    axiosClient.get('/media/galleries')
      .then(({ data }) => { if (alive) setGalleries(data.galleries || []); })
      .catch((e) => { if (alive) setError(e.response?.data?.message || 'Unable to load galleries.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const openGallery = async (gallery) => {
    setSelected(gallery);
    setAssets([]);
    try {
      const { data } = await axiosClient.get(`/media/galleries/${gallery.id}/assets`);
      setAssets(data.assets || []);
    } catch (e) {
      setError(e.response?.data?.message || 'Unable to load gallery media.');
    }
  };

  if (loading) return <Box display="flex" justifyContent="center" py={5}><CircularProgress /></Box>;

  return (
    <Box sx={{ py: 2 }}>
      <Typography variant="h5" fontWeight={800} mb={0.5}>Photo & Video Gallery</Typography>
      <Typography color="text.secondary" mb={3}>Explore our services, work and updates.</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {!selected ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,minmax(0,1fr))', md: 'repeat(3,minmax(0,1fr))' }, gap: 2 }}>
          {galleries.map((g) => (
            <Card key={g.id} variant="outlined" onClick={() => openGallery(g)} sx={{ cursor: 'pointer', borderRadius: 3, '&:hover': { boxShadow: 3, borderColor: 'primary.main' } }}>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                  <Typography fontWeight={800}>{g.gallery_name}</Typography>
                  <Chip size="small" label={g.category} />
                </Stack>
                <Typography variant="body2" color="text.secondary">{g.description || 'Explore this collection.'}</Typography>
                <Typography variant="caption" color="text.secondary" display="block" mt={1}>{g.media_count} media · {g.image_count} images · {g.video_count} videos</Typography>
              </CardContent>
            </Card>
          ))}
          {!galleries.length && <Alert severity="info">No public galleries are available yet.</Alert>}
        </Box>
      ) : (
        <>
          <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}>
            <Box><Typography variant="h6" fontWeight={800}>{selected.gallery_name}</Typography><Typography variant="body2" color="text.secondary">{assets.length} media item(s)</Typography></Box>
            <Chip label="Back to galleries" clickable onClick={() => { setSelected(null); setAssets([]); }} />
          </Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', sm: 'repeat(3,minmax(0,1fr))', md: 'repeat(4,minmax(0,1fr))' }, gap: 1.5 }}>
            {assets.map((a) => (
              <Card key={a.id} variant="outlined" onClick={() => setPreview(a)} sx={{ cursor: 'pointer', borderRadius: 2.5, overflow: 'hidden' }}>
                {a.media_type === 'VIDEO' ? <Box sx={{ height: { xs: 125, sm: 180 }, bgcolor: '#111827', color: 'white', display: 'grid', placeItems: 'center' }}><MovieOutlinedIcon sx={{ fontSize: 48 }} /></Box> : <CardMedia component="img" image={a.public_url} alt={a.title} sx={{ height: { xs: 125, sm: 180 }, objectFit: 'cover' }} />}
                <CardContent sx={{ p: 1.25, '&:last-child': { pb: 1.25 } }}><Typography variant="body2" fontWeight={700} noWrap>{a.title}</Typography><Typography variant="caption" color="text.secondary">{a.media_type}</Typography></CardContent>
              </Card>
            ))}
          </Box>
        </>
      )}
      <Dialog open={Boolean(preview)} onClose={() => setPreview(null)} maxWidth="md" fullWidth>
        {preview && <>
          <DialogTitle sx={{ pr: 6 }}>{preview.title}<IconButton onClick={() => setPreview(null)} sx={{ position: 'absolute', right: 8, top: 8 }}><CloseIcon /></IconButton></DialogTitle>
          <DialogContent dividers>
            {preview.media_type === 'VIDEO' ? <Box component="video" src={preview.public_url} controls playsInline sx={{ width: '100%', maxHeight: '70vh', bgcolor: '#111' }} /> : <Box component="img" src={preview.public_url} alt={preview.title} sx={{ width: '100%', maxHeight: '70vh', objectFit: 'contain' }} />}
            {preview.description && <Typography color="text.secondary" mt={2}>{preview.description}</Typography>}
          </DialogContent>
        </>}
      </Dialog>
    </Box>
  );
}

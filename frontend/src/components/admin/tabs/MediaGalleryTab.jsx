
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  LinearProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Pagination,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';

import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined';
import AddIcon from '@mui/icons-material/Add';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import CollectionsOutlinedIcon from '@mui/icons-material/CollectionsOutlined';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import MovieOutlinedIcon from '@mui/icons-material/MovieOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import CloseIcon from '@mui/icons-material/Close';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';

import axiosClient from '../../../api/axiosClient';

const PAGE_SIZE = 12;

// Vercel request body limit is approximately 4.5 MB.
// Upload one file at a time to leave room for multipart overhead.
const MAX_FILES = 1;
const MAX_FILE_SIZE = 4 * 1024 * 1024;

const GALLERY_CATEGORIES = [
  'GENERAL',
  'HOME_BANNER',
  'SERVICE',
  'PROMOTION',
  'PARTNER',
  'APP_CONTENT',
  'OTHER',
];

const formatBytes = (bytes = 0) => {
  if (!bytes) return '0 KB';

  const units = ['Bytes', 'KB', 'MB', 'GB'];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  return `${(bytes / Math.pow(1024, index)).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

const getErrorMessage = (error, fallback) =>
  error.response?.data?.error ||
  error.response?.data?.message ||
  error.message ||
  fallback;

const getMediaUrl = (path) => {
  if (!path) return '';

  try {
    const apiBase = new URL(
      axiosClient.defaults.baseURL,
      window.location.origin
    );

    return new URL(path, apiBase.origin).toString();
  } catch {
    return path;
  }
};

const emptyGallery = {
  gallery_name: '',
  description: '',
  category: 'GENERAL',
};

/**
 * Loads media through the authenticated admin endpoint. A regular <img src>
 * request cannot attach the Bearer token configured in axiosClient.
 */
function MediaAssetThumbnail({ asset, compact = false }) {
  const [mediaUrl, setMediaUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = null;

    const fetchMedia = async () => {
      setLoading(true);
      setFailed(false);
      setMediaUrl('');

      try {
        const response = await axiosClient.get(
          `/admin/media/assets/${asset.id}/content`,
          { responseType: 'blob' }
        );

        const blob = response.data instanceof Blob
          ? response.data
          : new Blob([response.data], {
              type: asset.mime_type || 'application/octet-stream',
            });

        objectUrl = URL.createObjectURL(blob);

        if (!cancelled) {
          setMediaUrl(objectUrl);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchMedia();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [asset.id, asset.mime_type]);

  const height = compact ? 128 : 220;

  if (loading) {
    return (
      <Box
        sx={{
          height,
          display: 'grid',
          placeItems: 'center',
          bgcolor: '#f1f5f9',
        }}
      >
        <CircularProgress size={compact ? 22 : 28} />
      </Box>
    );
  }

  if (failed || !mediaUrl) {
    return (
      <Box
        sx={{
          height,
          display: 'grid',
          placeItems: 'center',
          bgcolor: '#f1f5f9',
          color: 'text.secondary',
        }}
      >
        <Stack alignItems="center" spacing={0.5}>
          {asset.media_type === 'VIDEO' ? (
            <MovieOutlinedIcon sx={{ fontSize: 38 }} />
          ) : (
            <ImageOutlinedIcon sx={{ fontSize: 38 }} />
          )}
          <Typography variant="caption">Preview unavailable</Typography>
        </Stack>
      </Box>
    );
  }

  if (asset.media_type === 'VIDEO') {
    return (
      <Box
        component="video"
        src={mediaUrl}
        muted
        playsInline
        preload="metadata"
        sx={{
          display: 'block',
          width: '100%',
          height,
          objectFit: 'contain',
          bgcolor: '#0f172a',
        }}
      />
    );
  }

  return (
    <Box
      component="img"
      src={mediaUrl}
      alt={asset.title || 'Uploaded media'}
      loading="lazy"
      sx={{
        display: 'block',
        width: '100%',
        height,
        objectFit: 'cover',
        bgcolor: '#f0f2f5',
      }}
    />
  );
}

export default function MediaGalleryTab() {
  const fileInputRef = useRef(null);

  const [galleries, setGalleries] = useState([]);
  const [selectedGallery, setSelectedGallery] = useState(null);
  const [assets, setAssets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [galleryDialog, setGalleryDialog] = useState(false);
  const [editingGallery, setEditingGallery] = useState(null);
  const [galleryForm, setGalleryForm] = useState(emptyGallery);

  const [deleteGalleryTarget, setDeleteGalleryTarget] = useState(null);
  const [deleteAssetTarget, setDeleteAssetTarget] = useState(null);

  const [editingAsset, setEditingAsset] = useState(null);
  const [assetForm, setAssetForm] = useState({
    title: '',
    description: '',
    is_active: true,
  });

  const [previewAsset, setPreviewAsset] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filterType, setFilterType] = useState('ALL');
  const [page, setPage] = useState(1);

  const loadGalleries = async (preserveSelection = true) => {
    setError('');

    try {
      const { data } = await axiosClient.get('/admin/media/galleries');
      const list = data.galleries || [];

      setGalleries(list);

      if (preserveSelection && selectedGallery) {
        const updated = list.find(
          (item) => String(item.id) === String(selectedGallery.id)
        );

        if (updated) {
          setSelectedGallery(updated);
        } else {
          setSelectedGallery(null);
          setAssets([]);
        }
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load media galleries.'));
    } finally {
      setLoading(false);
    }
  };

  const loadAssets = async (galleryId) => {
    if (!galleryId) {
      setAssets([]);
      return;
    }

    setAssetsLoading(true);
    setError('');

    try {
      const { data } = await axiosClient.get(
        `/admin/media/galleries/${galleryId}/assets`
      );

      setAssets(data.assets || []);
      setPage(1);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load gallery media.'));
    } finally {
      setAssetsLoading(false);
    }
  };

  useEffect(() => {
    loadGalleries(false);
    // Initial loading only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedGallery?.id) {
      loadAssets(selectedGallery.id);
    } else {
      setAssets([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGallery?.id]);



useEffect(() => {
  if (!previewAsset?.id) {
    setPreviewUrl('');
    setPreviewError('');
    return;
  }

  let cancelled = false;
  let objectUrl = null;

  const loadPreview = async () => {
    setPreviewLoading(true);
    setPreviewError('');
    setPreviewUrl('');

    try {
      const response = await axiosClient.get(
        `/admin/media/assets/${previewAsset.id}/content`,
        { responseType: 'blob' }
      );

      const blob = response.data instanceof Blob
        ? response.data
        : new Blob([response.data], {
            type: previewAsset.mime_type || 'application/octet-stream',
          });

      objectUrl = URL.createObjectURL(blob);

      if (!cancelled) {
        setPreviewUrl(objectUrl);
      } else {
        URL.revokeObjectURL(objectUrl);
      }
    } catch (err) {
      if (!cancelled) {
        setPreviewError(
          getErrorMessage(err, 'Unable to load media preview.')
        );
      }
    } finally {
      if (!cancelled) {
        setPreviewLoading(false);
      }
    }
  };

  loadPreview();

  return () => {
    cancelled = true;

    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  };
}, [previewAsset?.id]);


  // These totals are supplied by getMediaGalleries in the backend.
  // Display zero rather than misleading placeholder text when there are no files.
  const imageCount = galleries.reduce(
    (total, gallery) => total + Number(gallery.image_count || 0),
    0
  );

  const videoCount = galleries.reduce(
    (total, gallery) => total + Number(gallery.video_count || 0),
    0
  );

  const filteredAssets = useMemo(() => {
    if (filterType === 'ALL') return assets;
    return assets.filter((asset) => asset.media_type === filterType);
  }, [assets, filterType]);

  const pageCount = Math.max(1, Math.ceil(filteredAssets.length / PAGE_SIZE));

  const paginatedAssets = filteredAssets.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  const openCreateGallery = () => {
    setEditingGallery(null);
    setGalleryForm(emptyGallery);
    setGalleryDialog(true);
  };

  const openEditGallery = (gallery, event) => {
    event?.stopPropagation();

    setEditingGallery(gallery);
    setGalleryForm({
      gallery_name: gallery.gallery_name || '',
      description: gallery.description || '',
      category: gallery.category || 'GENERAL',
    });

    setGalleryDialog(true);
  };

  const closeGalleryDialog = () => {
    if (saving) return;
    setGalleryDialog(false);
    setEditingGallery(null);
  };

  const handleSaveGallery = async (event) => {
    event.preventDefault();

    const galleryName = galleryForm.gallery_name.trim();

    if (!galleryName) {
      setError('Please enter a gallery name.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');

    try {
      if (editingGallery) {
        await axiosClient.patch(
          `/admin/media/galleries/${editingGallery.id}`,
          {
            gallery_name: galleryName,
            description: galleryForm.description,
            category: galleryForm.category,
          }
        );

        setNotice('Gallery updated successfully.');
      } else {
        const { data } = await axiosClient.post(
          '/admin/media/galleries',
          {
            gallery_name: galleryName,
            description: galleryForm.description,
            category: galleryForm.category,
          }
        );

        setNotice('Gallery created successfully.');

        if (data.gallery) {
          setSelectedGallery(data.gallery);
        }
      }

      setGalleryDialog(false);
      setEditingGallery(null);
      await loadGalleries(false);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save gallery.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSelectGallery = (gallery) => {
    setSelectedGallery(gallery);
    setFilterType('ALL');
    setPage(1);
    setSelectedFiles([]);
    setNotice('');
    setError('');
  };

  const handleToggleGallery = async (gallery) => {
    setError('');
    setNotice('');

    try {
      await axiosClient.patch(`/admin/media/galleries/${gallery.id}`, {
        is_active: !gallery.is_active,
      });

      setNotice(
        `Gallery ${gallery.is_active ? 'deactivated' : 'activated'} successfully.`
      );

      await loadGalleries();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update gallery status.'));
    }
  };

  const handleDeleteGallery = async () => {
    if (!deleteGalleryTarget) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      await axiosClient.delete(
        `/admin/media/galleries/${deleteGalleryTarget.id}`
      );

      if (
        String(selectedGallery?.id) === String(deleteGalleryTarget.id)
      ) {
        setSelectedGallery(null);
        setAssets([]);
      }

      setNotice('Gallery deleted successfully.');
      setDeleteGalleryTarget(null);
      await loadGalleries(false);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete gallery.'));
    } finally {
      setSaving(false);
    }
  };

 const handleFileSelection = (event) => {
  const files = Array.from(event.target.files || []);
  event.target.value = '';

  if (!files.length) return;

  setError('');
  setNotice('');

  const validFiles = [];
  const rejected = [];

  files.forEach((file) => {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
      'video/mp4',
      'video/webm',
      'video/quicktime',
    ];

    if (!allowedTypes.includes(file.type)) {
      rejected.push(`${file.name}: unsupported file type`);
    } else if (file.size > MAX_FILE_SIZE) {
      rejected.push(`${file.name}: maximum file size is 4 MB`);
    } else {
      validFiles.push(file);
    }
  });

  if (validFiles.length > 0) {
    setSelectedFiles(validFiles.slice(0, MAX_FILES));
  } else {
    setSelectedFiles([]);
  }

  if (rejected.length > 0) {
    setError(rejected.join('. '));
  } else if (validFiles.length === 0) {
    setError('Please select a supported image or video.');
  } else if (files.length > MAX_FILES) {
    setError('Please upload one file at a time.');
  }
};

  const removeSelectedFile = (index) => {
    setSelectedFiles((previous) =>
      previous.filter((_, i) => i !== index)
    );
  };

  const handleUpload = async () => {
    if (!selectedGallery) {
      setError('Please select a gallery first.');
      return;
    }

    if (!selectedFiles.length) {
      setError('Please select at least one image or video.');
      return;
    }

    const formData = new FormData();

    selectedFiles.forEach((file) => {
      formData.append('files', file);
    });

    setUploading(true);
    setUploadProgress(0);
    setError('');
    setNotice('');

    try {
      const { data } = await axiosClient.post(
        `/admin/media/galleries/${selectedGallery.id}/assets`,
        formData,
        {
          // The browser must set multipart/form-data with its boundary.
          // Override the axios instance's JSON default for this request.
          headers: { 'Content-Type': undefined },
          onUploadProgress: (event) => {
            if (event.total) {
              setUploadProgress(
                Math.min(100, Math.round((event.loaded * 100) / event.total))
              );
            }
          },
        }
      );

      setNotice(
        data.message || 'Media files uploaded successfully.'
      );

      setSelectedFiles([]);
      setUploadProgress(100);
      await Promise.all([
        loadAssets(selectedGallery.id),
        loadGalleries(),
      ]);
    } catch (err) {
      setError(getErrorMessage(err, 'Media upload failed.'));
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const openEditAsset = (asset) => {
    setEditingAsset(asset);
    setAssetForm({
      title: asset.title || '',
      description: asset.description || '',
      is_active: asset.is_active ?? true,
    });
  };

  const handleSaveAsset = async (event) => {
    event.preventDefault();

    if (!editingAsset) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      await axiosClient.patch(
        `/admin/media/assets/${editingAsset.id}`,
        {
          title: assetForm.title.trim(),
          description: assetForm.description,
          is_active: assetForm.is_active,
        }
      );

      setEditingAsset(null);
      setNotice('Media details updated successfully.');

      await loadAssets(selectedGallery.id);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update media details.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAsset = async () => {
    if (!deleteAssetTarget) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      await axiosClient.delete(
        `/admin/media/assets/${deleteAssetTarget.id}`
      );

      setDeleteAssetTarget(null);
      setNotice('Media asset deleted successfully.');

      await Promise.all([
        loadAssets(selectedGallery.id),
        loadGalleries(),
      ]);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete media asset.'));
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUrl = async (url) => {
    if (!url) {
      setError('No media URL is available.');
      return;
    }

    try {
      await navigator.clipboard.writeText(getMediaUrl(url));
      setNotice('Media URL copied to clipboard.');
    } catch {
      setError('Unable to copy URL. Please copy it manually.');
    }
  };

  const handleCopyAllUrls = async () => {
    const urls = assets
      .filter((asset) => asset.public_url)
      .map((asset) => getMediaUrl(asset.public_url))
      .join('\n');

    if (!urls) {
      setError('No media URLs available in this gallery.');
      return;
    }

    await handleCopyUrl(urls);
  };

  const renderMediaPreview = (asset, compact = false) => (
    <Box sx={{ position: 'relative', overflow: 'hidden', bgcolor: '#f1f5f9' }}>
      <MediaAssetThumbnail asset={asset} compact={compact} />
      <Chip
  size="small"
  icon={
    asset.media_type === 'VIDEO'
      ? <MovieOutlinedIcon />
      : <ImageOutlinedIcon />
  }
  label={asset.media_type === 'VIDEO' ? 'VIDEO' : 'IMAGE'}
  sx={{
    position: 'absolute',
    top: 10,
    left: 10,
    zIndex: 3,
    height: 25,
    bgcolor: 'rgba(255,255,255,0.96)',
    color: '#1565c0',
    fontWeight: 700,
    fontSize: 10,
    borderRadius: '6px',
    '& .MuiChip-icon': {
      fontSize: 15,
      color: '#1565c0',
      ml: 0.7,
    },
    '& .MuiChip-label': {
      px: 0.8,
    },
  }}
/>
      {asset.media_type === 'VIDEO' && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            pointerEvents: 'none',
            color: '#fff',
            textShadow: '0 2px 8px rgba(0,0,0,.65)',
          }}
        >
          <MovieOutlinedIcon sx={{ fontSize: compact ? 28 : 42 }} />
        </Box>
      )}
    </Box>
  );

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" py={8}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        width: '100%',
        maxWidth: 1540,
        minWidth: 0,
        boxSizing: 'border-box',
        mx: 'auto',
        px: { xs: 1.25, sm: 2.5, md: 3.5, xl: 4 },
        py: { xs: 1.5, md: 2.5 },
        background: '#f0f2f5',
        minHeight: '100%',
        '& .MuiCard-root': { borderColor: '#e4e6eb' },
        '& .MuiButton-root': { textTransform: 'none', fontWeight: 700, borderRadius: 2.25 },
        '& .MuiTypography-root': { overflowWrap: 'anywhere' },
      }}
    >
      {/* Page heading */}
      <Card
        elevation={0}
        sx={{
          mb: 2.25,
          borderRadius: 3,
          border: '1px solid #e4e6eb',
          boxShadow: '0 1px 2px rgba(0,0,0,.04)',
        }}
      >
        <CardContent sx={{ p: { xs: 2, sm: 2.5 }, '&:last-child': { pb: { xs: 2, sm: 2.5 } } }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'stretch', sm: 'center' }}
            justifyContent="space-between"
            spacing={2}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Avatar
                variant="rounded"
                sx={{
                  width: 52,
                  height: 52,
                  bgcolor: '#e7f3ff',
                  color: '#0866ff',
                  borderRadius: 2.5,
                }}
              >
                <CollectionsOutlinedIcon sx={{ fontSize: 27 }} />
              </Avatar>
              <Box>
                <Typography
                  variant="h5"
                  fontWeight={800}
                  letterSpacing="-0.035em"
                  sx={{ color: '#1c1e21', fontSize: { xs: '1.35rem', sm: '1.65rem' } }}
                >
                  Media Library
                </Typography>
                <Typography variant="body2" sx={{ color: '#65676b', mt: 0.25 }}>
                  Manage photos, videos and galleries for UrbanService.
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                startIcon={<RefreshIcon />}
                onClick={() => {
                  loadGalleries();
                  if (selectedGallery) loadAssets(selectedGallery.id);
                }}
                sx={{
                  color: '#344054',
                  borderColor: '#dadde1',
                  bgcolor: '#fff',
                  '&:hover': { bgcolor: '#f7f8fa', borderColor: '#c9ccd1' },
                }}
              >
                Refresh
              </Button>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={openCreateGallery}
                sx={{
                  bgcolor: '#0866ff',
                  '&:hover': { bgcolor: '#075ce5' },
                  boxShadow: 'none',
                }}
              >
                Create Gallery
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {/* Alerts */}
      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2, borderRadius: 2.5 }}
          onClose={() => setError('')}
        >
          {error}
        </Alert>
      )}

      {notice && (
        <Alert
          severity="success"
          sx={{ mb: 2, borderRadius: 2.5 }}
          onClose={() => setNotice('')}
        >
          {notice}
        </Alert>
      )}

      {/* Summary cards */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(4, minmax(0, 1fr))',
          },
          gap: { xs: 1, sm: 1.5 },
          mb: 2.5,
        }}
      >
        {[
          {
            label: 'Total Galleries',
            value: galleries.length,
            icon: <CollectionsOutlinedIcon />,
            color: '#1565c0',
          },
          {
            label: 'Active Galleries',
            value: galleries.filter((g) => g.is_active).length,
            icon: <CheckCircleOutlineIcon />,
            color: '#16845b',
          },
          {
            label: 'Images',
            value: imageCount,
            icon: <ImageOutlinedIcon />,
            color: '#7b4bc4',
          },
          {
            label: 'Videos',
            value: videoCount,
            icon: <MovieOutlinedIcon />,
            color: '#d97706',
          },
        ].map((item) => (
          <Card
            key={item.label}
            variant="outlined"
            sx={{
              borderRadius: 2.75,
              height: '100%',
              bgcolor: '#fff',
              boxShadow: '0 1px 2px rgba(0,0,0,.04)',
              transition: 'box-shadow .18s ease, border-color .18s ease',
              '&:hover': { boxShadow: '0 4px 14px rgba(0,0,0,.08)', borderColor: '#c9ccd1' },
            }}
          >
            <CardContent sx={{ p: { xs: 1.75, md: 2.5 }, '&:last-child': { pb: { xs: 1.75, md: 2.5 } } }}>
              <Stack direction="row" spacing={1.75} alignItems="center">
                <Avatar
                  sx={{
                    bgcolor: `${item.color}15`,
                    color: item.color,
                    width: 40,
                    height: 40,
                    borderRadius: 2.25,
                  }}
                >
                  {item.icon}
                </Avatar>
                <Box minWidth={0}>
                  <Typography
                    variant="h5"
                    fontWeight={800}
                    lineHeight={1.2}
                  >
                    {item.value}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                  >
                    {item.label}
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Gallery list */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
        spacing={0.5}
        mb={1.75}
      >
        <Box>
          <Typography variant="h6" fontWeight={800} letterSpacing="-0.02em" color="#1c1e21">
            Your Galleries
          </Typography>
          <Typography variant="body2" sx={{ color: '#65676b' }}>
            Select an album to view and manage its photos and videos.
          </Typography>
        </Box>
        <Chip
          icon={<CollectionsOutlinedIcon />}
          label={`${galleries.length} ${galleries.length === 1 ? 'gallery' : 'galleries'}`}
          variant="outlined"
          sx={{ bgcolor: '#fff', color: '#65676b', borderColor: '#dadde1', fontWeight: 700 }}
        />
      </Stack>

      {galleries.length === 0 ? (
        <Card
          variant="outlined"
          sx={{
            borderRadius: 3,
            textAlign: 'center',
            py: 5,
            mb: 3,
          }}
        >
          <CollectionsOutlinedIcon
            sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }}
          />
          <Typography fontWeight={700}>
            No galleries created yet
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            mb={2}
          >
            Create your first gallery to organise your media files.
          </Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={openCreateGallery}
          >
            Create First Gallery
          </Button>
        </Card>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(3, minmax(0, 1fr))',
              xl: 'repeat(4, minmax(0, 1fr))',
            },
            gap: 2,
            mb: 4,
          }}
        >
          {galleries.map((gallery) => {
            const selected =
              String(selectedGallery?.id) === String(gallery.id);

            return (
              <Card
                key={gallery.id}
                variant="outlined"
                onClick={() => handleSelectGallery(gallery)}
                sx={{
                  borderRadius: 2.75,
                  boxShadow: selected ? '0 0 0 2px rgba(8,102,255,.10)' : '0 1px 2px rgba(0,0,0,.04)',
                  cursor: 'pointer',
                  transition: 'all .2s ease',
                  borderColor: selected ? '#0866ff' : '#e4e6eb',
                  borderWidth: selected ? 1.5 : 1,
                  bgcolor: selected ? '#f0f7ff' : '#fff',
                  '&:hover': {
                    borderColor: '#0866ff',
                    boxShadow: '0 4px 14px rgba(0,0,0,.08)',
                  },
                }}
              >
                <CardContent>
                  <Stack
                    direction="row"
                    alignItems="flex-start"
                    justifyContent="space-between"
                    spacing={1}
                  >
                    <Stack direction="row" spacing={1.2} minWidth={0}>
                      <Avatar
                        variant="rounded"
                        sx={{
                          bgcolor: '#e7f3ff',
                          color: '#0866ff',
                          borderRadius: 2,
                        }}
                      >
                        <CollectionsOutlinedIcon />
                      </Avatar>

                      <Box minWidth={0}>
                        <Typography fontWeight={800} noWrap>
                          {gallery.gallery_name}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                        >
                          {gallery.category || 'GENERAL'}
                        </Typography>
                      </Box>
                    </Stack>

                    <Chip
                      size="small"
                      label={gallery.is_active ? 'Active' : 'Inactive'}
                      color={gallery.is_active ? 'success' : 'default'}
                      variant="outlined"
                    />
                  </Stack>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      mt: 1.5,
                      minHeight: 38,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {gallery.description || 'No description provided.'}
                  </Typography>

                  <Divider sx={{ my: 1.5 }} />

                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                  >
                    <Typography variant="caption" color="text.secondary">
                      {gallery.media_count || 0} media file(s)
                    </Typography>

                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title="Edit gallery">
                        <IconButton
                          size="small"
                          onClick={(event) =>
                            openEditGallery(gallery, event)
                          }
                        >
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>

                      <Tooltip
                        title={
                          gallery.is_active
                            ? 'Deactivate gallery'
                            : 'Activate gallery'
                        }
                      >
                        <IconButton
                          size="small"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleToggleGallery(gallery);
                          }}
                        >
                          <CheckCircleOutlineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>

                      <Tooltip title="Delete gallery">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={(event) => {
                            event.stopPropagation();
                            setDeleteGalleryTarget(gallery);
                          }}
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
        </Box>
      )}

      {/* Selected gallery */}
      {selectedGallery && (
        <Card
          variant="outlined"
          sx={{
            borderRadius: 3,
            overflow: 'hidden',
            bgcolor: '#fff',
            boxShadow: '0 1px 2px rgba(0,0,0,.05)',
            border: '1px solid #e4e6eb',
          }}
        >
          <CardContent
            sx={{
              p: { xs: 1.75, sm: 2.5, md: 3 },
              '&:last-child': {
                pb: { xs: 1.75, sm: 2.5, md: 3 },
              },
            }}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'stretch', sm: 'center' }}
              spacing={2}
              mb={2}
            >
              <Box>
                <Typography variant="h6" fontWeight={800} sx={{ color: '#1c1e21' }}>
                  {selectedGallery.gallery_name}
                </Typography>
                <Typography variant="body2" sx={{ color: '#65676b' }}>
                  Photos and videos in this album.
                </Typography>
              </Box>

              <Stack direction="row" spacing={1} flexWrap="wrap">
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<ContentCopyOutlinedIcon />}
                  onClick={handleCopyAllUrls}
                  disabled={!assets.length}
                >
                  Copy All URLs
                </Button>

                <Button
                  size="small"
                  variant="contained"
                  startIcon={<CloudUploadOutlinedIcon />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Add Media
                </Button>
              </Stack>
            </Stack>

            {/* Upload area */}
            <input
              ref={fileInputRef}
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
              onChange={handleFileSelection}
            />

            <Box
              role="button"
              tabIndex={0}
              aria-label="Select images or videos to upload"
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onClick={() => !uploading && fileInputRef.current?.click()}
              sx={{
                border: '2px dashed',
                borderColor: 'divider',
                borderRadius: 3,
                p: { xs: 2.5, sm: 3.5 },
                outline: 'none',
                transition: 'all .2s ease',
                textAlign: 'center',
                cursor: 'pointer',
                bgcolor: '#f7faff',
                borderColor: '#c9d9f2',
                '&:hover': {
                  borderColor: '#0866ff',
                  bgcolor: '#eef5ff',
                },
              }}
            >
              <AddPhotoAlternateOutlinedIcon
                sx={{ fontSize: 38, color: 'primary.main' }}
              />
              <Typography fontWeight={700}>
                Select images or videos
              </Typography>
              <Typography variant="caption" color="text.secondary">
                One file per upload, maximum 4 MB.
                JPG, PNG, WEBP, GIF, MP4, WEBM and MOV.
              </Typography>
            </Box>

            {selectedFiles.length > 0 && (
              <Box mt={2}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={1}
                >
                  <Typography fontWeight={700}>
                    Selected files ({selectedFiles.length})
                  </Typography>
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => setSelectedFiles([])}
                  >
                    Clear all
                  </Button>
                </Stack>

                <Stack spacing={1}>
                  {selectedFiles.map((file, index) => (
                    <Stack
                      key={`${file.name}-${index}`}
                      direction="row"
                      alignItems="center"
                      spacing={1}
                      sx={{
                        border: 1,
                        borderColor: 'divider',
                        borderRadius: 2,
                        p: 1,
                      }}
                    >
                      {file.type.startsWith('video/') ? (
                        <MovieOutlinedIcon color="secondary" />
                      ) : (
                        <ImageOutlinedIcon color="primary" />
                      )}

                      <Box flex={1} minWidth={0}>
                        <Typography variant="body2" noWrap fontWeight={600}>
                          {file.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatBytes(file.size)}
                        </Typography>
                      </Box>

                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => removeSelectedFile(index)}
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  ))}
                </Stack>

                {uploading && (
                  <Box sx={{ mt: 2 }}>
                    <Stack direction="row" justifyContent="space-between" mb={0.75}>
                      <Typography variant="caption" color="text.secondary">
                        Uploading files to secure media storage
                      </Typography>
                      <Typography variant="caption" fontWeight={700}>
                        {uploadProgress}%
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant={uploadProgress ? 'determinate' : 'indeterminate'}
                      value={uploadProgress}
                      sx={{ height: 7, borderRadius: 99 }}
                    />
                  </Box>
                )}

                <Button
                  fullWidth
                  variant="contained"
                  sx={{ mt: 2, py: 1.2, borderRadius: 2.5, fontWeight: 700 }}
                  startIcon={
                    uploading ? (
                      <CircularProgress size={17} color="inherit" />
                    ) : (
                      <CloudUploadOutlinedIcon />
                    )
                  }
                  disabled={uploading || selectedFiles.length === 0}
                  onClick={handleUpload}
                >
                  {uploading
                    ? 'Uploading media...'
                    : `Upload ${selectedFiles.length} file(s)`}
                </Button>
              </Box>
            )}

            <Divider sx={{ my: 3 }} />

            {/* Media toolbar */}
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'stretch', sm: 'center' }}
              spacing={1.5}
              mb={2}
            >
              <Box>
                <Typography fontWeight={800}>
                  Media Library
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {filteredAssets.length} file(s) displayed
                </Typography>
              </Box>

              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel>Media Type</InputLabel>
                <Select
                  value={filterType}
                  label="Media Type"
                  onChange={(event) => {
                    setFilterType(event.target.value);
                    setPage(1);
                  }}
                >
                  <MenuItem value="ALL">All Media</MenuItem>
                  <MenuItem value="IMAGE">Images</MenuItem>
                  <MenuItem value="VIDEO">Videos</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            {assetsLoading ? (
              <Box display="flex" justifyContent="center" py={5}>
                <CircularProgress />
              </Box>
            ) : filteredAssets.length === 0 ? (
              <Box textAlign="center" py={5}>
                <InsertDriveFileOutlinedIcon
                  sx={{ fontSize: 42, color: 'text.disabled' }}
                />
                <Typography fontWeight={700} mt={1}>
                  No media files found
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Upload images or videos to this gallery.
                </Typography>
              </Box>
            ) : (
              <>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'repeat(2, minmax(0, 1fr))',
                      sm: 'repeat(2, minmax(0, 1fr))',
                      md: 'repeat(3, minmax(0, 1fr))',
                      lg: 'repeat(4, minmax(0, 1fr))',
                    },
                    gap: { xs: 1.5, sm: 2 },
                  }}
                >
                  {paginatedAssets.map((asset) => (
                    <Card
                      key={asset.id}
                      variant="outlined"
                      sx={{
                        borderRadius: 2.5,
                        overflow: 'hidden',
                        borderColor: '#e4e6eb',
                        bgcolor: '#fff',
                        boxShadow: '0 1px 2px rgba(0,0,0,.04)',
                        transition: 'box-shadow .18s ease, border-color .18s ease',
                        '&:hover': {
                          boxShadow: '0 5px 18px rgba(0,0,0,.10)',
                          borderColor: '#c9ccd1',
                        },
                        minWidth: 0,
                      }}
                    >
                      <Box
                        sx={{ position: 'relative', cursor: 'pointer' }}
                        onClick={() => setPreviewAsset(asset)}
                      >
                        {renderMediaPreview(asset)}

                        <Chip
                          size="small"
                          label={asset.media_type}
                          color={
                            asset.media_type === 'VIDEO'
                              ? 'secondary'
                              : 'primary'
                          }
                          sx={{
                            position: 'absolute',
                            top: 8,
                            left: 8,
                            fontSize: 10,
                          }}
                        />

                        <IconButton
                          size="small"
                          sx={{
                            position: 'absolute',
                            right: 7,
                            bottom: 7,
                            bgcolor: 'rgba(0,0,0,.55)',
                            color: 'white',
                            '&:hover': {
                              bgcolor: 'rgba(0,0,0,.8)',
                            },
                          }}
                        >
                          <VisibilityOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Box>

                      <CardContent
                        sx={{
                          p: { xs: 1, sm: 1.5 },
                          '&:last-child': { pb: { xs: 1, sm: 1.5 } },
                        }}
                      >
                        <Typography
                          variant="body2"
                          fontWeight={700}
                          noWrap
                          title={asset.title}
                        >
                          {asset.title}
                        </Typography>

                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          mt={0.5}
                        >
                          <Typography
                            variant="caption"
                            color="text.secondary"
                          >
                            {formatBytes(Number(asset.file_size))}
                          </Typography>

                          <Chip
                            size="small"
                            label={asset.is_active ? 'Active' : 'Inactive'}
                            color={asset.is_active ? 'success' : 'default'}
                            variant="outlined"
                            sx={{ height: 21, fontSize: 10 }}
                          />
                        </Stack>

                        <Divider sx={{ my: 1 }} />

                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          sx={{ '& .MuiIconButton-root': { p: { xs: 0.5, sm: 1 } } }}
                        >
                          <Tooltip title="Preview">
                            <IconButton
                              size="small"
                              onClick={() => setPreviewAsset(asset)}
                            >
                              <VisibilityOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>

                          <Tooltip title="Copy public URL">
                            <IconButton
                              size="small"
                              onClick={() => handleCopyUrl(asset.public_url)}
                            >
                              <ContentCopyOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>

                          <Tooltip title="Edit details">
                            <IconButton
                              size="small"
                              onClick={() => openEditAsset(asset)}
                            >
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>

                          <Tooltip title="Delete media">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => setDeleteAssetTarget(asset)}
                            >
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </CardContent>
                    </Card>
                  ))}
                </Box>

                {pageCount > 1 && (
                  <Stack alignItems="center" mt={3}>
                    <Pagination
                      count={pageCount}
                      page={page}
                      onChange={(_, value) => setPage(value)}
                      color="primary"
                      shape="rounded"
                    />
                  </Stack>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create / Edit Gallery Dialog */}
      <Dialog
        open={galleryDialog}
        onClose={closeGalleryDialog}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {editingGallery ? 'Edit Gallery' : 'Create New Gallery'}
        </DialogTitle>

        <Box component="form" onSubmit={handleSaveGallery}>
          <DialogContent dividers>
            <Stack spacing={2}>
              <TextField
                label="Gallery Name"
                value={galleryForm.gallery_name}
                onChange={(event) =>
                  setGalleryForm((previous) => ({
                    ...previous,
                    gallery_name: event.target.value,
                  }))
                }
                required
                fullWidth
                autoFocus
              />

              <TextField
                select
                label="Category"
                value={galleryForm.category}
                onChange={(event) =>
                  setGalleryForm((previous) => ({
                    ...previous,
                    category: event.target.value,
                  }))
                }
                fullWidth
              >
                {GALLERY_CATEGORIES.map((category) => (
                  <MenuItem key={category} value={category}>
                    {category.replaceAll('_', ' ')}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                label="Description"
                value={galleryForm.description}
                onChange={(event) =>
                  setGalleryForm((previous) => ({
                    ...previous,
                    description: event.target.value,
                  }))
                }
                multiline
                minRows={3}
                fullWidth
              />
            </Stack>
          </DialogContent>

          <DialogActions>
            <Button
              onClick={closeGalleryDialog}
              color="inherit"
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'Saving...' : editingGallery ? 'Save Changes' : 'Create Gallery'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Edit Asset Dialog */}
      <Dialog
        open={Boolean(editingAsset)}
        onClose={() => !saving && setEditingAsset(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Edit Media Details</DialogTitle>

        <Box component="form" onSubmit={handleSaveAsset}>
          <DialogContent dividers>
            <Stack spacing={2}>
              <TextField
                label="Media Title"
                value={assetForm.title}
                onChange={(event) =>
                  setAssetForm((previous) => ({
                    ...previous,
                    title: event.target.value,
                  }))
                }
                required
                fullWidth
              />

              <TextField
                label="Description"
                value={assetForm.description}
                onChange={(event) =>
                  setAssetForm((previous) => ({
                    ...previous,
                    description: event.target.value,
                  }))
                }
                multiline
                minRows={3}
                fullWidth
              />

              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Select
                  label="Status"
                  value={assetForm.is_active ? 'ACTIVE' : 'INACTIVE'}
                  onChange={(event) =>
                    setAssetForm((previous) => ({
                      ...previous,
                      is_active: event.target.value === 'ACTIVE',
                    }))
                  }
                >
                  <MenuItem value="ACTIVE">Active</MenuItem>
                  <MenuItem value="INACTIVE">Inactive</MenuItem>
                </Select>
              </FormControl>
            </Stack>
          </DialogContent>

          <DialogActions>
            <Button
              color="inherit"
              onClick={() => setEditingAsset(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Media Preview Dialog */}
      <Dialog
        open={Boolean(previewAsset)}
        onClose={() => setPreviewAsset(null)}
        fullWidth
        maxWidth="md"
        fullScreen={false}
        PaperProps={{
          sx: {
            m: { xs: 1, sm: 2 },
            width: { xs: 'calc(100% - 16px)', sm: '100%' },
            maxHeight: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 64px)' },
            borderRadius: { xs: 2.5, sm: 3 },
          },
        }}
      >
        {previewAsset && (
          <>
            <DialogTitle>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
              >
                <Typography fontWeight={800} noWrap>
                  {previewAsset.title}
                </Typography>
                <IconButton onClick={() => setPreviewAsset(null)}>
                  <CloseIcon />
                </IconButton>
              </Stack>
            </DialogTitle>

            <DialogContent dividers>
  {previewLoading ? (
    <Box
      display="flex"
      justifyContent="center"
      alignItems="center"
      minHeight={250}
    >
      <CircularProgress />
    </Box>
  ) : previewError ? (
    <Alert severity="error">{previewError}</Alert>
  ) : previewUrl ? (
    previewAsset.media_type === 'VIDEO' ? (
      <Box
        component="video"
        src={previewUrl}
        controls
        playsInline
        sx={{
          display: 'block',
          width: '100%',
          maxHeight: 520,
          bgcolor: '#111',
          borderRadius: 2,
        }}
      />
    ) : (
      <Box
        component="img"
        src={previewUrl}
        alt={previewAsset.title}
        sx={{
          display: 'block',
          width: '100%',
          maxHeight: 520,
          objectFit: 'contain',
          borderRadius: 2,
        }}
      />
    )
  ) : null}

  {previewAsset.description && (
    <Typography variant="body2" color="text.secondary" mt={2}>
      {previewAsset.description}
    </Typography>
  )}

  <Typography
    variant="caption"
    color="text.secondary"
    display="block"
    mt={2}
  >
    Public URL
  </Typography>

  <Stack
    direction={{ xs: 'column', sm: 'row' }}
    spacing={1}
    mt={0.5}
  >
    <TextField
      size="small"
      value={previewAsset.public_url || ''}
      fullWidth
      slotProps={{ input: { readOnly: true } }}
    />

    <Button
      variant="outlined"
      startIcon={<ContentCopyOutlinedIcon />}
      onClick={() => handleCopyUrl(previewAsset.public_url)}
    >
      Copy URL
    </Button>
  </Stack>
</DialogContent>

            <DialogActions>
              <Button onClick={() => setPreviewAsset(null)}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Delete Gallery Confirmation */}
      <Dialog
        open={Boolean(deleteGalleryTarget)}
        onClose={() => !saving && setDeleteGalleryTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete Gallery?</DialogTitle>
        <DialogContent dividers>
          <Typography>
            Delete{' '}
            <strong>{deleteGalleryTarget?.gallery_name}</strong>?
          </Typography>

          <Alert severity="warning" sx={{ mt: 2 }}>
            Gallery associations will be removed. Stored media files are retained unless separately deleted.
          </Alert>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setDeleteGalleryTarget(null)}
            color="inherit"
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDeleteGallery}
            disabled={saving}
          >
            {saving ? 'Deleting...' : 'Delete Gallery'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Asset Confirmation */}
      <Dialog
        open={Boolean(deleteAssetTarget)}
        onClose={() => !saving && setDeleteAssetTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete Media Asset?</DialogTitle>
        <DialogContent dividers>
          <Typography>
            Permanently delete{' '}
            <strong>{deleteAssetTarget?.title}</strong>?
          </Typography>
          <Alert severity="warning" sx={{ mt: 2 }}>
            This action permanently deletes the stored media file.
            The backend will prevent deletion if the asset is still
            associated with any gallery.
          </Alert>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setDeleteAssetTarget(null)}
            color="inherit"
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDeleteAsset}
            disabled={saving}
          >
            {saving ? 'Deleting...' : 'Delete Media'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
